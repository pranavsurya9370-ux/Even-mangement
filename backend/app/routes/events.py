import os
import uuid
from flask import Blueprint, request, jsonify, g, current_app, send_from_directory
from werkzeug.utils import secure_filename
from app.extensions import db
from app.models.event import Event
from app.models.coordinator import Coordinator
from app.services.validation import (
    validate_event_payload,
    VALID_EVENT_STATUSES,
    VALID_REGISTRATION_OPEN_STATUSES,
)
from app.utils.decorators import roles_required, get_optional_current_user

events_bp = Blueprint("events", __name__, url_prefix="/api/events")


def _allowed_image(filename: str) -> bool:
    if "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in current_app.config["ALLOWED_IMAGE_EXTENSIONS"]


def _save_poster(file_storage) -> tuple[str | None, str | None]:
    if not file_storage or not file_storage.filename:
        return None, None
    original = secure_filename(file_storage.filename)
    if not _allowed_image(original):
        return None, "Poster must be a PNG, JPG, JPEG, or WEBP image."
    ext = original.rsplit(".", 1)[1].lower()
    unique_name = f"poster_{uuid.uuid4().hex}.{ext}"
    dest = os.path.join(current_app.config["UPLOAD_FOLDER"], unique_name)
    file_storage.save(dest)
    return unique_name, None


def _remove_poster_file(filename: str | None) -> None:
    if not filename:
        return
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], filename)
    if os.path.isfile(path):
        try:
            os.remove(path)
        except OSError:
            pass


def _extract_event_input():
    if request.content_type and "multipart/form-data" in request.content_type:
        data = {k: v for k, v in request.form.items()}
        poster_file = request.files.get("poster")
    else:
        data = request.get_json(silent=True) or {}
        poster_file = None
    return data, poster_file


@events_bp.get("")
def list_events():
    query = Event.query

    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(
            db.or_(
                Event.title.ilike(like),
                Event.venue.ilike(like),
                Event.organizer.ilike(like),
                Event.category.ilike(like),
                Event.coordinator_name.ilike(like),
            )
        )

    category = (request.args.get("category") or "").strip()
    if category:
        query = query.filter(Event.category == category)

    event_status = (request.args.get("event_status") or "").strip()
    if event_status and event_status in VALID_EVENT_STATUSES:
        query = query.filter(Event.event_status == event_status)

    reg_status = (request.args.get("registration_status") or "").strip()
    if reg_status and reg_status in VALID_REGISTRATION_OPEN_STATUSES:
        query = query.filter(Event.registration_status == reg_status)

    sort_by = (request.args.get("sort_by") or "event_date").strip()
    sort_dir = (request.args.get("sort_dir") or "asc").strip().lower()

    sort_map = {
        "event_date": Event.event_date,
        "title": Event.title,
        "created_at": Event.created_at,
        "max_capacity": Event.max_capacity,
        "category": Event.category,
    }
    sort_col = sort_map.get(sort_by, Event.event_date)
    if sort_dir == "desc":
        query = query.order_by(sort_col.desc(), Event.id.desc())
    else:
        query = query.order_by(sort_col.asc(), Event.id.asc())

    events = query.all()

    # Check if student wants their own registration status included
    current_user = get_optional_current_user()
    my_regs_by_event = {}
    if current_user and current_user.role == "student":
        for reg in current_user.registrations.all():
            my_regs_by_event[reg.event_id] = {
                "id": reg.id,
                "status": reg.status,
                "attendance_status": reg.attendance_status,
            }

    results = []
    for ev in events:
        payload = ev.to_dict(include_stats=True)
        if my_regs_by_event:
            payload["my_registration"] = my_regs_by_event.get(ev.id)
        results.append(payload)

    return jsonify({"events": results, "total": len(results)})


@events_bp.get("/<int:event_id>")
def get_event(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    payload = event.to_dict(include_stats=True)
    current_user = get_optional_current_user()
    if current_user and current_user.role == "student":
        reg = event.registrations.filter_by(user_id=current_user.id).first()
        payload["my_registration"] = reg.to_dict() if reg else None
    return jsonify({"event": payload})


@events_bp.get("/<int:event_id>/poster")
def get_event_poster(event_id: int):
    event = db.session.get(Event, event_id)
    if not event or not event.poster_filename:
        return jsonify({"error": "Poster not found."}), 404
    return send_from_directory(current_app.config["UPLOAD_FOLDER"], event.poster_filename)


@events_bp.post("")
@roles_required("admin", "coordinator")
def create_event():
    data, poster_file = _extract_event_input()
    cleaned, errors = validate_event_payload(data, partial=False)
    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    if cleaned.get("coordinator_id"):
        coord = db.session.get(Coordinator, cleaned["coordinator_id"])
        if not coord:
            return jsonify({"error": "Selected coordinator does not exist."}), 400

    poster_filename = None
    if poster_file and poster_file.filename:
        poster_filename, err = _save_poster(poster_file)
        if err:
            return jsonify({"error": err, "fields": {"poster": err}}), 400

    event = Event(**cleaned, poster_filename=poster_filename, created_by=g.current_user.id)
    db.session.add(event)
    db.session.commit()

    return jsonify({"event": event.to_dict(include_stats=True), "message": "Event created successfully."}), 201


@events_bp.put("/<int:event_id>")
@events_bp.patch("/<int:event_id>")
@roles_required("admin", "coordinator")
def update_event(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    data, poster_file = _extract_event_input()
    cleaned, errors = validate_event_payload(data, partial=(request.method == "PATCH"))
    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    if "start_time" in cleaned and "end_time" not in cleaned and event.end_time <= cleaned["start_time"]:
        return jsonify({"error": "Validation failed.", "fields": {"end_time": "End time must be later than start time."}}), 400
    if "end_time" in cleaned and "start_time" not in cleaned and cleaned["end_time"] <= event.start_time:
        return jsonify({"error": "Validation failed.", "fields": {"end_time": "End time must be later than start time."}}), 400

    if "registration_start_date" in cleaned and "registration_end_date" not in cleaned:
        if event.registration_end_date < cleaned["registration_start_date"]:
            return jsonify({"error": "Validation failed.", "fields": {"registration_end_date": "Registration end date cannot be before start date."}}), 400
    if "registration_end_date" in cleaned and "registration_start_date" not in cleaned:
        if cleaned["registration_end_date"] < event.registration_start_date:
            return jsonify({"error": "Validation failed.", "fields": {"registration_end_date": "Registration end date cannot be before start date."}}), 400

    if "max_capacity" in cleaned:
        from app.models.registration import Registration
        occupied = event.registrations.filter(
            Registration.status.in_(["Pending", "Approved"])
        ).count()
        if cleaned["max_capacity"] < occupied:
            return jsonify(
                {
                    "error": f"Capacity cannot be less than currently registered participants ({occupied}).",
                    "fields": {"max_capacity": f"Minimum allowed capacity is {occupied}."},
                }
            ), 400

    if cleaned.get("coordinator_id"):
        if not db.session.get(Coordinator, cleaned["coordinator_id"]):
            return jsonify({"error": "Selected coordinator does not exist."}), 400

    remove_poster = str(data.get("remove_poster", "")).lower() in ("true", "1", "yes")
    if remove_poster and event.poster_filename:
        _remove_poster_file(event.poster_filename)
        event.poster_filename = None

    if poster_file and poster_file.filename:
        new_name, err = _save_poster(poster_file)
        if err:
            return jsonify({"error": err, "fields": {"poster": err}}), 400
        _remove_poster_file(event.poster_filename)
        event.poster_filename = new_name

    for key, val in cleaned.items():
        setattr(event, key, val)

    db.session.commit()
    return jsonify({"event": event.to_dict(include_stats=True), "message": "Event updated successfully."})


@events_bp.patch("/<int:event_id>/status")
@roles_required("admin", "coordinator")
def update_event_status(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    data = request.get_json(silent=True) or {}
    if "event_status" in data:
        es = str(data["event_status"]).strip()
        if es not in VALID_EVENT_STATUSES:
            return jsonify({"error": "Invalid event status."}), 400
        event.event_status = es
    if "registration_status" in data:
        rs = str(data["registration_status"]).strip()
        if rs not in VALID_REGISTRATION_OPEN_STATUSES:
            return jsonify({"error": "Invalid registration status."}), 400
        event.registration_status = rs

    db.session.commit()
    return jsonify({"event": event.to_dict(include_stats=True), "message": "Event status updated."})


@events_bp.delete("/<int:event_id>")
@roles_required("admin", "coordinator")
def delete_event(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    poster = event.poster_filename
    db.session.delete(event)
    db.session.commit()
    _remove_poster_file(poster)

    return jsonify({"message": "Event deleted successfully."})

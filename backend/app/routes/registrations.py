from datetime import date
from flask import Blueprint, request, jsonify, g
from app.extensions import db
from app.models.event import Event
from app.models.registration import Registration
from app.services.validation import validate_registration_payload, VALID_REGISTRATION_STATUSES
from app.utils.decorators import token_required, roles_required

registrations_bp = Blueprint("registrations", __name__, url_prefix="/api/registrations")


def _occupied_seats(event_id: int, exclude_reg_id: int | None = None) -> int:
    q = Registration.query.filter(
        Registration.event_id == event_id,
        Registration.status.in_(["Pending", "Approved"]),
    )
    if exclude_reg_id is not None:
        q = q.filter(Registration.id != exclude_reg_id)
    return q.count()


@registrations_bp.post("")
@token_required
def create_registration():
    data = request.get_json(silent=True) or {}
    event_id = data.get("event_id")
    try:
        event_id = int(event_id)
    except (TypeError, ValueError):
        return jsonify({"error": "A valid event is required."}), 400

    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    cleaned, errors = validate_registration_payload(data)
    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    if event.event_status in ("Completed", "Cancelled"):
        return jsonify({"error": f"Registration is not allowed for {event.event_status.lower()} events."}), 400

    if event.registration_status != "Open":
        return jsonify({"error": "Registration is currently closed for this event."}), 400

    today = date.today()
    if event.registration_start_date and today < event.registration_start_date:
        return jsonify({"error": f"Registration opens on {event.registration_start_date.isoformat()}."}), 400
    if event.registration_end_date and today > event.registration_end_date:
        return jsonify({"error": f"Registration closed on {event.registration_end_date.isoformat()}."}), 400

    # Check existing registration by email or PRN or user
    existing_email = Registration.query.filter_by(
        event_id=event.id, student_email=cleaned["student_email"]
    ).first()
    existing_prn = Registration.query.filter_by(
        event_id=event.id, prn=cleaned["prn"]
    ).first()

    # Prevent duplicate active registrations
    for existing in (existing_email, existing_prn):
        if existing and existing.status in ("Pending", "Approved"):
            return jsonify({"error": "You are already registered for this event."}), 409
        if existing and existing.status == "Rejected":
            return jsonify({"error": "A registration for this event was already rejected. Please contact the organizer."}), 409

    # Check capacity
    if _occupied_seats(event.id) >= event.max_capacity:
        return jsonify({"error": "This event has reached its maximum participant capacity."}), 400

    initial_status = "Pending" if event.requires_approval else "Approved"
    target_user_id = g.current_user.id if g.current_user.role == "student" else None

    # Reuse cancelled record if exact same student re-registers
    cancelled_match = existing_email or existing_prn
    if cancelled_match and cancelled_match.status == "Cancelled":
        if existing_email and existing_prn and existing_email.id != existing_prn.id:
            return jsonify({"error": "Email and PRN conflict with different previous records."}), 409
        cancelled_match.student_name = cleaned["student_name"]
        cancelled_match.prn = cleaned["prn"]
        cancelled_match.student_email = cleaned["student_email"]
        cancelled_match.department = cleaned["department"]
        cancelled_match.academic_year = cleaned["academic_year"]
        cancelled_match.contact_number = cleaned["contact_number"]
        cancelled_match.status = initial_status
        cancelled_match.attendance_status = "Not Marked"
        cancelled_match.remarks = None
        cancelled_match.user_id = target_user_id or cancelled_match.user_id
        db.session.commit()
        reg = cancelled_match
    else:
        reg = Registration(
            event_id=event.id,
            user_id=target_user_id,
            **cleaned,
            status=initial_status,
            attendance_status="Not Marked",
        )
        db.session.add(reg)
        db.session.commit()

    msg = (
        "Registration submitted and is pending admin approval."
        if initial_status == "Pending"
        else "Registration confirmed successfully!"
    )
    return jsonify({"registration": reg.to_dict(include_event=True), "message": msg}), 201


@registrations_bp.get("/my")
@token_required
def my_registrations():
    regs = (
        Registration.query.filter(
            db.or_(
                Registration.user_id == g.current_user.id,
                Registration.student_email == g.current_user.email.lower(),
            )
        )
        .order_by(Registration.registered_at.desc())
        .all()
    )
    return jsonify({"registrations": [r.to_dict(include_event=True) for r in regs]})


@registrations_bp.post("/<int:reg_id>/cancel")
@token_required
def cancel_registration(reg_id: int):
    reg = db.session.get(Registration, reg_id)
    if not reg:
        return jsonify({"error": "Registration not found."}), 404

    is_owner = (
        reg.user_id == g.current_user.id
        or reg.student_email.lower() == g.current_user.email.lower()
    )
    is_staff = g.current_user.role in ("admin", "coordinator")

    if not is_owner and not is_staff:
        return jsonify({"error": "You do not have permission to cancel this registration."}), 403

    if reg.status == "Cancelled":
        return jsonify({"error": "Registration is already cancelled."}), 400

    if not is_staff:
        if not reg.event.allow_cancellation:
            return jsonify({"error": "Cancellation is not permitted for this event."}), 400
        if reg.event.event_status in ("Completed", "Cancelled"):
            return jsonify({"error": f"Cannot cancel registration for a {reg.event.event_status.lower()} event."}), 400

    reg.status = "Cancelled"
    reg.attendance_status = "Not Marked"
    db.session.commit()
    return jsonify({"registration": reg.to_dict(include_event=True), "message": "Registration cancelled successfully."})


@registrations_bp.get("")
@roles_required("admin", "coordinator")
def list_all_registrations():
    query = Registration.query.join(Event)

    event_id = request.args.get("event_id")
    if event_id:
        try:
            query = query.filter(Registration.event_id == int(event_id))
        except ValueError:
            pass

    status = (request.args.get("status") or "").strip()
    if status and status in VALID_REGISTRATION_STATUSES:
        query = query.filter(Registration.status == status)

    department = (request.args.get("department") or "").strip()
    if department:
        query = query.filter(Registration.department == department)

    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(
            db.or_(
                Registration.student_name.ilike(like),
                Registration.prn.ilike(like),
                Registration.student_email.ilike(like),
                Registration.department.ilike(like),
                Event.title.ilike(like),
            )
        )

    regs = query.order_by(Registration.registered_at.desc()).all()
    return jsonify({"registrations": [r.to_dict(include_event=True) for r in regs], "total": len(regs)})


@registrations_bp.patch("/<int:reg_id>/status")
@roles_required("admin", "coordinator")
def update_registration_status(reg_id: int):
    reg = db.session.get(Registration, reg_id)
    if not reg:
        return jsonify({"error": "Registration not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status") or "").strip()
    if new_status not in VALID_REGISTRATION_STATUSES:
        return jsonify({"error": "Invalid registration status."}), 400

    # If restoring from Rejected/Cancelled to Pending/Approved, enforce capacity
    if new_status in ("Pending", "Approved") and reg.status not in ("Pending", "Approved"):
        if _occupied_seats(reg.event_id, exclude_reg_id=reg.id) >= reg.event.max_capacity:
            return jsonify({"error": "Cannot approve/restore: event capacity has been reached."}), 400

    reg.status = new_status
    if "remarks" in data:
        reg.remarks = str(data.get("remarks") or "").strip()[:300] or None
    if new_status in ("Rejected", "Cancelled"):
        reg.attendance_status = "Not Marked"

    db.session.commit()
    return jsonify({"registration": reg.to_dict(include_event=True), "message": f"Registration marked as {new_status}."})

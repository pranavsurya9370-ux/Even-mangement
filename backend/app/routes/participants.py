import re
from flask import Blueprint, request, jsonify, send_file
from app.extensions import db
from app.models.event import Event
from app.models.registration import Registration
from app.services.validation import VALID_REGISTRATION_STATUSES, VALID_ATTENDANCE_STATUSES
from app.services.excel_service import build_participants_excel
from app.utils.decorators import roles_required

participants_bp = Blueprint("participants", __name__, url_prefix="/api/events/<int:event_id>/participants")


def _safe_filename(text: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", (text or "event").strip())
    return cleaned.strip("_")[:60] or "event"


def _filtered_participants_query(event_id: int):
    query = Registration.query.filter_by(event_id=event_id)

    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(
            db.or_(
                Registration.student_name.ilike(like),
                Registration.prn.ilike(like),
                Registration.student_email.ilike(like),
                Registration.department.ilike(like),
                Registration.contact_number.ilike(like),
            )
        )

    department = (request.args.get("department") or "").strip()
    if department:
        query = query.filter(Registration.department == department)

    status = (request.args.get("status") or "").strip()
    if status and status in VALID_REGISTRATION_STATUSES:
        query = query.filter(Registration.status == status)

    attendance = (request.args.get("attendance_status") or "").strip()
    if attendance and attendance in VALID_ATTENDANCE_STATUSES:
        query = query.filter(Registration.attendance_status == attendance)

    return query.order_by(Registration.registered_at.desc())


@participants_bp.get("")
@roles_required("admin", "coordinator")
def list_event_participants(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    regs = _filtered_participants_query(event_id).all()

    # Available departments for filter dropdown derived from real registrations
    all_depts = [
        row[0]
        for row in db.session.query(Registration.department)
        .filter_by(event_id=event_id)
        .distinct()
        .order_by(Registration.department.asc())
        .all()
        if row[0]
    ]

    return jsonify(
        {
            "event": event.to_dict(include_stats=True),
            "participants": [r.to_dict() for r in regs],
            "total": len(regs),
            "departments": all_depts,
        }
    )


@participants_bp.patch("/<int:reg_id>/attendance")
@roles_required("admin", "coordinator")
def mark_single_attendance(event_id: int, reg_id: int):
    reg = Registration.query.filter_by(id=reg_id, event_id=event_id).first()
    if not reg:
        return jsonify({"error": "Participant record not found for this event."}), 404

    data = request.get_json(silent=True) or {}
    att = str(data.get("attendance_status") or "").strip()
    if att not in VALID_ATTENDANCE_STATUSES:
        return jsonify({"error": "Attendance status must be Present, Absent, or Not Marked."}), 400

    if reg.status != "Approved" and att in ("Present", "Absent"):
        return jsonify({"error": "Attendance can only be marked for Approved participants."}), 400

    reg.attendance_status = att
    db.session.commit()
    return jsonify({"participant": reg.to_dict(), "message": f"Attendance updated to {att}."})


@participants_bp.post("/attendance/bulk")
@roles_required("admin", "coordinator")
def mark_bulk_attendance(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    data = request.get_json(silent=True) or {}
    att = str(data.get("attendance_status") or "").strip()
    reg_ids = data.get("registration_ids") or []

    if att not in VALID_ATTENDANCE_STATUSES:
        return jsonify({"error": "Attendance status must be Present, Absent, or Not Marked."}), 400

    if not isinstance(reg_ids, list) or not reg_ids:
        return jsonify({"error": "Please select at least one participant."}), 400

    try:
        clean_ids = [int(i) for i in reg_ids]
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid participant IDs provided."}), 400

    regs = Registration.query.filter(
        Registration.event_id == event_id,
        Registration.id.in_(clean_ids),
    ).all()

    updated = 0
    skipped = 0
    for reg in regs:
        if att in ("Present", "Absent") and reg.status != "Approved":
            skipped += 1
            continue
        reg.attendance_status = att
        updated += 1

    db.session.commit()
    msg = f"Updated attendance to {att} for {updated} participant(s)."
    if skipped:
        msg += f" Skipped {skipped} non-approved record(s)."
    return jsonify({"updated": updated, "skipped": skipped, "message": msg})


@participants_bp.get("/export")
@roles_required("admin", "coordinator")
def export_event_participants(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    regs = _filtered_participants_query(event_id).all()
    excel_stream = build_participants_excel(event, regs)
    filename = f"participants_{_safe_filename(event.title)}.xlsx"
    return send_file(
        excel_stream,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )

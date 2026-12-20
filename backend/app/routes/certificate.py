import re
from flask import Blueprint, jsonify, send_file
from app.extensions import db
from app.models.event import Event
from app.models.registration import Registration
from app.services.excel_service import build_certificate_eligible_excel
from app.utils.decorators import cert_api_or_staff_required

certificate_bp = Blueprint("certificate", __name__, url_prefix="/api/certificate")


def _safe_filename(text: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", (text or "event").strip())
    return cleaned.strip("_")[:60] or "event"


def _get_eligible_regs(event: Event) -> list:
    all_approved = event.registrations.filter_by(status="Approved").order_by(Registration.student_name.asc()).all()
    if event.certificate_requires_attendance:
        return [r for r in all_approved if r.attendance_status == "Present"]
    return all_approved


@certificate_bp.get("/events")
@cert_api_or_staff_required
def list_certificate_events():
    events = Event.query.order_by(Event.event_date.desc()).all()
    result = []
    for ev in events:
        eligible = _get_eligible_regs(ev)
        result.append(
            {
                "event_id": ev.id,
                "event_name": ev.title,
                "category": ev.category,
                "event_date": ev.event_date.isoformat() if ev.event_date else None,
                "venue": ev.venue,
                "organizer": ev.organizer,
                "event_status": ev.event_status,
                "certificate_requires_attendance": bool(ev.certificate_requires_attendance),
                "eligible_participants_count": len(eligible),
            }
        )
    return jsonify({"events": result, "total": len(result)})


@certificate_bp.get("/events/<int:event_id>/eligible")
@cert_api_or_staff_required
def get_eligible_participants(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    eligible = _get_eligible_regs(event)
    rule = (
        "Approved registration AND Present attendance"
        if event.certificate_requires_attendance
        else "Approved registration"
    )

    return jsonify(
        {
            "event": {
                "id": event.id,
                "event_name": event.title,
                "category": event.category,
                "event_date": event.event_date.isoformat() if event.event_date else None,
                "start_time": event.start_time,
                "end_time": event.end_time,
                "venue": event.venue,
                "organizer": event.organizer,
                "coordinator_name": event.coordinator_name,
                "event_status": event.event_status,
                "eligibility_rule": rule,
            },
            "eligible_count": len(eligible),
            "participants": [
                {
                    "registration_id": r.id,
                    "student_name": r.student_name,
                    "student_email": r.student_email,
                    "prn": r.prn,
                    "department": r.department,
                    "academic_year": r.academic_year,
                    "contact_number": r.contact_number,
                    "event_name": event.title,
                    "event_date": event.event_date.isoformat() if event.event_date else None,
                    "registration_status": r.status,
                    "attendance_status": r.attendance_status,
                    "certificate_eligible": True,
                }
                for r in eligible
            ],
        }
    )


@certificate_bp.get("/events/<int:event_id>/export")
@cert_api_or_staff_required
def export_eligible_participants(event_id: int):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    eligible = _get_eligible_regs(event)
    stream = build_certificate_eligible_excel(event, eligible)
    filename = f"certificate_eligible_{_safe_filename(event.title)}.xlsx"
    return send_file(
        stream,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )

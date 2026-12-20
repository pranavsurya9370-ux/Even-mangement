from collections import defaultdict
from flask import Blueprint, jsonify, send_file
from app.models.event import Event
from app.models.registration import Registration
from app.services.excel_service import build_reports_excel
from app.utils.decorators import roles_required

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def compute_reports_data() -> dict:
    events = Event.query.order_by(Event.event_date.desc(), Event.id.desc()).all()
    regs = Registration.query.all()

    event_wise = [ev.to_dict(include_stats=True) for ev in events]

    status_counts = defaultdict(int)
    for ev in events:
        status_counts[ev.event_status] += 1

    dept_stats = defaultdict(lambda: {"department": "", "total": 0, "approved": 0, "pending": 0, "present": 0, "absent": 0})
    present_total = 0
    absent_total = 0
    not_marked_total = 0
    approved_total = 0
    active_total = 0

    for reg in regs:
        dept = reg.department or "Unspecified"
        entry = dept_stats[dept]
        entry["department"] = dept
        if reg.status in ("Pending", "Approved"):
            active_total += 1
            entry["total"] += 1
        if reg.status == "Pending":
            entry["pending"] += 1
        if reg.status == "Approved":
            approved_total += 1
            entry["approved"] += 1
            if reg.attendance_status == "Present":
                present_total += 1
                entry["present"] += 1
            elif reg.attendance_status == "Absent":
                absent_total += 1
                entry["absent"] += 1
            else:
                not_marked_total += 1

    department_wise = sorted(dept_stats.values(), key=lambda x: (-x["total"], x["department"]))

    return {
        "summary": {
            "total_events": len(events),
            "upcoming_events": status_counts["Upcoming"],
            "ongoing_events": status_counts["Ongoing"],
            "completed_events": status_counts["Completed"],
            "cancelled_events": status_counts["Cancelled"],
            "total_participants": active_total,
            "approved_participants": approved_total,
        },
        "attendance_summary": {
            "present": present_total,
            "absent": absent_total,
            "not_marked": not_marked_total,
        },
        "department_wise": department_wise,
        "event_wise": event_wise,
    }


@reports_bp.get("")
@roles_required("admin", "coordinator")
def get_reports():
    return jsonify(compute_reports_data())


@reports_bp.get("/export")
@roles_required("admin", "coordinator")
def export_reports():
    data = compute_reports_data()
    stream = build_reports_excel(data)
    return send_file(
        stream,
        as_attachment=True,
        download_name="event_management_reports.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )

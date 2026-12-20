from datetime import date
from flask import Blueprint, jsonify
from app.extensions import db
from app.models.event import Event
from app.models.registration import Registration
from app.models.user import User
from app.utils.decorators import roles_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("")
@roles_required("admin", "coordinator")
def get_dashboard():
    total_events = Event.query.count()
    upcoming_events_count = Event.query.filter_by(event_status="Upcoming").count()
    ongoing_events_count = Event.query.filter_by(event_status="Ongoing").count()
    completed_events_count = Event.query.filter_by(event_status="Completed").count()
    open_for_reg_count = Event.query.filter(
        Event.registration_status == "Open",
        Event.event_status.in_(["Upcoming", "Ongoing"]),
    ).count()

    total_registrations = Registration.query.filter(
        Registration.status.in_(["Pending", "Approved"])
    ).count()
    pending_registrations = Registration.query.filter_by(status="Pending").count()

    # Count distinct registered students by email + registered student accounts
    registered_student_emails = {
        r[0].lower()
        for r in db.session.query(Registration.student_email).distinct().all()
        if r[0]
    }
    student_user_emails = {
        u[0].lower()
        for u in db.session.query(User.email).filter_by(role="student").all()
        if u[0]
    }
    total_students = len(registered_student_emails | student_user_emails)

    recent_events = [
        ev.to_dict(include_stats=True)
        for ev in Event.query.order_by(Event.created_at.desc(), Event.id.desc()).limit(5).all()
    ]

    upcoming_events = [
        ev.to_dict(include_stats=True)
        for ev in Event.query.filter(
            Event.event_status.in_(["Upcoming", "Ongoing"]),
            Event.event_date >= date.today(),
        )
        .order_by(Event.event_date.asc(), Event.id.asc())
        .limit(5)
        .all()
    ]

    recent_registrations = [
        reg.to_dict(include_event=True)
        for reg in Registration.query.order_by(Registration.registered_at.desc(), Registration.id.desc())
        .limit(8)
        .all()
    ]

    return jsonify(
        {
            "stats": {
                "total_events": total_events,
                "upcoming_events": upcoming_events_count,
                "ongoing_events": ongoing_events_count,
                "completed_events": completed_events_count,
                "total_registrations": total_registrations,
                "pending_registrations": pending_registrations,
                "total_students": total_students,
                "open_for_registration": open_for_reg_count,
            },
            "recent_events": recent_events,
            "upcoming_events": upcoming_events,
            "recent_registrations": recent_registrations,
        }
    )

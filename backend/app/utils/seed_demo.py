"""Optional DEMO data loader (invoked manually via `flask seed-demo`).

Never called automatically at application startup.
Contains only clearly labeled demonstration configuration and sample event records.
"""
from datetime import date, timedelta
from app.extensions import db
from app.models.settings import AppSetting
from app.models.coordinator import Coordinator
from app.models.event import Event


def load_demo_data() -> None:
    if not AppSetting.get_value("departments"):
        AppSetting.set_value(
            "departments",
            [
                "Computer Engineering",
                "Information Technology",
                "Electronics & Telecommunication",
                "Mechanical Engineering",
                "Civil Engineering",
                "Data Science",
            ],
        )
    if not AppSetting.get_value("categories"):
        AppSetting.set_value(
            "categories",
            [
                "Technical Workshop",
                "Seminar",
                "Hackathon",
                "Cultural",
                "Sports",
                "Guest Lecture",
            ],
        )
    if not AppSetting.get_value("academic_years"):
        AppSetting.set_value(
            "academic_years",
            ["First Year (FE)", "Second Year (SE)", "Third Year (TE)", "Final Year (BE)"],
        )

    if Event.query.count() > 0:
        return

    today = date.today()
    coord = Coordinator.query.filter_by(email="demo.coordinator@example.edu").first()
    if not coord:
        coord = Coordinator(
            full_name="[DEMO] Faculty Coordinator",
            email="demo.coordinator@example.edu",
            contact_number="9000000001",
            department="Computer Engineering",
            designation="Assistant Professor",
        )
        db.session.add(coord)
        db.session.flush()

    ev1 = Event(
        title="[DEMO] Web Architecture Workshop",
        description="Hands-on demonstration workshop covering REST APIs, databases, and responsive web portals.",
        category="Technical Workshop",
        event_date=today + timedelta(days=10),
        start_time="10:00",
        end_time="13:00",
        venue="Seminar Hall A",
        organizer="Computer Engineering Department",
        coordinator_id=coord.id,
        coordinator_name=coord.full_name,
        coordinator_contact=f"{coord.contact_number} ({coord.email})",
        max_capacity=60,
        registration_start_date=today - timedelta(days=2),
        registration_end_date=today + timedelta(days=8),
        registration_fee=0.0,
        registration_status="Open",
        event_status="Upcoming",
        requires_approval=True,
        allow_cancellation=True,
        certificate_requires_attendance=True,
    )
    ev2 = Event(
        title="[DEMO] Annual Industry Readiness Seminar",
        description="Demonstration seminar on software engineering practices and academic project delivery.",
        category="Seminar",
        event_date=today - timedelta(days=5),
        start_time="14:00",
        end_time="16:30",
        venue="Main Auditorium",
        organizer="Training & Placement Cell",
        coordinator_id=coord.id,
        coordinator_name=coord.full_name,
        coordinator_contact=f"{coord.contact_number} ({coord.email})",
        max_capacity=120,
        registration_start_date=today - timedelta(days=20),
        registration_end_date=today - timedelta(days=6),
        registration_fee=0.0,
        registration_status="Closed",
        event_status="Completed",
        requires_approval=False,
        allow_cancellation=False,
        certificate_requires_attendance=True,
    )
    db.session.add_all([ev1, ev2])
    db.session.commit()

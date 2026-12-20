from datetime import datetime, timezone, date
from app.extensions import db


class Event(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(100), nullable=False, index=True)

    event_date = db.Column(db.Date, nullable=False, index=True)
    start_time = db.Column(db.String(20), nullable=False)  # HH:MM
    end_time = db.Column(db.String(20), nullable=False)    # HH:MM
    venue = db.Column(db.String(200), nullable=False)

    organizer = db.Column(db.String(150), nullable=False)
    coordinator_id = db.Column(db.Integer, db.ForeignKey("coordinators.id", ondelete="SET NULL"), nullable=True)
    coordinator_name = db.Column(db.String(150), nullable=False)
    coordinator_contact = db.Column(db.String(120), nullable=False)

    max_capacity = db.Column(db.Integer, nullable=False)
    registration_start_date = db.Column(db.Date, nullable=False)
    registration_end_date = db.Column(db.Date, nullable=False)

    poster_filename = db.Column(db.String(255), nullable=True)
    registration_fee = db.Column(db.Float, nullable=False, default=0.0)

    registration_status = db.Column(db.String(20), nullable=False, default="Open", index=True)  # Open | Closed
    event_status = db.Column(db.String(20), nullable=False, default="Upcoming", index=True)     # Upcoming | Ongoing | Completed | Cancelled

    requires_approval = db.Column(db.Boolean, nullable=False, default=False)
    allow_cancellation = db.Column(db.Boolean, nullable=False, default=True)
    certificate_requires_attendance = db.Column(db.Boolean, nullable=False, default=True)

    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    assigned_coordinator = db.relationship("Coordinator", back_populates="events")
    creator = db.relationship("User", foreign_keys=[created_by])
    registrations = db.relationship(
        "Registration",
        back_populates="event",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def count_active_registrations(self) -> int:
        return self.registrations.filter(
            db.and_(
                # Pending + Approved reserve seats
                RegistrationRef.status.in_(["Pending", "Approved"])
            )
        ).count()

    def to_dict(self, include_stats: bool = True) -> dict:
        data = {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "event_date": self.event_date.isoformat() if self.event_date else None,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "venue": self.venue,
            "organizer": self.organizer,
            "coordinator_id": self.coordinator_id,
            "coordinator_name": self.coordinator_name,
            "coordinator_contact": self.coordinator_contact,
            "max_capacity": self.max_capacity,
            "registration_start_date": self.registration_start_date.isoformat() if self.registration_start_date else None,
            "registration_end_date": self.registration_end_date.isoformat() if self.registration_end_date else None,
            "poster_filename": self.poster_filename,
            "poster_url": f"/api/events/{self.id}/poster" if self.poster_filename else None,
            "registration_fee": float(self.registration_fee or 0.0),
            "registration_status": self.registration_status,
            "event_status": self.event_status,
            "requires_approval": bool(self.requires_approval),
            "allow_cancellation": bool(self.allow_cancellation),
            "certificate_requires_attendance": bool(self.certificate_requires_attendance),
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

        if include_stats:
            all_regs = self.registrations.all()
            approved_count = sum(1 for r in all_regs if r.status == "Approved")
            pending_count = sum(1 for r in all_regs if r.status == "Pending")
            rejected_count = sum(1 for r in all_regs if r.status == "Rejected")
            cancelled_count = sum(1 for r in all_regs if r.status == "Cancelled")
            occupied_seats = approved_count + pending_count
            present_count = sum(1 for r in all_regs if r.status == "Approved" and r.attendance_status == "Present")
            absent_count = sum(1 for r in all_regs if r.status == "Approved" and r.attendance_status == "Absent")
            eligible_count = sum(
                1
                for r in all_regs
                if r.status == "Approved"
                and (not self.certificate_requires_attendance or r.attendance_status == "Present")
            )

            today = date.today()
            is_within_window = (
                self.registration_start_date <= today <= self.registration_end_date
                if self.registration_start_date and self.registration_end_date
                else True
            )
            can_register = (
                self.registration_status == "Open"
                and self.event_status in ("Upcoming", "Ongoing")
                and is_within_window
                and occupied_seats < self.max_capacity
            )

            data.update(
                {
                    "registered_count": occupied_seats,
                    "approved_count": approved_count,
                    "pending_count": pending_count,
                    "rejected_count": rejected_count,
                    "cancelled_count": cancelled_count,
                    "total_registrations_all": len(all_regs),
                    "available_seats": max(0, self.max_capacity - occupied_seats),
                    "present_count": present_count,
                    "absent_count": absent_count,
                    "eligible_for_certificate_count": eligible_count,
                    "can_register": can_register,
                    "is_within_registration_window": is_within_window,
                }
            )
        return data


# Local import avoided at top to prevent circular reference
from .registration import Registration as RegistrationRef  # noqa: E402

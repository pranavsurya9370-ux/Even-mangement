from datetime import datetime, timezone
from app.extensions import db


class Registration(db.Model):
    __tablename__ = "registrations"
    __table_args__ = (
        db.UniqueConstraint("event_id", "student_email", name="uq_event_student_email"),
        db.UniqueConstraint("event_id", "prn", name="uq_event_prn"),
    )

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    student_name = db.Column(db.String(150), nullable=False)
    prn = db.Column(db.String(60), nullable=False, index=True)
    student_email = db.Column(db.String(150), nullable=False, index=True)
    department = db.Column(db.String(120), nullable=False, index=True)
    academic_year = db.Column(db.String(60), nullable=False)
    contact_number = db.Column(db.String(30), nullable=False)

    status = db.Column(db.String(20), nullable=False, default="Approved", index=True)  # Pending | Approved | Rejected | Cancelled
    attendance_status = db.Column(db.String(20), nullable=False, default="Not Marked", index=True)  # Not Marked | Present | Absent
    remarks = db.Column(db.String(300), nullable=True)

    registered_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    event = db.relationship("Event", back_populates="registrations")
    user = db.relationship("User", back_populates="registrations")

    def is_certificate_eligible(self) -> bool:
        if self.status != "Approved":
            return False
        if self.event and self.event.certificate_requires_attendance:
            return self.attendance_status == "Present"
        return True

    def to_dict(self, include_event: bool = False) -> dict:
        data = {
            "id": self.id,
            "event_id": self.event_id,
            "user_id": self.user_id,
            "student_name": self.student_name,
            "prn": self.prn,
            "student_email": self.student_email,
            "department": self.department,
            "academic_year": self.academic_year,
            "contact_number": self.contact_number,
            "status": self.status,
            "attendance_status": self.attendance_status,
            "remarks": self.remarks or "",
            "certificate_eligible": self.is_certificate_eligible(),
            "registered_at": self.registered_at.isoformat() if self.registered_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_event and self.event:
            data["event"] = {
                "id": self.event.id,
                "title": self.event.title,
                "category": self.event.category,
                "event_date": self.event.event_date.isoformat() if self.event.event_date else None,
                "start_time": self.event.start_time,
                "end_time": self.event.end_time,
                "venue": self.event.venue,
                "organizer": self.event.organizer,
                "event_status": self.event.event_status,
                "registration_status": self.event.registration_status,
                "allow_cancellation": bool(self.event.allow_cancellation),
                "certificate_requires_attendance": bool(self.event.certificate_requires_attendance),
            }
        return data

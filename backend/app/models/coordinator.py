from datetime import datetime, timezone
from app.extensions import db


class Coordinator(db.Model):
    __tablename__ = "coordinators"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    contact_number = db.Column(db.String(30), nullable=False)
    department = db.Column(db.String(120), nullable=True)
    designation = db.Column(db.String(120), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    user = db.relationship("User", foreign_keys=[user_id])
    events = db.relationship("Event", back_populates="assigned_coordinator", lazy="dynamic")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "contact_number": self.contact_number,
            "department": self.department or "",
            "designation": self.designation or "",
            "user_id": self.user_id,
            "events_count": self.events.count(),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

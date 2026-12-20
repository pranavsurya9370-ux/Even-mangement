import json
from datetime import datetime, timezone
from app.extensions import db


class AppSetting(db.Model):
    __tablename__ = "app_settings"

    key = db.Column(db.String(100), primary_key=True)
    value_json = db.Column(db.Text, nullable=False)
    updated_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    @classmethod
    def get_value(cls, key: str, default=None):
        row = db.session.get(cls, key)
        if not row:
            return default
        try:
            return json.loads(row.value_json)
        except (TypeError, json.JSONDecodeError):
            return default

    @classmethod
    def set_value(cls, key: str, value) -> None:
        row = db.session.get(cls, key)
        serialized = json.dumps(value)
        if row:
            row.value_json = serialized
        else:
            row = cls(key=key, value_json=serialized)
            db.session.add(row)
        db.session.commit()

from .auth import auth_bp
from .events import events_bp
from .registrations import registrations_bp
from .participants import participants_bp
from .coordinators import coordinators_bp
from .dashboard import dashboard_bp
from .reports import reports_bp
from .certificate import certificate_bp
from .settings import settings_bp

__all__ = [
    "auth_bp",
    "events_bp",
    "registrations_bp",
    "participants_bp",
    "coordinators_bp",
    "dashboard_bp",
    "reports_bp",
    "certificate_bp",
    "settings_bp",
]

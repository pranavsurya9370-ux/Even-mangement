from functools import wraps
import hmac
import jwt
from flask import request, jsonify, g, current_app
from app.extensions import db
from app.models.user import User
from app.services.auth_service import decode_access_token


def _extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def get_optional_current_user():
    token = _extract_bearer_token()
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub"))
    except (jwt.PyJWTError, TypeError, ValueError):
        return None
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None
    return user


def token_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        try:
            payload = decode_access_token(token)
            user_id = int(payload.get("sub"))
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired. Please log in again."}), 401
        except (jwt.PyJWTError, TypeError, ValueError):
            return jsonify({"error": "Invalid authentication token."}), 401

        user = db.session.get(User, user_id)
        if not user or not user.is_active:
            return jsonify({"error": "Account not found or inactive."}), 401

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def roles_required(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        @token_required
        def wrapper(*args, **kwargs):
            if g.current_user.role not in allowed_roles:
                return jsonify({"error": "You do not have permission to perform this action."}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def cert_api_or_staff_required(fn):
    """Allows either a valid X-API-Key matching CERTIFICATE_API_KEY or an Admin/Coordinator JWT."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        configured_key = current_app.config.get("CERTIFICATE_API_KEY", "")
        provided_key = request.headers.get("X-API-Key", "").strip()
        if configured_key and provided_key and hmac.compare_digest(provided_key, configured_key):
            g.current_user = None
            g.auth_via_api_key = True
            return fn(*args, **kwargs)

        user = get_optional_current_user()
        if user and user.role in ("admin", "coordinator"):
            g.current_user = user
            g.auth_via_api_key = False
            return fn(*args, **kwargs)

        return jsonify({"error": "Valid certificate API key or admin/coordinator authentication required."}), 401

    return wrapper

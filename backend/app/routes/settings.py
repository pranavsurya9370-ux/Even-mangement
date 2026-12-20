from flask import Blueprint, request, jsonify, current_app
from app.models.settings import AppSetting
from app.utils.decorators import roles_required

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


def _clean_string_list(values) -> list[str]:
    if not isinstance(values, list):
        return []
    seen = set()
    cleaned = []
    for item in values:
        text = str(item or "").strip()
        if text and text.lower() not in seen:
            seen.add(text.lower())
            cleaned.append(text)
    return cleaned


def get_public_config() -> dict:
    return {
        "app_name": AppSetting.get_value("app_name", current_app.config.get("APP_NAME", "Event Manager")),
        "institution_name": AppSetting.get_value(
            "institution_name", current_app.config.get("INSTITUTION_NAME", "College Event Portal")
        ),
        "departments": AppSetting.get_value("departments", []),
        "categories": AppSetting.get_value("categories", []),
        "academic_years": AppSetting.get_value("academic_years", []),
    }


@settings_bp.get("/public")
def public_settings():
    return jsonify(get_public_config())


@settings_bp.get("")
@roles_required("admin", "coordinator")
def get_settings():
    config = get_public_config()
    config["certificate_api_key_configured"] = bool(current_app.config.get("CERTIFICATE_API_KEY"))
    return jsonify(config)


@settings_bp.put("")
@roles_required("admin")
def update_settings():
    data = request.get_json(silent=True) or {}

    if "app_name" in data:
        val = str(data.get("app_name") or "").strip()[:100]
        if val:
            AppSetting.set_value("app_name", val)

    if "institution_name" in data:
        val = str(data.get("institution_name") or "").strip()[:150]
        if val:
            AppSetting.set_value("institution_name", val)

    for key in ("departments", "categories", "academic_years"):
        if key in data:
            AppSetting.set_value(key, _clean_string_list(data.get(key)))

    config = get_public_config()
    config["certificate_api_key_configured"] = bool(current_app.config.get("CERTIFICATE_API_KEY"))
    return jsonify({"settings": config, "message": "Settings saved successfully."})

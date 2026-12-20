from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.coordinator import Coordinator
from app.models.event import Event
from app.models.user import User
from app.services.validation import is_valid_email, clean_str
from app.utils.decorators import roles_required

coordinators_bp = Blueprint("coordinators", __name__, url_prefix="/api/coordinators")


@coordinators_bp.get("")
@roles_required("admin", "coordinator")
def list_coordinators():
    coords = Coordinator.query.order_by(Coordinator.full_name.asc()).all()
    return jsonify({"coordinators": [c.to_dict() for c in coords], "total": len(coords)})


@coordinators_bp.post("")
@roles_required("admin", "coordinator")
def create_coordinator():
    data = request.get_json(silent=True) or {}
    full_name = clean_str(data.get("full_name"), 150)
    email = clean_str(data.get("email"), 150).lower()
    contact_number = clean_str(data.get("contact_number"), 30)
    department = clean_str(data.get("department"), 120)
    designation = clean_str(data.get("designation"), 120)
    portal_password = str(data.get("portal_password") or "")
    create_login = bool(data.get("create_login"))

    errors = {}
    if not full_name:
        errors["full_name"] = "Full name is required."
    if not is_valid_email(email):
        errors["email"] = "A valid email address is required."
    elif Coordinator.query.filter_by(email=email).first():
        errors["email"] = "A coordinator with this email already exists."
    if not contact_number:
        errors["contact_number"] = "Contact number is required."
    if create_login and len(portal_password) < 6:
        errors["portal_password"] = "Password must be at least 6 characters."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    user_id = None
    if create_login:
        existing_user = User.query.filter_by(email=email).first()
        if existing_user:
            return jsonify({"error": "A user account with this email already exists."}), 409
        new_user = User(
            full_name=full_name,
            email=email,
            role="coordinator",
            department=department or None,
            contact_number=contact_number,
        )
        new_user.set_password(portal_password)
        db.session.add(new_user)
        db.session.flush()
        user_id = new_user.id

    coord = Coordinator(
        full_name=full_name,
        email=email,
        contact_number=contact_number,
        department=department or None,
        designation=designation or None,
        user_id=user_id,
    )
    db.session.add(coord)
    db.session.commit()

    return jsonify({"coordinator": coord.to_dict(), "message": "Coordinator added successfully."}), 201


@coordinators_bp.put("/<int:coord_id>")
@roles_required("admin", "coordinator")
def update_coordinator(coord_id: int):
    coord = db.session.get(Coordinator, coord_id)
    if not coord:
        return jsonify({"error": "Coordinator not found."}), 404

    data = request.get_json(silent=True) or {}
    full_name = clean_str(data.get("full_name", coord.full_name), 150)
    email = clean_str(data.get("email", coord.email), 150).lower()
    contact_number = clean_str(data.get("contact_number", coord.contact_number), 30)
    department = clean_str(data.get("department", coord.department), 120)
    designation = clean_str(data.get("designation", coord.designation), 120)

    if not full_name or not contact_number or not is_valid_email(email):
        return jsonify({"error": "Valid name, email, and contact number are required."}), 400

    duplicate = Coordinator.query.filter(Coordinator.email == email, Coordinator.id != coord.id).first()
    if duplicate:
        return jsonify({"error": "Another coordinator already uses this email."}), 409

    coord.full_name = full_name
    coord.email = email
    coord.contact_number = contact_number
    coord.department = department or None
    coord.designation = designation or None
    db.session.commit()

    return jsonify({"coordinator": coord.to_dict(), "message": "Coordinator updated."})


@coordinators_bp.delete("/<int:coord_id>")
@roles_required("admin")
def delete_coordinator(coord_id: int):
    coord = db.session.get(Coordinator, coord_id)
    if not coord:
        return jsonify({"error": "Coordinator not found."}), 404

    db.session.delete(coord)
    db.session.commit()
    return jsonify({"message": "Coordinator removed."})


@coordinators_bp.post("/assign")
@roles_required("admin", "coordinator")
def assign_coordinator_to_event():
    data = request.get_json(silent=True) or {}
    try:
        event_id = int(data.get("event_id"))
        coord_id = int(data.get("coordinator_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "Valid event_id and coordinator_id are required."}), 400

    event = db.session.get(Event, event_id)
    coord = db.session.get(Coordinator, coord_id)
    if not event or not coord:
        return jsonify({"error": "Event or coordinator not found."}), 404

    event.coordinator_id = coord.id
    event.coordinator_name = coord.full_name
    event.coordinator_contact = f"{coord.contact_number} ({coord.email})"
    db.session.commit()

    return jsonify({"event": event.to_dict(include_stats=True), "message": "Coordinator assigned to event."})

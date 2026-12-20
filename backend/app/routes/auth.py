from flask import Blueprint, request, jsonify, g
from app.extensions import db
from app.models.user import User
from app.services.auth_service import create_access_token
from app.services.validation import is_valid_email, clean_str
from app.utils.decorators import token_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.get("/setup-status")
def setup_status():
    admin_count = User.query.filter_by(role="admin").count()
    return jsonify({"needs_admin_setup": admin_count == 0})


@auth_bp.post("/setup-admin")
def setup_admin():
    # Only permitted when no admin account exists yet
    if User.query.filter_by(role="admin").count() > 0:
        return jsonify({"error": "Initial administrator setup is already completed."}), 403

    data = request.get_json(silent=True) or {}
    full_name = clean_str(data.get("full_name"), 150)
    email = clean_str(data.get("email"), 150).lower()
    password = str(data.get("password") or "")
    department = clean_str(data.get("department"), 120)
    contact_number = clean_str(data.get("contact_number"), 30)

    errors = {}
    if not full_name:
        errors["full_name"] = "Full name is required."
    if not is_valid_email(email):
        errors["email"] = "A valid email address is required."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters."
    if User.query.filter_by(email=email).first():
        errors["email"] = "An account with this email already exists."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    admin = User(
        full_name=full_name,
        email=email,
        role="admin",
        department=department or None,
        contact_number=contact_number or None,
    )
    admin.set_password(password)
    db.session.add(admin)
    db.session.commit()

    token = create_access_token(admin)
    return jsonify({"token": token, "user": admin.to_dict()}), 201


@auth_bp.post("/register")
def register_student():
    data = request.get_json(silent=True) or {}
    full_name = clean_str(data.get("full_name"), 150)
    email = clean_str(data.get("email"), 150).lower()
    password = str(data.get("password") or "")
    prn = clean_str(data.get("prn"), 60).upper()
    department = clean_str(data.get("department"), 120)
    academic_year = clean_str(data.get("academic_year"), 60)
    contact_number = clean_str(data.get("contact_number"), 30)

    errors = {}
    if not full_name:
        errors["full_name"] = "Full name is required."
    if not is_valid_email(email):
        errors["email"] = "A valid college email address is required."
    elif User.query.filter_by(email=email).first():
        errors["email"] = "An account with this email already exists."
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters."
    if not prn:
        errors["prn"] = "PRN / Student ID is required."
    if not department:
        errors["department"] = "Department is required."
    if not academic_year:
        errors["academic_year"] = "Academic year / class is required."
    if not contact_number:
        errors["contact_number"] = "Contact number is required."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    user = User(
        full_name=full_name,
        email=email,
        role="student",
        prn=prn,
        department=department,
        academic_year=academic_year,
        contact_number=contact_number,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = clean_str(data.get("email"), 150).lower()
    password = str(data.get("password") or "")

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401

    if not user.is_active:
        return jsonify({"error": "This account has been deactivated."}), 403

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.post("/logout")
@token_required
def logout():
    # Stateless JWT logout; client removes token. Endpoint confirms valid session termination.
    return jsonify({"message": "Logged out successfully."})


@auth_bp.get("/me")
@token_required
def me():
    return jsonify({"user": g.current_user.to_dict()})


@auth_bp.put("/me")
@token_required
def update_profile():
    user = g.current_user
    data = request.get_json(silent=True) or {}

    if "full_name" in data:
        name = clean_str(data.get("full_name"), 150)
        if not name:
            return jsonify({"error": "Full name cannot be empty."}), 400
        user.full_name = name
    if "prn" in data:
        user.prn = clean_str(data.get("prn"), 60).upper() or None
    if "department" in data:
        user.department = clean_str(data.get("department"), 120) or None
    if "academic_year" in data:
        user.academic_year = clean_str(data.get("academic_year"), 60) or None
    if "contact_number" in data:
        user.contact_number = clean_str(data.get("contact_number"), 30) or None

    db.session.commit()
    return jsonify({"user": user.to_dict(), "message": "Profile updated."})


@auth_bp.post("/change-password")
@token_required
def change_password():
    user = g.current_user
    data = request.get_json(silent=True) or {}
    current_pw = str(data.get("current_password") or "")
    new_pw = str(data.get("new_password") or "")

    if not user.check_password(current_pw):
        return jsonify({"error": "Current password is incorrect."}), 400
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400

    user.set_password(new_pw)
    db.session.commit()
    return jsonify({"message": "Password changed successfully."})

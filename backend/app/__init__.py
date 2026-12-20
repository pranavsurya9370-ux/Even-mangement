from pathlib import Path
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config
from app.extensions import db
from app.utils.errors import register_error_handlers


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    # Register blueprints
    from app.routes import (
        auth_bp,
        events_bp,
        registrations_bp,
        participants_bp,
        coordinators_bp,
        dashboard_bp,
        reports_bp,
        certificate_bp,
        settings_bp,
    )

    app.register_blueprint(auth_bp)
    app.register_blueprint(events_bp)
    app.register_blueprint(registrations_bp)
    app.register_blueprint(participants_bp)
    app.register_blueprint(coordinators_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(certificate_bp)
    app.register_blueprint(settings_bp)

    register_error_handlers(app)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "event-manager-api"})

    # Serve built React frontend from the same origin when frontend/dist exists
    frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
    if frontend_dist.is_dir():
        dist_str = str(frontend_dist)

        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def serve_spa(path: str):
            if path.startswith("api/"):
                return jsonify({"error": "API endpoint not found."}), 404
            candidate = frontend_dist / path
            if path and candidate.is_file():
                return send_from_directory(dist_str, path)
            return send_from_directory(dist_str, "index.html")

    with app.app_context():
        # Ensure tables exist (safe & idempotent; SQLite and PostgreSQL compatible)
        from app import models  # noqa: F401
        db.create_all()

    return app

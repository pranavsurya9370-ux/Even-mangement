from flask import jsonify
from werkzeug.exceptions import HTTPException


def register_error_handlers(app):
    @app.errorhandler(413)
    def handle_file_too_large(_err):
        max_mb = app.config.get("MAX_CONTENT_LENGTH", 5 * 1024 * 1024) // (1024 * 1024)
        return jsonify({"error": f"Uploaded file exceeds the {max_mb} MB size limit."}), 413

    @app.errorhandler(HTTPException)
    def handle_http_exception(err):
        return jsonify({"error": err.description or err.name}), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        app.logger.exception("Unhandled error: %s", err)
        return jsonify({"error": "An unexpected server error occurred."}), 500

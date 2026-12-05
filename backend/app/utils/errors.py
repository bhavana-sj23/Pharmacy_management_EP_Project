from flask import jsonify

class AppError(Exception):
    def __init__(self, message, code="APP_ERROR", status_code=400, details=None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}

    def to_dict(self):
        return {
            "error": {
                "code": self.code,
                "message": self.message,
                "details": self.details,
            }
        }


class ValidationError(AppError):
    def __init__(self, message, details=None):
        super().__init__(message, code="VALIDATION_ERROR", status_code=422, details=details)


class UnauthorizedError(AppError):
    def __init__(self, message="Authentication required", details=None):
        super().__init__(message, code="UNAUTHORIZED", status_code=401, details=details)


class ForbiddenError(AppError):
    def __init__(self, message="Access forbidden. Insufficient permissions.", details=None):
        super().__init__(message, code="FORBIDDEN", status_code=403, details=details)


class NotFoundError(AppError):
    def __init__(self, message="Resource not found", details=None):
        super().__init__(message, code="NOT_FOUND", status_code=404, details=details)


class ConflictError(AppError):
    def __init__(self, message="Resource conflict or version mismatch", details=None):
        super().__init__(message, code="CONFLICT", status_code=409, details=details)


def register_error_handlers(app):
    @app.errorhandler(AppError)
    def handle_app_error(err):
        response = jsonify(err.to_dict())
        response.status_code = err.status_code
        return response

    @app.errorhandler(400)
    def handle_bad_request(err):
        return jsonify({
            "error": {
                "code": "BAD_REQUEST",
                "message": str(err.description) if hasattr(err, "description") else "Bad request",
                "details": {},
            }
        }), 400

    @app.errorhandler(404)
    def handle_404(err):
        return jsonify({
            "error": {
                "code": "NOT_FOUND",
                "message": "Endpoint or resource not found",
                "details": {},
            }
        }), 404

    @app.errorhandler(405)
    def handle_405(err):
        return jsonify({
            "error": {
                "code": "METHOD_NOT_ALLOWED",
                "message": "Method not allowed for requested endpoint",
                "details": {},
            }
        }), 405

    @app.errorhandler(429)
    def handle_429(err):
        return jsonify({
            "error": {
                "code": "RATE_LIMIT_EXCEEDED",
                "message": "Too many requests. Please wait a moment and try again.",
                "details": {"limit": str(err.description) if hasattr(err, "description") else ""},
            }
        }), 429

    @app.errorhandler(500)
    def handle_server_error(err):
        return jsonify({
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An internal server error occurred",
                "details": {},
            }
        }), 500


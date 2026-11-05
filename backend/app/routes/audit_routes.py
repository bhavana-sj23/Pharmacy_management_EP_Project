from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.audit_service import AuditService
from app.utils.decorators import get_current_user, permission_required

audit_bp = Blueprint("audit_logs", __name__)

@audit_bp.route("", methods=["GET"])
@jwt_required()
@permission_required("audit:read")
def list_audit_logs():
    user = get_current_user()
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    action = request.args.get("action")
    resource_type = request.args.get("resource_type")
    filter_user_id = request.args.get("user_id")

    logs = AuditService.list_logs(
        organization_id=user.organization_id,
        branch_id=user.branch_id,
        page=page,
        per_page=per_page,
        action=action,
        resource_type=resource_type,
        user_id=filter_user_id,
    )
    return jsonify(logs), 200


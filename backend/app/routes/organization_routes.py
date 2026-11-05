from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.organization_service import OrganizationService
from app.utils.decorators import get_current_user, permission_required, role_required

org_bp = Blueprint("organizations", __name__)

@org_bp.route("", methods=["GET"])
@jwt_required()
def get_organization():
    user = get_current_user()
    org = OrganizationService.get_organization(user.organization_id)
    return jsonify({"organization": org}), 200

@org_bp.route("", methods=["PUT"])
@jwt_required()
@permission_required("settings:manage")
def update_organization():
    user = get_current_user()
    data = request.get_json() or {}
    updated = OrganizationService.update_organization(user.organization_id, data, user=user)
    return jsonify({"organization": updated}), 200

@org_bp.route("/branches", methods=["GET"])
@jwt_required()
def list_branches():
    user = get_current_user()
    branches = OrganizationService.list_branches(user.organization_id)
    return jsonify({"branches": branches}), 200

@org_bp.route("/branches", methods=["POST"])
@jwt_required()
@permission_required("settings:manage")
def create_branch():
    user = get_current_user()
    data = request.get_json() or {}
    created = OrganizationService.create_branch(user.organization_id, data, user=user)
    return jsonify({"branch": created}), 201

@org_bp.route("/branches/<branch_id>", methods=["GET"])
@jwt_required()
def get_branch(branch_id):
    user = get_current_user()
    branch = OrganizationService.get_branch(branch_id, user.organization_id)
    return jsonify({"branch": branch}), 200

@org_bp.route("/branches/<branch_id>", methods=["PUT"])
@jwt_required()
@permission_required("settings:manage")
def update_branch(branch_id):
    user = get_current_user()
    data = request.get_json() or {}
    updated = OrganizationService.update_branch(branch_id, user.organization_id, data, user=user)
    return jsonify({"branch": updated}), 200

@org_bp.route("/settings", methods=["GET"])
@jwt_required()
def get_settings():
    user = get_current_user()
    settings = OrganizationService.get_settings(user.organization_id, user.branch_id)
    return jsonify({"settings": settings}), 200

@org_bp.route("/settings", methods=["POST"])
@jwt_required()
@permission_required("settings:manage")
def update_settings():
    user = get_current_user()
    data = request.get_json() or {}
    updated = OrganizationService.update_settings(user.organization_id, data, branch_id=user.branch_id, user=user)
    return jsonify({"settings": updated}), 200


from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.user_service import UserService
from app.services.rbac_service import RBACService
from app.utils.decorators import get_current_user, permission_required

user_bp = Blueprint("users", __name__)

@user_bp.route("", methods=["GET"])
@jwt_required()
@permission_required("users:manage")
def list_users():
    user = get_current_user()
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    result = UserService.list_users(org_id=user.organization_id, page=page, per_page=per_page)
    return jsonify(result), 200

@user_bp.route("", methods=["POST"])
@jwt_required()
@permission_required("users:manage")
def create_user():
    user = get_current_user()
    data = request.get_json() or {}
    created = UserService.create_user(org_id=user.organization_id, data=data, current_user=user)
    return jsonify({"user": created}), 201

@user_bp.route("/<user_id>", methods=["GET"])
@jwt_required()
@permission_required("users:manage")
def get_user(user_id):
    user = get_current_user()
    found = UserService.get_user(user_id=user_id, org_id=user.organization_id)
    return jsonify({"user": found}), 200

@user_bp.route("/<user_id>", methods=["PUT"])
@jwt_required()
@permission_required("users:manage")
def update_user(user_id):
    user = get_current_user()
    data = request.get_json() or {}
    updated = UserService.update_user(user_id=user_id, org_id=user.organization_id, data=data, current_user=user)
    return jsonify({"user": updated}), 200

@user_bp.route("/roles", methods=["GET"])
@jwt_required()
def list_roles():
    result = RBACService.list_roles_and_permissions()
    return jsonify(result), 200


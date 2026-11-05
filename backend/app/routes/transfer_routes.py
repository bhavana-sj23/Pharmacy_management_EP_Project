from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.transfer_service import TransferService, SyncService
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

transfer_bp = Blueprint("transfers", __name__)

@transfer_bp.route("", methods=["GET"])
@jwt_required()
@permission_required("inventory:read")
def list_transfers():
    user = get_current_user()
    branch_id = request.args.get("branch_id")
    transfers = TransferService.list_transfers(user.organization_id, branch_id=branch_id)
    return jsonify({"transfers": transfers}), 200

@transfer_bp.route("", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def create_transfer():
    user = get_current_user()
    data = request.get_json() or {}
    transfer = TransferService.create_transfer(user.organization_id, data, user=user)
    return jsonify({"transfer": transfer}), 201

@transfer_bp.route("/<transfer_id>/dispatch", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def dispatch_transfer(transfer_id):
    user = get_current_user()
    transfer = TransferService.dispatch_transfer(transfer_id, user.organization_id, user=user)
    return jsonify({"transfer": transfer}), 200

@transfer_bp.route("/<transfer_id>/receive", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def receive_transfer(transfer_id):
    user = get_current_user()
    transfer = TransferService.receive_transfer(transfer_id, user.organization_id, user=user)
    return jsonify({"transfer": transfer}), 200

@transfer_bp.route("/sync", methods=["POST"])
@jwt_required()
def sync_offline_outbox():
    user = get_current_user()
    data = request.get_json() or {}
    items = data.get("items", [])
    branch_id = data.get("branch_id") or user.branch_id
    if not branch_id:
        raise ValidationError("branch_id is required for sync.")
    res = SyncService.process_outbox(user.organization_id, branch_id, items)
    return jsonify(res), 200


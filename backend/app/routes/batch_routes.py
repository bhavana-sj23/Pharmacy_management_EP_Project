from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.inventory_service import BatchService
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

batch_bp = Blueprint("batches", __name__)

@batch_bp.route("/products/<product_id>/fefo", methods=["GET"])
@jwt_required()
def get_fefo_batches(product_id):
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    batches = BatchService.get_fefo_batches(product_id, user.organization_id, branch_id=branch_id)
    return jsonify({"batches": batches}), 200

@batch_bp.route("/expiry-summary", methods=["GET"])
@jwt_required()
def get_expiry_summary():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    summary = BatchService.get_expiry_summary(user.organization_id, branch_id=branch_id)
    return jsonify(summary), 200

@batch_bp.route("/<batch_id>/adjust", methods=["POST"])
@jwt_required()
@permission_required("inventory:edit")
def adjust_stock(batch_id):
    user = get_current_user()
    data = request.get_json() or {}
    delta = data.get("quantity_delta")
    if delta is None:
        raise ValidationError("quantity_delta is required.")
    try:
        delta = int(delta)
    except (ValueError, TypeError):
        raise ValidationError("quantity_delta must be an integer.")

    reason = data.get("reason", "Manual adjustment").strip()
    branch_id = data.get("branch_id") or user.branch_id
    batch = BatchService.adjust_stock(
        batch_id=batch_id,
        org_id=user.organization_id,
        branch_id=branch_id,
        quantity_delta=delta,
        reason=reason,
        user=user
    )
    return jsonify({"batch": batch}), 200

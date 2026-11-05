from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.purchase_service import PurchaseOrderService, GRNService
from app.utils.decorators import get_current_user, permission_required

purchase_bp = Blueprint("purchases", __name__)

# --- Purchase Orders ---

@purchase_bp.route("/orders", methods=["GET"])
@jwt_required()
def list_purchase_orders():
    user = get_current_user()
    branch_id = request.args.get("branch_id")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    result = PurchaseOrderService.list_pos(user.organization_id, branch_id=branch_id, page=page, per_page=per_page)
    return jsonify(result), 200

@purchase_bp.route("/orders/<po_id>", methods=["GET"])
@jwt_required()
def get_purchase_order(po_id):
    user = get_current_user()
    po = PurchaseOrderService.get_po(po_id, user.organization_id)
    return jsonify({"purchase_order": po}), 200

@purchase_bp.route("/orders", methods=["POST"])
@jwt_required()
@permission_required("purchases:create")
def create_purchase_order():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    po = PurchaseOrderService.create_po(user.organization_id, branch_id, data, user=user)
    return jsonify({"purchase_order": po}), 201

@purchase_bp.route("/orders/<po_id>/status", methods=["PUT"])
@jwt_required()
@permission_required("purchases:create")
def update_po_status(po_id):
    user = get_current_user()
    data = request.get_json() or {}
    status = data.get("status")
    po = PurchaseOrderService.update_po_status(po_id, user.organization_id, status, user=user)
    return jsonify({"purchase_order": po}), 200

# --- Goods Receipt Notes (GRN) ---

@purchase_bp.route("/grn", methods=["GET"])
@jwt_required()
def list_grns():
    user = get_current_user()
    branch_id = request.args.get("branch_id")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    result = GRNService.list_grns(user.organization_id, branch_id=branch_id, page=page, per_page=per_page)
    return jsonify(result), 200

@purchase_bp.route("/grn/<grn_id>", methods=["GET"])
@jwt_required()
def get_grn(grn_id):
    user = get_current_user()
    grn = GRNService.get_grn(grn_id, user.organization_id)
    return jsonify({"grn": grn}), 200

@purchase_bp.route("/grn", methods=["POST"])
@jwt_required()
@permission_required("purchases:create")
def create_grn():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    grn = GRNService.create_grn(user.organization_id, branch_id, data, user=user)
    return jsonify({"grn": grn}), 201

@purchase_bp.route("/grn/<grn_id>/confirm", methods=["POST"])
@jwt_required()
@permission_required("purchases:create")
def confirm_grn(grn_id):
    user = get_current_user()
    grn = GRNService.confirm_grn(grn_id, user.organization_id, user=user)
    return jsonify({"grn": grn}), 200

@purchase_bp.route("/grn/<grn_id>/post", methods=["POST"])
@jwt_required()
@permission_required("purchases:post")
def post_grn(grn_id):
    user = get_current_user()
    branch_id = user.branch_id
    grn = GRNService.post_grn(grn_id, user.organization_id, branch_id=branch_id, user=user)
    return jsonify({"grn": grn}), 200

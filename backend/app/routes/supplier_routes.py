from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.purchase_service import SupplierService
from app.utils.decorators import get_current_user, permission_required

supplier_bp = Blueprint("suppliers", __name__)

@supplier_bp.route("", methods=["GET"])
@jwt_required()
def list_suppliers():
    user = get_current_user()
    query = request.args.get("query", "").strip()
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    result = SupplierService.list_suppliers(user.organization_id, query=query, page=page, per_page=per_page)
    return jsonify(result), 200

@supplier_bp.route("/<supplier_id>", methods=["GET"])
@jwt_required()
def get_supplier(supplier_id):
    user = get_current_user()
    supplier = SupplierService.get_supplier(supplier_id, user.organization_id)
    return jsonify({"supplier": supplier}), 200

@supplier_bp.route("", methods=["POST"])
@jwt_required()
@permission_required("suppliers:manage")
def create_supplier():
    user = get_current_user()
    data = request.get_json() or {}
    supplier = SupplierService.create_supplier(user.organization_id, data, user=user)
    return jsonify({"supplier": supplier}), 201

@supplier_bp.route("/<supplier_id>", methods=["PUT"])
@jwt_required()
@permission_required("suppliers:manage")
def update_supplier(supplier_id):
    user = get_current_user()
    data = request.get_json() or {}
    supplier = SupplierService.update_supplier(supplier_id, user.organization_id, data, user=user)
    return jsonify({"supplier": supplier}), 200

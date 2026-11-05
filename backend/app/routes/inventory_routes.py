from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.inventory_service import ProductService, CategoryService
from app.utils.decorators import get_current_user, permission_required

inventory_bp = Blueprint("inventory", __name__)

@inventory_bp.route("/categories", methods=["GET"])
@jwt_required()
def list_categories():
    user = get_current_user()
    items = CategoryService.list_categories(user.organization_id)
    return jsonify({"categories": items}), 200

@inventory_bp.route("/categories", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def create_category():
    user = get_current_user()
    data = request.get_json() or {}
    item = CategoryService.create_category(user.organization_id, data, user=user)
    return jsonify({"category": item}), 201

@inventory_bp.route("/products", methods=["GET"])
@jwt_required()
def list_products():
    user = get_current_user()
    query = request.args.get("query", "").strip()
    is_medicine_str = request.args.get("is_medicine")
    category_id = request.args.get("category_id")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    branch_id = request.args.get("branch_id") or getattr(user, "branch_id", None)

    is_medicine = None
    if is_medicine_str is not None:
        is_medicine = is_medicine_str.lower() in ("true", "1")

    if query:
        products = ProductService.search(
            user.organization_id,
            query=query,
            is_medicine=is_medicine,
            limit=per_page,
            branch_id=branch_id,
        )
        return jsonify({
            "items": products,
            "total": len(products),
            "page": 1,
            "per_page": per_page,
            "pages": 1
        }), 200

    result = ProductService.list_products(
        org_id=user.organization_id,
        page=page,
        per_page=per_page,
        category_id=category_id,
        is_medicine=is_medicine,
        branch_id=branch_id,
    )
    return jsonify(result), 200

@inventory_bp.route("/products/<product_id>", methods=["GET"])
@jwt_required()
def get_product(product_id):
    user = get_current_user()
    branch_id = request.args.get("branch_id") or getattr(user, "branch_id", None)
    product = ProductService.get_product(product_id, user.organization_id, branch_id=branch_id)
    return jsonify({"product": product}), 200

@inventory_bp.route("/products/barcode/<barcode>", methods=["GET"])
@jwt_required()
def get_by_barcode(barcode):
    user = get_current_user()
    product = ProductService.get_by_barcode(barcode, user.organization_id)
    if not product:
        return jsonify({"error": {"code": "NOT_FOUND", "message": "Product not found for barcode."}}), 404
    return jsonify({"product": product}), 200

@inventory_bp.route("/products/low-stock", methods=["GET"])
@jwt_required()
def get_low_stock():
    user = get_current_user()
    items = ProductService.get_low_stock(user.organization_id)
    return jsonify({"items": items, "count": len(items)}), 200

@inventory_bp.route("/products", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def create_product():
    user = get_current_user()
    data = request.get_json() or {}
    product = ProductService.create_product(user.organization_id, data, user=user)
    return jsonify({"product": product}), 201

@inventory_bp.route("/products/<product_id>", methods=["PUT"])
@jwt_required()
@permission_required("inventory:edit")
def update_product(product_id):
    user = get_current_user()
    data = request.get_json() or {}
    product = ProductService.update_product(product_id, user.organization_id, data, user=user)
    return jsonify({"product": product}), 200

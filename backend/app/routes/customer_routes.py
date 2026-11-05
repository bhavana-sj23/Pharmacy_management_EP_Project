from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.customer_service import CustomerService, DoctorService
from app.utils.decorators import get_current_user, permission_required

customer_bp = Blueprint("customers", __name__)

# Customer Endpoints
@customer_bp.route("", methods=["GET"])
@jwt_required()
@permission_required("customers:read")
def list_customers():
    user = get_current_user()
    query = request.args.get("query", "").strip()
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    res = CustomerService.list_customers(user.organization_id, query=query, page=page, per_page=per_page)
    return jsonify(res), 200

@customer_bp.route("", methods=["POST"])
@jwt_required()
@permission_required("customers:write")
def create_customer():
    user = get_current_user()
    data = request.get_json() or {}
    cust = CustomerService.create_customer(user.organization_id, data, user=user)
    return jsonify({"customer": cust}), 201

@customer_bp.route("/<customer_id>", methods=["GET"])
@jwt_required()
@permission_required("customers:read")
def get_customer(customer_id):
    user = get_current_user()
    cust = CustomerService.get_customer(customer_id, user.organization_id)
    return jsonify({"customer": cust}), 200

@customer_bp.route("/<customer_id>/repay", methods=["POST"])
@jwt_required()
@permission_required("ledger:write")
def record_repayment(customer_id):
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    res = CustomerService.record_repayment(customer_id, user.organization_id, branch_id, data, user=user)
    return jsonify(res), 200

# Doctor Registry Endpoints
@customer_bp.route("/doctors", methods=["GET"])
@jwt_required()
def list_doctors():
    user = get_current_user()
    query = request.args.get("query", "").strip()
    doctors = DoctorService.list_doctors(user.organization_id, query=query)
    return jsonify({"doctors": doctors}), 200

@customer_bp.route("/doctors", methods=["POST"])
@jwt_required()
@permission_required("customers:write")
def create_doctor():
    user = get_current_user()
    data = request.get_json() or {}
    doc = DoctorService.create_doctor(user.organization_id, data, user=user)
    return jsonify({"doctor": doc}), 201


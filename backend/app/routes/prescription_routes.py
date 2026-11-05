from datetime import date
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.prescription_service import PrescriptionService, ControlledDrugService
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

prescription_bp = Blueprint("prescriptions", __name__)

@prescription_bp.route("", methods=["GET"])
@jwt_required()
@permission_required("rx:read")
def list_prescriptions():
    user = get_current_user()
    customer_id = request.args.get("customer_id")
    rx_list = PrescriptionService.list_prescriptions(user.organization_id, customer_id=customer_id)
    return jsonify({"prescriptions": rx_list}), 200

@prescription_bp.route("", methods=["POST"])
@jwt_required()
@permission_required("rx:create")
def create_prescription():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    rx = PrescriptionService.create_prescription(user.organization_id, branch_id, data, user=user)
    return jsonify({"prescription": rx}), 201

@prescription_bp.route("/<prescription_id>", methods=["GET"])
@jwt_required()
@permission_required("rx:read")
def get_prescription(prescription_id):
    user = get_current_user()
    rx = PrescriptionService.get_prescription(prescription_id, user.organization_id)
    return jsonify({"prescription": rx}), 200

@prescription_bp.route("/check-safety", methods=["POST"])
@jwt_required()
def check_safety():
    user = get_current_user()
    data = request.get_json() or {}
    customer_id = data.get("customer_id")
    product_ids = data.get("product_ids", [])
    if not customer_id:
        raise ValidationError("customer_id is required.")
    warnings = PrescriptionService.check_safety_and_allergies(user.organization_id, customer_id, product_ids)
    return jsonify({"warnings": warnings}), 200

@prescription_bp.route("/controlled-register", methods=["GET"])
@jwt_required()
@permission_required("controlled_drugs:read")
def list_controlled_register():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    schedule_type = request.args.get("schedule_type")
    from_date_str = request.args.get("from_date")
    to_date_str = request.args.get("to_date")

    from_date = date.fromisoformat(from_date_str) if from_date_str else None
    to_date = date.fromisoformat(to_date_str) if to_date_str else None

    entries = ControlledDrugService.list_register(
        org_id=user.organization_id,
        branch_id=branch_id,
        schedule_type=schedule_type,
        from_date=from_date,
        to_date=to_date,
    )
    return jsonify({"entries": entries}), 200

@prescription_bp.route("/controlled-register", methods=["POST"])
@jwt_required()
@permission_required("controlled_drugs:write")
def record_controlled_entry():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    entry = ControlledDrugService.record_entry(user.organization_id, branch_id, data, user=user)
    return jsonify({"entry": entry}), 201


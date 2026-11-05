from decimal import Decimal
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.pos_service import POSService, CashRegisterService
from app.repositories.sales_repository import SalesInvoiceRepository
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

pos_bp = Blueprint("pos", __name__)

@pos_bp.route("/checkout", methods=["POST"])
@jwt_required()
@permission_required("pos:bill:create")
def checkout():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    invoice = POSService.checkout(user.organization_id, branch_id, data, user=user)
    return jsonify({"invoice": invoice}), 201

@pos_bp.route("/invoices", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def list_invoices():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    query = request.args.get("query", "").strip()
    payment_mode = request.args.get("payment_mode")
    status = request.args.get("status")

    repo = SalesInvoiceRepository(organization_id=user.organization_id, branch_id=branch_id)
    items, total = repo.list_invoices(
        page=page,
        per_page=per_page,
        query=query,
        payment_mode=payment_mode,
        status=status,
    )
    return jsonify({
        "items": [inv.to_dict(include_items=False) for inv in items],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": (total + per_page - 1) // per_page if per_page else 1,
    }), 200

@pos_bp.route("/invoices/<invoice_id>", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def get_invoice(invoice_id):
    user = get_current_user()
    repo = SalesInvoiceRepository(organization_id=user.organization_id)
    inv = repo.get_by_id_or_404(invoice_id)
    return jsonify({"invoice": inv.to_dict(include_items=True)}), 200

@pos_bp.route("/invoices/<invoice_id>/return", methods=["POST"])
@jwt_required()
@permission_required("pos:return")
def process_return(invoice_id):
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = user.branch_id
    credit_note = POSService.process_return(invoice_id, user.organization_id, branch_id, data, user=user)
    return jsonify({"credit_note": credit_note}), 201

# --- Hold / Resume Bills ---

@pos_bp.route("/hold", methods=["POST"])
@jwt_required()
@permission_required("pos:bill:void")
def hold_bill():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = user.branch_id
    held = POSService.hold_bill(user.organization_id, branch_id, data, user=user)
    return jsonify({"held_invoice": held}), 201

@pos_bp.route("/held", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def list_held_bills():
    user = get_current_user()
    branch_id = user.branch_id
    held_bills = POSService.list_held_bills(user.organization_id, branch_id)
    return jsonify({"held_invoices": held_bills}), 200

@pos_bp.route("/held/<invoice_id>", methods=["DELETE"])
@jwt_required()
@permission_required("pos:bill:void")
def delete_held_bill(invoice_id):
    user = get_current_user()
    POSService.delete_held_bill(invoice_id, user.organization_id)
    return jsonify({"message": "Held bill discarded."}), 200

# --- Cash Register Session (Shift Reconciliation) ---

@pos_bp.route("/cash-register/current", methods=["GET"])
@jwt_required()
def get_current_cash_register():
    user = get_current_user()
    session = CashRegisterService.get_active_session(user.organization_id, user.branch_id, user)
    return jsonify({"session": session}), 200

@pos_bp.route("/cash-register/open", methods=["POST"])
@jwt_required()
def open_cash_register():
    user = get_current_user()
    data = request.get_json() or {}
    opening_val = data.get("opening_balance", "0.00")
    try:
        opening_balance = Decimal(str(opening_val))
    except Exception:
        raise ValidationError("Invalid opening_balance amount.")

    session = CashRegisterService.open_session(
        org_id=user.organization_id,
        branch_id=user.branch_id,
        user=user,
        opening_balance=opening_balance,
        notes=data.get("notes"),
    )
    return jsonify({"session": session}), 201

@pos_bp.route("/cash-register/close", methods=["POST"])
@jwt_required()
def close_cash_register():
    user = get_current_user()
    data = request.get_json() or {}
    session_id = data.get("session_id")
    if not session_id:
        active = CashRegisterService.get_active_session(user.organization_id, user.branch_id, user)
        if not active:
            raise ValidationError("No active session found to close.")
        session_id = active["id"]

    closing_val = data.get("closing_balance")
    if closing_val is None:
        raise ValidationError("closing_balance is required (physical cash count).")
    try:
        closing_balance = Decimal(str(closing_val))
    except Exception:
        raise ValidationError("Invalid closing_balance amount.")

    closed = CashRegisterService.close_session(
        session_id=session_id,
        org_id=user.organization_id,
        user=user,
        closing_balance=closing_balance,
        notes=data.get("notes"),
    )
    return jsonify({"session": closed}), 200

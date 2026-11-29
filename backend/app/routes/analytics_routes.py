"""
Analytics Routes — AI-powered demand forecasting and expiry risk endpoints.
All routes require JWT auth.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required

from app.services.ai_analytics_service import (
    get_demand_forecast,
    get_expiry_risk_predictions,
    auto_generate_po,
)
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

analytics_bp = Blueprint("analytics", __name__)


# ---------------------------------------------------------------------------
# GET /api/v1/analytics/demand-forecast
# ---------------------------------------------------------------------------
@analytics_bp.route("/demand-forecast", methods=["GET"])
@jwt_required()
def demand_forecast():
    """
    Returns AI-driven stockout alert list for the org/branch.
    Query params:
      branch_id   (optional)  – filter to a specific branch
      runout_days (default 5) – flag items with days_left <= this value
    """
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    try:
        runout_days = int(request.args.get("runout_days", 5))
    except ValueError:
        runout_days = 5

    alerts = get_demand_forecast(user.organization_id, branch_id, runout_days)
    return jsonify({"alerts": alerts, "count": len(alerts)}), 200


# ---------------------------------------------------------------------------
# GET /api/v1/analytics/expiry-risk
# ---------------------------------------------------------------------------
@analytics_bp.route("/expiry-risk", methods=["GET"])
@jwt_required()
def expiry_risk():
    """
    Returns batches at risk of expiring with unsold stock.
    Query params:
      branch_id    (optional)   – filter to a specific branch
      warning_days (default 90) – look-ahead window in days
    """
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    try:
        warning_days = int(request.args.get("warning_days", 90))
    except ValueError:
        warning_days = 90

    risks = get_expiry_risk_predictions(user.organization_id, branch_id, warning_days)
    return jsonify({"risks": risks, "count": len(risks)}), 200


# ---------------------------------------------------------------------------
# POST /api/v1/analytics/auto-generate-po
# ---------------------------------------------------------------------------
@analytics_bp.route("/auto-generate-po", methods=["POST"])
@jwt_required()
@permission_required("purchases:create")
def auto_generate_po_route():
    """
    Auto-generates a draft Purchase Order from an AI demand alert.
    Body: { product_id, supplier_id, qty, branch_id? }
    """
    user = get_current_user()
    data = request.get_json() or {}

    product_id = data.get("product_id")
    supplier_id = data.get("supplier_id")
    branch_id = data.get("branch_id") or user.branch_id
    try:
        qty = int(data.get("qty", 0))
    except (TypeError, ValueError):
        qty = 0

    if not product_id:
        return jsonify({"error": "product_id is required"}), 400
    if not supplier_id:
        return jsonify({"error": "supplier_id is required"}), 400
    if qty <= 0:
        return jsonify({"error": "qty must be greater than 0"}), 400

    po = auto_generate_po(user.organization_id, branch_id, product_id, supplier_id, qty, user)
    return jsonify({"purchase_order": po, "message": "Draft PO created successfully"}), 201

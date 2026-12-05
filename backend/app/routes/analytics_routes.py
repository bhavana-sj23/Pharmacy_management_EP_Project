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
    get_seasonal_surge_plan,
    get_rebalancing_recommendations,
    auto_create_transfer,
    ask_pharmacy_assistant,
    scan_document_with_gemini,
    get_supplier_recommendations,
)
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError
from app.extensions import limiter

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


# ---------------------------------------------------------------------------
# GET /api/v1/analytics/seasonal-surge
# ---------------------------------------------------------------------------
@analytics_bp.route("/seasonal-surge", methods=["GET"])
@jwt_required()
def seasonal_surge():
    """
    Simulates upcoming monsoon or winter demand using the LightGBM regressor.
    Query params:
      branch_id (optional)
      season    ('monsoon' | 'winter', default 'monsoon')
      limit     (default 10)
    """
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    season = request.args.get("season", "monsoon")
    try:
        limit = int(request.args.get("limit", 10))
    except ValueError:
        limit = 10

    items = get_seasonal_surge_plan(user.organization_id, branch_id, season=season, limit=limit)
    return jsonify({"items": items, "count": len(items), "season": season}), 200


# ---------------------------------------------------------------------------
# GET /api/v1/analytics/rebalance-recommendations
# ---------------------------------------------------------------------------
@analytics_bp.route("/rebalance-recommendations", methods=["GET"])
@jwt_required()
@permission_required("inventory:read")
def rebalance_recommendations():
    """
    Matches near-expiry surplus batches in one branch with low-stock / higher
    demand in another branch.
    """
    user = get_current_user()
    try:
        warning_days = int(request.args.get("warning_days", 90))
    except ValueError:
        warning_days = 90

    recs = get_rebalancing_recommendations(user.organization_id, warning_days=warning_days)
    return jsonify({"recommendations": recs, "count": len(recs)}), 200


# ---------------------------------------------------------------------------
# POST /api/v1/analytics/auto-transfer
# ---------------------------------------------------------------------------
@analytics_bp.route("/auto-transfer", methods=["POST"])
@jwt_required()
@permission_required("inventory:create")
def auto_transfer_route():
    """
    Creates a draft StockTransfer from an AI rebalancing recommendation.
    Body: { source_branch_id, destination_branch_id, batch_id, quantity }
    """
    user = get_current_user()
    data = request.get_json() or {}

    src = data.get("source_branch_id")
    dest = data.get("destination_branch_id")
    batch_id = data.get("batch_id")
    try:
        qty = int(data.get("quantity", 0))
    except (TypeError, ValueError):
        qty = 0

    if not src or not dest or not batch_id:
        return jsonify({"error": "source_branch_id, destination_branch_id, and batch_id are required"}), 400
    if qty <= 0:
        return jsonify({"error": "quantity must be greater than 0"}), 400

    transfer = auto_create_transfer(user.organization_id, src, dest, batch_id, qty, user=user)
    return jsonify({"transfer": transfer, "message": "Draft transfer created successfully"}), 201


# ---------------------------------------------------------------------------
# POST /api/v1/analytics/chat
# ---------------------------------------------------------------------------
@analytics_bp.route("/chat", methods=["POST"])
@jwt_required()
@limiter.limit("20 per minute")
def pharmacy_assistant_chat():
    """
    Staff & Store Co-Pilot chatbot endpoint.
    Body: { message: string, branch_id?: string }
    """
    user = get_current_user()
    data = request.get_json() or {}
    message = (data.get("message") or "").strip()
    branch_id = data.get("branch_id") or user.branch_id
    history = data.get("history") if isinstance(data.get("history"), list) else None

    if not message:
        return jsonify({"error": "message is required"}), 400

    result = ask_pharmacy_assistant(user.organization_id, branch_id, message, history=history)
    return jsonify(result), 200


# ---------------------------------------------------------------------------
# POST /api/v1/analytics/scan-document
# ---------------------------------------------------------------------------
@analytics_bp.route("/scan-document", methods=["POST"])
@jwt_required()
@limiter.limit("10 per minute")
def scan_document_route():
    """
    Scans a prescription or supplier bill image using Gemini Vision and returns
    structured fields to auto-fill frontend forms.
    Body: { document_type: 'prescription' | 'bill', image_base64: string, mime_type?: string }
    """
    user = get_current_user()
    data = request.get_json() or {}
    doc_type = data.get("document_type", "")
    image_b64 = data.get("image_base64", "")
    mime_type = data.get("mime_type", "image/jpeg")

    result = scan_document_with_gemini(
        user.organization_id,
        document_type=doc_type,
        image_base64=image_b64,
        mime_type=mime_type,
    )
    return jsonify(result), 200


# ---------------------------------------------------------------------------
# GET /api/v1/analytics/supplier-recommendations
# ---------------------------------------------------------------------------
@analytics_bp.route("/supplier-recommendations", methods=["GET"])
@jwt_required()
def supplier_recommendations_route():
    """
    AI Supplier Price & Lead-Time Recommender.
    Analyzes historical GRNs to recommend the lowest net-cost and fastest-delivery
    supplier overall or for a specific product_id.
    """
    user = get_current_user()
    product_id = request.args.get("product_id") or None
    result = get_supplier_recommendations(user.organization_id, product_id=product_id)
    return jsonify(result), 200

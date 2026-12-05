from datetime import date
from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import jwt_required
from app.services.reports_service import ReportsService
from app.services.rbac_service import RBACService
from app.utils.decorators import get_current_user, permission_required

reports_bp = Blueprint("reports", __name__)

@reports_bp.route("/sales", methods=["GET"])
@jwt_required()
@permission_required("reports:read")
def sales_analytics():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    from_date_str = request.args.get("from_date")
    to_date_str = request.args.get("to_date")
    from_date = date.fromisoformat(from_date_str) if from_date_str else None
    to_date = date.fromisoformat(to_date_str) if to_date_str else None

    data = ReportsService.get_sales_analytics(
        org_id=user.organization_id,
        branch_id=branch_id,
        from_date=from_date,
        to_date=to_date,
    )
    return jsonify(data), 200

@reports_bp.route("/gst-summary", methods=["GET"])
@jwt_required()
@permission_required("reports:read")
def gst_summary():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    from_date_str = request.args.get("from_date")
    to_date_str = request.args.get("to_date")
    from_date = date.fromisoformat(from_date_str) if from_date_str else None
    to_date = date.fromisoformat(to_date_str) if to_date_str else None

    items = ReportsService.get_hsn_gst_summary(
        org_id=user.organization_id,
        branch_id=branch_id,
        from_date=from_date,
        to_date=to_date,
    )
    return jsonify({"items": items}), 200

@reports_bp.route("/top-movers", methods=["GET"])
@jwt_required()
@permission_required("reports:read")
def top_movers():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    limit = int(request.args.get("limit", 10))
    items = ReportsService.get_top_movers(
        org_id=user.organization_id,
        branch_id=branch_id,
        limit=limit,
    )
    return jsonify({"items": items}), 200


@reports_bp.route("/dead-stock", methods=["GET"])
@jwt_required()
@permission_required("reports:read")
def dead_and_slow_stock():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    try:
        lookback_days = int(request.args.get("lookback_days", 60))
    except ValueError:
        lookback_days = 60
    try:
        slow_threshold = int(request.args.get("slow_threshold", 5))
    except ValueError:
        slow_threshold = 5

    data = ReportsService.get_dead_and_slow_stock(
        org_id=user.organization_id,
        branch_id=branch_id,
        lookback_days=lookback_days,
        slow_threshold_units=slow_threshold,
    )
    return jsonify(data), 200

@reports_bp.route("/export/sales-csv", methods=["GET"])
@jwt_required()
@permission_required("reports:export")
def export_sales_csv():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    from_date_str = request.args.get("from_date")
    to_date_str = request.args.get("to_date")
    from_date = date.fromisoformat(from_date_str) if from_date_str else None
    to_date = date.fromisoformat(to_date_str) if to_date_str else None

    csv_data = ReportsService.export_sales_csv(
        org_id=user.organization_id,
        branch_id=branch_id,
        from_date=from_date,
        to_date=to_date,
    )
    filename = f"sales_register_{date.today().isoformat()}.csv"
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment;filename={filename}"}
    )

@reports_bp.route("/export/backup", methods=["GET"])
@jwt_required()
def export_backup():
    user = get_current_user()
    RBACService.enforce_role(user, ["owner"])
    data = ReportsService.export_all_data(user.organization_id)
    return jsonify(data), 200


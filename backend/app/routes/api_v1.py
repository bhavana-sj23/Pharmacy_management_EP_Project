from flask import Blueprint
from app.routes.auth_routes import auth_bp
from app.routes.organization_routes import org_bp
from app.routes.user_routes import user_bp
from app.routes.audit_routes import audit_bp
from app.routes.inventory_routes import inventory_bp
from app.routes.batch_routes import batch_bp
from app.routes.supplier_routes import supplier_bp
from app.routes.purchase_routes import purchase_bp
from app.routes.pos_routes import pos_bp
from app.routes.customer_routes import customer_bp
from app.routes.prescription_routes import prescription_bp
from app.routes.reports_routes import reports_bp
from app.routes.transfer_routes import transfer_bp
from app.routes.analytics_routes import analytics_bp

api_v1_bp = Blueprint("api_v1", __name__, url_prefix="/api/v1")

api_v1_bp.register_blueprint(auth_bp, url_prefix="/auth")
api_v1_bp.register_blueprint(org_bp, url_prefix="/organization")
api_v1_bp.register_blueprint(user_bp, url_prefix="/users")
api_v1_bp.register_blueprint(audit_bp, url_prefix="/audit-logs")
api_v1_bp.register_blueprint(inventory_bp, url_prefix="/inventory")
api_v1_bp.register_blueprint(batch_bp, url_prefix="/batches")
api_v1_bp.register_blueprint(supplier_bp, url_prefix="/suppliers")
api_v1_bp.register_blueprint(purchase_bp, url_prefix="/purchases")
api_v1_bp.register_blueprint(pos_bp, url_prefix="/pos")
api_v1_bp.register_blueprint(customer_bp, url_prefix="/customers")
api_v1_bp.register_blueprint(prescription_bp, url_prefix="/prescriptions")
api_v1_bp.register_blueprint(reports_bp, url_prefix="/reports")
api_v1_bp.register_blueprint(transfer_bp, url_prefix="/transfers")
api_v1_bp.register_blueprint(analytics_bp, url_prefix="/analytics")

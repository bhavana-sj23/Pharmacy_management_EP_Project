import os
from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from apscheduler.schedulers.background import BackgroundScheduler
from app.config import config_by_name
from app.models.base import db
# Ensure all models are imported so SQLAlchemy registers tables and relationships
from app.models import (
    Organization, Branch, Setting, User, Role, Permission, AuditLog,
    Category, Product, ProductBarcode, Batch, StockMovement,
    Supplier, PurchaseOrder, PurchaseOrderItem, GRN, GRNItem,
    SalesInvoice, SalesInvoiceItem, Payment, CashRegisterSession,
    Customer, Doctor, Prescription, PrescriptionItem, ControlledDrugRegister, CustomerLedger,
    StockTransfer, StockTransferItem, SyncOutbox,
)
from app.utils.errors import register_error_handlers
from app.extensions import limiter
from app.routes.health_routes import health_bp
from app.routes.api_v1 import api_v1_bp

migrate = Migrate()
jwt = JWTManager()
scheduler = BackgroundScheduler()

def create_app(config_name=None):
    if not config_name:
        config_name = os.getenv("FLASK_ENV", "development")

    app = Flask(__name__)
    config_obj = config_by_name.get(config_name, config_by_name["development"])
    app.config.from_object(config_obj)

    # Initialize Sentry error monitoring if DSN is configured
    sentry_dsn = app.config.get("SENTRY_DSN")
    if sentry_dsn and not app.config.get("TESTING", False):
        try:
            import sentry_sdk
            from sentry_sdk.integrations.flask import FlaskIntegration

            sentry_sdk.init(
                dsn=sentry_dsn,
                integrations=[FlaskIntegration()],
                environment=app.config.get("SENTRY_ENVIRONMENT", "development"),
                traces_sample_rate=app.config.get("SENTRY_TRACES_SAMPLE_RATE", 0.1),
                send_default_pii=False,
            )
        except ImportError:
            pass

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)
    CORS(
        app,
        resources={r"/*": {"origins": app.config.get("CORS_ORIGINS", "*")}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "X-Requested-With", "Accept"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    # Register error handlers
    register_error_handlers(app)

    # Register blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(api_v1_bp)

    # Setup APScheduler if not in testing mode
    if not app.config.get("TESTING", False):
        try:
            if not scheduler.running:
                scheduler.start()
        except Exception:
            pass

    return app

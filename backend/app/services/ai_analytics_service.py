"""
AI Analytics Service
Loads the two trained LightGBM models and provides:
  1. get_demand_forecast()   – predicts daily sales velocity per product,
                               flags items nearing stockout, recommends order qty.
  2. get_expiry_risk_predictions() – projects unsold units before batch expiry,
                                     estimates financial loss.
  3. auto_generate_po()       – creates a draft PurchaseOrder via PurchaseOrderService.
"""
import os
import logging
from datetime import date, timedelta, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
from sqlalchemy import func

from app.models.base import db
from app.models.batch import Batch, StockMovement
from app.models.inventory import Product
from app.models.purchase import PurchaseOrder, PurchaseOrderItem, Supplier
from app.models.sales import SalesInvoice, SalesInvoiceItem
from app.services.purchase_service import PurchaseOrderService
from app.utils.errors import NotFoundError, ValidationError

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Model Loading (singleton at module level)
# ---------------------------------------------------------------------------
_MODEL_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "model_ml")

_demand_model = None
_risk_model = None


def _load_models():
    global _demand_model, _risk_model
    if _demand_model is None:
        demand_path = os.path.join(_MODEL_DIR, "indian_pharmacy_demand_model.pkl")
        try:
            _demand_model = joblib.load(demand_path)
            logger.info("Demand model loaded from %s", demand_path)
        except Exception as exc:
            logger.error("Failed to load demand model: %s", exc)

    if _risk_model is None:
        risk_path = os.path.join(_MODEL_DIR, "indian_pharmacy_risk_classifier.pkl")
        try:
            _risk_model = joblib.load(risk_path)
            logger.info("Risk classifier loaded from %s", risk_path)
        except Exception as exc:
            logger.error("Failed to load risk classifier: %s", exc)


_load_models()

# Risk class label map (must match training labels)
RISK_LABELS = {0: "Healthy", 1: "Warning", 2: "Critical"}

# ---------------------------------------------------------------------------
# Feature helpers
# ---------------------------------------------------------------------------

def _product_code(product_id: str) -> int:
    """Map a UUID string to a stable integer code for the ML model."""
    return abs(hash(product_id)) % 100_000


def _sales_velocity(org_id: str, branch_id: Optional[str], product_id: str, days: int = 30) -> float:
    """Return average daily units sold over the last `days` days."""
    since = date.today() - timedelta(days=days)
    q = (
        db.session.query(func.sum(SalesInvoiceItem.quantity))
        .join(SalesInvoice, SalesInvoice.id == SalesInvoiceItem.invoice_id)
        .filter(
            SalesInvoice.organization_id == org_id,
            SalesInvoiceItem.product_id == product_id,
            SalesInvoice.invoice_date >= since,
            SalesInvoice.status != "cancelled",
        )
    )
    if branch_id:
        q = q.filter(SalesInvoice.branch_id == branch_id)
    total = q.scalar() or 0
    return float(total) / days


def _build_regressor_features(product_id: str, price: float, velocity_7: float, velocity_14: float,
                                rolling_7: float, rolling_30: float) -> np.ndarray:
    today = date.today()
    day_of_week = today.weekday()
    month = today.month
    is_weekend = int(day_of_week >= 5)
    is_monsoon = int(month in (6, 7, 8, 9))
    is_winter = int(month in (11, 12, 1, 2))

    return np.array([[
        _product_code(product_id),
        price,
        day_of_week,
        month,
        is_weekend,
        is_monsoon,
        is_winter,
        velocity_7,
        velocity_14,
        rolling_7,
        rolling_30,
    ]])


def _build_classifier_features(product_id: str, price: float, velocity_7: float, velocity_14: float,
                                 rolling_7: float, rolling_30: float,
                                 current_stock: float, days_to_expiry: float) -> np.ndarray:
    today = date.today()
    day_of_week = today.weekday()
    month = today.month
    is_weekend = int(day_of_week >= 5)
    is_monsoon = int(month in (6, 7, 8, 9))
    is_winter = int(month in (11, 12, 1, 2))

    return np.array([[
        _product_code(product_id),
        price,
        day_of_week,
        month,
        is_weekend,
        is_monsoon,
        is_winter,
        velocity_7,
        velocity_14,
        rolling_7,
        rolling_30,
        current_stock,
        days_to_expiry,
    ]])


# ---------------------------------------------------------------------------
# 1. Demand Forecast & Stockout Alerts
# ---------------------------------------------------------------------------

def get_demand_forecast(org_id: str, branch_id: Optional[str] = None, runout_days: int = 5) -> List[Dict[str, Any]]:
    """
    For every active product that has stock, predict daily velocity using the
    LightGBM regressor, calculate days-until-stockout, and return items where
    days_left <= runout_days.

    Returns list sorted by urgency (Critical first).
    """
    _load_models()

    # Fetch all active batches (with stock) for the org/branch
    batch_q = (
        db.session.query(Batch)
        .join(Product, Product.id == Batch.product_id)
        .filter(
            Batch.organization_id == org_id,
            Batch.quantity > 0,
            Batch.expiry_date > date.today(),
        )
    )
    if branch_id:
        batch_q = batch_q.filter(Batch.branch_id == branch_id)

    batches = batch_q.all()

    # Aggregate stock per product
    stock_by_product: Dict[str, Dict] = {}
    for b in batches:
        pid = str(b.product_id)
        if pid not in stock_by_product:
            stock_by_product[pid] = {
                "product_id": pid,
                "product_name": b.product.name if b.product else pid,
                "current_stock": 0,
                "mrp": float(b.mrp or b.product.mrp or 0) if b.product else 0,
                "supplier_id": str(b.supplier_id) if b.supplier_id else None,
                "supplier_name": b.supplier.name if b.supplier_id and b.supplier else "N/A",
                "earliest_expiry": b.expiry_date,
            }
        stock_by_product[pid]["current_stock"] += b.quantity
        # track nearest expiry for the product
        if b.expiry_date < stock_by_product[pid]["earliest_expiry"]:
            stock_by_product[pid]["earliest_expiry"] = b.expiry_date

    alerts = []
    for pid, info in stock_by_product.items():
        try:
            v7 = _sales_velocity(org_id, branch_id, pid, days=7)
            v14 = _sales_velocity(org_id, branch_id, pid, days=14)
            v30 = _sales_velocity(org_id, branch_id, pid, days=30)
            velocity = v30  # 30-day average as base

            if velocity <= 0:
                # No recent sales — check expiry proximity instead
                days_to_exp = (info["earliest_expiry"] - date.today()).days
                if days_to_exp > runout_days * 10:
                    continue  # slow mover, not a stockout risk right now
                velocity = 0.1  # minimal sentinel so we don't divide by zero

            current_stock = info["current_stock"]
            days_left = current_stock / velocity if velocity > 0 else 999

            if days_left > runout_days:
                continue  # not an alert

            # Predict with regressor
            predicted_velocity = velocity
            if _demand_model is not None:
                try:
                    feats = _build_regressor_features(
                        pid, info["mrp"], v7, v14, v7, v30
                    )
                    predicted_velocity = float(_demand_model.predict(feats)[0])
                    if predicted_velocity <= 0:
                        predicted_velocity = velocity
                except Exception as ex:
                    logger.warning("Regressor predict failed for %s: %s", pid, ex)

            # Risk classification
            risk_label = "Warning"
            if _risk_model is not None:
                try:
                    days_to_exp = (info["earliest_expiry"] - date.today()).days
                    clf_feats = _build_classifier_features(
                        pid, info["mrp"], v7, v14, v7, v30,
                        current_stock, days_to_exp
                    )
                    risk_class = int(_risk_model.predict(clf_feats)[0])
                    risk_label = RISK_LABELS.get(risk_class, "Warning")
                except Exception as ex:
                    logger.warning("Classifier predict failed for %s: %s", pid, ex)

            # Recommend 30-day buffer order
            recommended_qty = max(1, int(predicted_velocity * 30 - current_stock))

            urgency = "CRITICAL" if days_left <= 2 or risk_label == "Critical" else "WARNING"

            alerts.append({
                "product_id": pid,
                "product_name": info["product_name"],
                "current_stock": current_stock,
                "daily_velocity": round(predicted_velocity, 2),
                "days_left": round(days_left, 1),
                "recommended_order_qty": recommended_qty,
                "supplier_id": info["supplier_id"],
                "supplier_name": info["supplier_name"],
                "urgency": urgency,
                "risk_label": risk_label,
            })
        except Exception as exc:
            logger.error("Error processing product %s: %s", pid, exc)
            continue

    # Sort: Critical first, then by days_left ascending
    alerts.sort(key=lambda x: (0 if x["urgency"] == "CRITICAL" else 1, x["days_left"]))
    return alerts


# ---------------------------------------------------------------------------
# 2. Expiry Risk Predictions
# ---------------------------------------------------------------------------

def get_expiry_risk_predictions(org_id: str, branch_id: Optional[str] = None,
                                 warning_days: int = 90) -> List[Dict[str, Any]]:
    """
    For every batch expiring within `warning_days` with stock > 0,
    project how many units will remain unsold and estimate ₹ loss.
    """
    _load_models()

    cutoff = date.today() + timedelta(days=warning_days)
    batch_q = (
        db.session.query(Batch)
        .join(Product, Product.id == Batch.product_id)
        .filter(
            Batch.organization_id == org_id,
            Batch.quantity > 0,
            Batch.expiry_date > date.today(),
            Batch.expiry_date <= cutoff,
        )
    )
    if branch_id:
        batch_q = batch_q.filter(Batch.branch_id == branch_id)

    batches = batch_q.order_by(Batch.expiry_date.asc()).all()

    risks = []
    for b in batches:
        try:
            pid = str(b.product_id)
            days_to_expiry = (b.expiry_date - date.today()).days
            current_stock = b.quantity

            v7 = _sales_velocity(org_id, branch_id, pid, days=7)
            v14 = _sales_velocity(org_id, branch_id, pid, days=14)
            v30 = _sales_velocity(org_id, branch_id, pid, days=30)
            base_velocity = v30 if v30 > 0 else 0.01

            # Regressor prediction
            predicted_velocity = base_velocity
            if _demand_model is not None:
                try:
                    mrp = float(b.mrp or b.product.mrp or 0)
                    feats = _build_regressor_features(pid, mrp, v7, v14, v7, v30)
                    predicted_velocity = float(_demand_model.predict(feats)[0])
                    if predicted_velocity <= 0:
                        predicted_velocity = base_velocity
                except Exception as ex:
                    logger.warning("Regressor failed for batch %s: %s", b.id, ex)

            # Risk classification
            risk_label = "Warning"
            if _risk_model is not None:
                try:
                    mrp = float(b.mrp or b.product.mrp or 0)
                    clf_feats = _build_classifier_features(
                        pid, mrp, v7, v14, v7, v30, current_stock, days_to_expiry
                    )
                    risk_class = int(_risk_model.predict(clf_feats)[0])
                    risk_label = RISK_LABELS.get(risk_class, "Warning")
                except Exception as ex:
                    logger.warning("Classifier failed for batch %s: %s", b.id, ex)

            will_sell = predicted_velocity * days_to_expiry
            projected_unsold = max(0, current_stock - will_sell)
            purchase_rate = float(b.purchase_rate or b.mrp or 0)
            estimated_loss = round(projected_unsold * purchase_rate, 2)

            # Recommended action
            if projected_unsold <= 0:
                action = "No action needed — expected to clear before expiry"
            elif days_to_expiry <= 30:
                action = "URGENT: Initiate inter-branch transfer or return to vendor"
            else:
                action = "Consider early discount / promotional sale"

            risks.append({
                "batch_id": str(b.id),
                "batch_number": b.batch_number or "N/A",
                "product_id": pid,
                "product_name": b.product.name if b.product else pid,
                "current_batch_stock": current_stock,
                "days_to_expiry": days_to_expiry,
                "expiry_date": b.expiry_date.isoformat(),
                "daily_velocity": round(predicted_velocity, 2),
                "projected_unsold_units": round(projected_unsold, 0),
                "estimated_loss_amount": estimated_loss,
                "recommended_action": action,
                "risk_label": risk_label,
            })
        except Exception as exc:
            logger.error("Error processing batch %s: %s", b.id, exc)
            continue

    # Sort by estimated loss descending
    risks.sort(key=lambda x: x["estimated_loss_amount"], reverse=True)
    return risks


# ---------------------------------------------------------------------------
# 3. Auto-Generate Purchase Order
# ---------------------------------------------------------------------------

def auto_generate_po(org_id: str, branch_id: Optional[str],
                      product_id: str, supplier_id: str,
                      qty: int, user) -> Dict[str, Any]:
    """
    Creates a draft Purchase Order for a single product/supplier using the
    existing PurchaseOrderService. Tags the PO with 'AI_GENERATED' in notes.
    """
    if qty <= 0:
        raise ValidationError("Quantity must be greater than 0.")

    # Look up product for price
    product = Product.query.filter_by(id=product_id, organization_id=org_id).first()
    if not product:
        raise NotFoundError("Product not found.")

    supplier = Supplier.query.filter_by(id=supplier_id, organization_id=org_id).first()
    if not supplier:
        raise NotFoundError("Supplier not found.")

    unit_rate = float(product.purchase_rate or product.ptr or product.mrp or 0)

    po_data = {
        "supplier_id": supplier_id,
        "branch_id": branch_id or user.branch_id,
        "notes": "AI_GENERATED — Auto-PO from Demand Forecast",
        "status": "draft",
        "items": [
            {
                "product_id": product_id,
                "quantity_ordered": qty,
                "unit_rate": unit_rate,
                "gst_rate": float(product.gst_rate or 0),
            }
        ],
    }

    return PurchaseOrderService.create_po(org_id, branch_id or user.branch_id, po_data, user=user)

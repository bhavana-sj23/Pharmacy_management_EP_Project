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
from app.models.organization import Branch
from app.models.purchase import PurchaseOrder, PurchaseOrderItem, Supplier
from app.models.sales import SalesInvoice, SalesInvoiceItem
from app.services.purchase_service import PurchaseOrderService
from app.services.transfer_service import TransferService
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

# Category-aware seasonal lift factors (applied alongside ML baseline)
SEASONAL_CATEGORY_MULTIPLIERS: Dict[str, Dict[str, float]] = {
    "monsoon": {
        "gastrointestinal": 1.35,
        "antifungal": 1.30,
        "antibiotics": 1.15,
        "first-aid": 1.10,
    },
    "winter": {
        "respiratory": 1.40,
        "vitamins-supplements": 1.25,
        "analgesics": 1.15,
        "personal-care": 1.10,
    },
}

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
                                rolling_7: float, rolling_30: float,
                                month_override: Optional[int] = None) -> np.ndarray:
    today = date.today()
    day_of_week = today.weekday()
    month = month_override if month_override is not None else today.month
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


def _predict_velocity_with_cold_guard(
    product_id: str,
    price: float,
    v7: float,
    v14: float,
    v30: float,
    fallback_velocity: float,
    cold_cap: float,
    month_override: Optional[int] = None,
) -> float:
    """Predict daily velocity with a conservative cap when 30-day sales are zero."""
    is_cold_stock = (v7 <= 0 and v14 <= 0 and v30 <= 0)
    predicted = fallback_velocity
    if _demand_model is not None:
        try:
            feats = _build_regressor_features(
                product_id, price, v7, v14, v7, v30, month_override=month_override
            )
            raw = float(_demand_model.predict(feats)[0])
            if raw > 0:
                predicted = raw
        except Exception as ex:
            logger.warning("Regressor predict failed for %s: %s", product_id, ex)

    if is_cold_stock:
        return min(predicted, cold_cap)
    return predicted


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

            # Predict with regressor (capped at 0.25/day for zero-sales cold stock)
            predicted_velocity = _predict_velocity_with_cold_guard(
                pid, info["mrp"], v7, v14, v30,
                fallback_velocity=velocity,
                cold_cap=0.25,
            )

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

            # Regressor prediction (capped at 0.05/day for zero-sales cold stock)
            mrp = float(b.mrp or b.product.mrp or 0)
            predicted_velocity = _predict_velocity_with_cold_guard(
                pid, mrp, v7, v14, v30,
                fallback_velocity=base_velocity,
                cold_cap=0.05,
            )

            # Risk classification
            risk_label = "Warning"
            if _risk_model is not None:
                try:
                    clf_feats = _build_classifier_features(
                        pid, mrp, v7, v14, v7, v30, current_stock, days_to_expiry
                    )
                    risk_class = int(_risk_model.predict(clf_feats)[0])
                    risk_label = RISK_LABELS.get(risk_class, "Warning")
                except Exception as ex:
                    logger.warning("Classifier failed for batch %s: %s", b.id, ex)

            will_sell = predicted_velocity * days_to_expiry
            projected_unsold = max(0, current_stock - will_sell)

            # Domain guardrail: ensure near-expiry batches with projected unsold units are escalated
            if projected_unsold > 0 and days_to_expiry <= 15:
                risk_label = "Critical"
            elif projected_unsold > 0 and days_to_expiry <= 45 and risk_label == "Healthy":
                risk_label = "Warning"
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


# ---------------------------------------------------------------------------
# 4. Seasonal Surge Planner (Monsoon / Winter What-If Simulation)
# ---------------------------------------------------------------------------

def get_seasonal_surge_plan(
    org_id: str,
    branch_id: Optional[str] = None,
    season: str = "monsoon",
    limit: int = 10,
) -> List[Dict[str, Any]]:
    """
    Uses the existing LightGBM demand regressor to compare baseline daily
    velocity against simulated seasonal demand (monsoon or winter) and
    recommends pre-season stock-up quantities.
    """
    _load_models()
    target_season = "winter" if str(season).lower() == "winter" else "monsoon"

    sim_month = 7 if target_season == "monsoon" else 12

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

    stock_by_product: Dict[str, Dict[str, Any]] = {}
    for b in batch_q.all():
        pid = str(b.product_id)
        if pid not in stock_by_product:
            cat_slug = b.product.category.slug if b.product and b.product.category else ""
            stock_by_product[pid] = {
                "product_id": pid,
                "product_name": b.product.name if b.product else pid,
                "category_slug": cat_slug,
                "current_stock": 0,
                "mrp": float(b.mrp or (b.product.mrp if b.product else 0) or 0),
                "supplier_id": str(b.supplier_id) if b.supplier_id else None,
                "supplier_name": b.supplier.name if b.supplier_id and b.supplier else "N/A",
            }
        stock_by_product[pid]["current_stock"] += b.quantity

    # Compare target season against an off-season neutral month (April)
    neutral_month = 4
    cat_multipliers = SEASONAL_CATEGORY_MULTIPLIERS.get(target_season, {})

    surge_items: List[Dict[str, Any]] = []
    for pid, info in stock_by_product.items():
        try:
            v7 = _sales_velocity(org_id, branch_id, pid, days=7)
            v14 = _sales_velocity(org_id, branch_id, pid, days=14)
            v30 = _sales_velocity(org_id, branch_id, pid, days=30)

            base_feats = _build_regressor_features(
                pid, info["mrp"], v7, v14, v7, v30, month_override=neutral_month
            )
            sim_feats = _build_regressor_features(
                pid, info["mrp"], v7, v14, v7, v30, month_override=sim_month
            )

            if _demand_model is not None:
                baseline_vel = max(0.05, float(_demand_model.predict(base_feats)[0]))
                seasonal_vel = max(0.05, float(_demand_model.predict(sim_feats)[0]))
            else:
                baseline_vel = max(0.05, v30)
                seasonal_vel = baseline_vel * (1.25 if target_season == "monsoon" else 1.2)

            cat_mult = cat_multipliers.get(info["category_slug"], 1.0)
            seasonal_vel *= cat_mult

            surge_pct = round(((seasonal_vel - baseline_vel) / max(baseline_vel, 0.05)) * 100, 1)
            pre_season_order_qty = max(0, int(seasonal_vel * 30 - info["current_stock"]))

            surge_items.append({
                "product_id": pid,
                "product_name": info["product_name"],
                "current_stock": info["current_stock"],
                "baseline_velocity": round(baseline_vel, 2),
                "seasonal_velocity": round(seasonal_vel, 2),
                "surge_pct": surge_pct,
                "pre_season_order_qty": pre_season_order_qty,
                "supplier_id": info["supplier_id"],
                "supplier_name": info["supplier_name"],
                "target_season": target_season,
            })
        except Exception as exc:
            logger.error("Seasonal surge failed for %s: %s", pid, exc)
            continue

    surge_items.sort(key=lambda x: (x["surge_pct"], x["pre_season_order_qty"]), reverse=True)
    return surge_items[:max(1, limit)]


# ---------------------------------------------------------------------------
# 5. Smart Inter-Branch Stock Rebalancing
# ---------------------------------------------------------------------------

def get_rebalancing_recommendations(
    org_id: str,
    warning_days: int = 90,
) -> List[Dict[str, Any]]:
    """
    Matches near-expiry / surplus batches in one branch with low-stock or
    higher-velocity demand for the same product in another branch.
    """
    _load_models()
    branches = Branch.query.filter_by(organization_id=org_id, is_active=True).all()
    if len(branches) < 2:
        return []

    branch_map = {str(br.id): br.name for br in branches}

    # Build per-branch, per-product stock and predicted velocity
    branch_product_stats: Dict[str, Dict[str, Dict[str, Any]]] = {}
    branch_risks: Dict[str, List[Dict[str, Any]]] = {}

    for br in branches:
        bid = str(br.id)
        branch_risks[bid] = get_expiry_risk_predictions(org_id, branch_id=bid, warning_days=warning_days)

        stats: Dict[str, Dict[str, Any]] = {}
        batches = (
            db.session.query(Batch)
            .join(Product, Product.id == Batch.product_id)
            .filter(
                Batch.organization_id == org_id,
                Batch.branch_id == bid,
                Batch.quantity > 0,
                Batch.expiry_date > date.today(),
            )
            .all()
        )
        for b in batches:
            pid = str(b.product_id)
            if pid not in stats:
                stats[pid] = {
                    "stock": 0,
                    "mrp": float(b.mrp or (b.product.mrp if b.product else 0) or 0),
                }
            stats[pid]["stock"] += b.quantity

        # Also check products with sales in this branch even if stock is currently 0
        sold_pids = (
            db.session.query(SalesInvoiceItem.product_id)
            .join(SalesInvoice, SalesInvoice.id == SalesInvoiceItem.invoice_id)
            .filter(
                SalesInvoice.organization_id == org_id,
                SalesInvoice.branch_id == bid,
                SalesInvoice.status != "cancelled",
            )
            .distinct()
            .all()
        )
        for (spid,) in sold_pids:
            pid = str(spid)
            if pid not in stats:
                prod = db.session.get(Product, pid)
                stats[pid] = {"stock": 0, "mrp": float(prod.mrp or 0) if prod else 0.0}

        for pid, st in stats.items():
            v7 = _sales_velocity(org_id, bid, pid, days=7)
            v14 = _sales_velocity(org_id, bid, pid, days=14)
            v30 = _sales_velocity(org_id, bid, pid, days=30)
            vel = v30
            if _demand_model is not None:
                try:
                    feats = _build_regressor_features(pid, st["mrp"], v7, v14, v7, v30)
                    pred = float(_demand_model.predict(feats)[0])
                    if pred > 0:
                        vel = pred
                except Exception:
                    pass
            st["velocity"] = max(0.0, vel)
            st["days_left"] = st["stock"] / vel if vel > 0 else 999.0

        branch_product_stats[bid] = stats

    recommendations: List[Dict[str, Any]] = []
    for donor_bid, risks in branch_risks.items():
        for risk in risks:
            unsold = int(risk.get("projected_unsold_units", 0))
            if unsold < 1:
                continue

            pid = risk["product_id"]
            batch_obj = db.session.get(Batch, risk["batch_id"])
            if not batch_obj or batch_obj.quantity <= 0:
                continue

            purchase_rate = float(batch_obj.purchase_rate or batch_obj.mrp or 0)

            for recv_bid, recv_name in branch_map.items():
                if recv_bid == donor_bid:
                    continue

                recv_stat = branch_product_stats.get(recv_bid, {}).get(pid)
                if not recv_stat:
                    continue

                recv_vel = recv_stat["velocity"]
                recv_stock = recv_stat["stock"]
                recv_days_left = recv_stat["days_left"]

                # Receiver needs stock if running low (<= 14 days) or sells faster than donor
                if recv_vel <= 0:
                    continue
                if recv_days_left > 14 and recv_vel <= risk["daily_velocity"]:
                    continue

                needed_qty = max(1, int(recv_vel * 30 - recv_stock))
                transfer_qty = min(unsold, batch_obj.quantity, needed_qty)
                if transfer_qty < 1:
                    continue

                recommendations.append({
                    "source_branch_id": donor_bid,
                    "source_branch_name": branch_map[donor_bid],
                    "destination_branch_id": recv_bid,
                    "destination_branch_name": recv_name,
                    "batch_id": risk["batch_id"],
                    "batch_number": risk["batch_number"],
                    "expiry_date": risk["expiry_date"],
                    "days_to_expiry": risk["days_to_expiry"],
                    "product_id": pid,
                    "product_name": risk["product_name"],
                    "donor_stock": risk["current_batch_stock"],
                    "donor_unsold_units": unsold,
                    "receiver_stock": recv_stock,
                    "receiver_velocity": round(recv_vel, 2),
                    "receiver_days_left": round(recv_days_left, 1),
                    "recommended_transfer_qty": transfer_qty,
                    "estimated_savings": round(transfer_qty * purchase_rate, 2),
                    "risk_label": risk["risk_label"],
                })

    recommendations.sort(key=lambda x: x["estimated_savings"], reverse=True)
    return recommendations


def auto_create_transfer(
    org_id: str,
    source_branch_id: str,
    destination_branch_id: str,
    batch_id: str,
    quantity: int,
    user=None,
) -> Dict[str, Any]:
    """Creates a draft StockTransfer via TransferService tagged AI_REBALANCE."""
    return TransferService.create_transfer(
        org_id,
        {
            "source_branch_id": source_branch_id,
            "destination_branch_id": destination_branch_id,
            "notes": "AI_REBALANCE — Smart Inter-Branch Rebalancing",
            "items": [{"batch_id": batch_id, "quantity": quantity}],
        },
        user=user,
    )

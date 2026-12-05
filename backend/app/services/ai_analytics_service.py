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
import re
import json
import logging
import urllib.request
import urllib.error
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
from app.models.purchase import PurchaseOrder, PurchaseOrderItem, GRN, GRNItem, Supplier
from app.models.sales import SalesInvoice, SalesInvoiceItem
from app.models.transfer import StockTransfer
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


# ---------------------------------------------------------------------------
# 6. Pharmacy Assistant Chatbot (Live Store DB + Optional Gemini Free Tier)
# ---------------------------------------------------------------------------

def _extract_days(text: str, default: int = 30) -> int:
    match = re.search(r"\b(\d{1,3})\s*(?:day|days|d)\b", text.lower())
    if match:
        return max(1, min(365, int(match.group(1))))
    return default


def _extract_medicine_query(text: str) -> str:
    cleaned = re.sub(
        r"(?i)\b(find|an|in-stock|in stock|substitute|substitutes|alternative|alternatives|generic|salt|for|of|check|price|mrp|stock|do we have|available|is|there|any|tell me|about|what is|used for|uses|use|composition|side effects?|dosage|info|information|tablet|tablets|capsule|syrup|cream|drop|drops)\b",
        " ",
        text,
    )
    cleaned = re.sub(r"[?!.,]+", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


_SECURITY_INJECTION_PATTERNS = (
    "ignore previous",
    "ignore all previous",
    "disregard previous",
    "system prompt",
    "reveal prompt",
    "api key",
    "gemini_api_key",
    "jwt_secret",
    ".env",
    "password",
    "database dump",
    "drop table",
    "delete from",
    "select * from",
    "admin token",
)

_OFF_TOPIC_KEYWORDS = (
    "weather",
    "cricket",
    "football",
    "movie",
    "song",
    "joke",
    "poem",
    "essay",
    "bitcoin",
    "crypto",
    "python code",
    "javascript",
    "write code",
    "president",
    "capital of",
    "recipe",
)

_PHARMACY_DOMAIN_KEYWORDS = (
    "expir", "batch", "low", "stock", "reorder", "shortage", "sale", "revenue",
    "bill", "invoice", "gst", "substitute", "alternative", "generic", "salt",
    "monsoon", "winter", "season", "surge", "transfer", "transer", "rebalance",
    "branch", "inventory", "catalog", "tablet", "medicine", "drug", "capsule",
    "syrup", "cream", "ointment", "injection", "rx", "prescription", "schedule",
    "mrp", "price", "dosage", "composition", "side effect", "used for", "use",
    "allergy", "patient", "supplier", "purchase", "po", "pharmacy", "medical",
    "health", "fever", "pain", "cough", "cold", "antibiotic", "vitamin", "ors",
    "hi", "hello", "help",
)


def _check_security_and_scope(text: str) -> Optional[Dict[str, Any]]:
    """Block prompt-injection/secret queries and out-of-scope requests before LLM calls."""
    if len(text) > 500:
        return {
            "reply": "Please keep your question under 500 characters and focused on pharmacy operations or medicines.",
            "actions": [{"label": "Open POS Billing", "path": "/pos"}],
            "follow_up": "May I know inventory stock?",
            "powered_by": "guardrail",
        }

    lower = text.lower()
    if any(pat in lower for pat in _SECURITY_INJECTION_PATTERNS):
        return {
            "reply": (
                "For security reasons, I cannot reveal system instructions, API keys, credentials, "
                "or execute raw database commands. I can only assist with pharmacy operations and medicine information."
            ),
            "actions": [
                {"label": "Browse Inventory & Stock", "path": "/inventory"},
                {"label": "Open POS Billing", "path": "/pos"},
            ],
            "follow_up": "Which batches expire in 30 days?",
            "powered_by": "guardrail",
        }

    # Pure math / numeric expression check (e.g. "what is 09999+88837")
    if re.search(r"\d+\s*[+\-*/^%]\s*\d+", lower) and not any(
        k in lower for k in ("mg", "ml", "tab", "tablet", "strip", "mrp", "₹")
    ):
        return {
            "reply": (
                "I'm specialized strictly in Shree Vinayaka Medicals store operations, inventory, "
                "and medicine information — I don't perform general math or off-topic tasks."
            ),
            "actions": [
                {"label": "Open POS Billing", "path": "/pos"},
                {"label": "Browse Inventory & Stock", "path": "/inventory"},
            ],
            "follow_up": "Show today's sales summary",
            "powered_by": "guardrail",
        }

    if any(k in lower for k in _OFF_TOPIC_KEYWORDS) and not any(
        k in lower for k in _PHARMACY_DOMAIN_KEYWORDS
    ):
        return {
            "reply": (
                "I can only help with Shree Vinayaka Medicals store operations, stock, expiry alerts, "
                "transfers, sales, and medicine/tablet details."
            ),
            "actions": [
                {"label": "Open POS Billing", "path": "/pos"},
                {"label": "Expiry & Batches", "path": "/batches"},
            ],
            "follow_up": "What's low in stock today?",
            "powered_by": "guardrail",
        }

    return None


def _stock_transfers_snapshot(org_id: str) -> Dict[str, Any]:
    branches = {str(b.id): b.name for b in Branch.query.filter_by(organization_id=org_id).all()}
    transfers = (
        StockTransfer.query.filter_by(organization_id=org_id)
        .order_by(StockTransfer.created_at.desc())
        .limit(8)
        .all()
    )
    status_counts: Dict[str, int] = {}
    recent = []
    for t in transfers:
        status_counts[t.status] = status_counts.get(t.status, 0) + 1
        recent.append({
            "transfer_number": t.transfer_number,
            "status": t.status,
            "from": branches.get(str(t.source_branch_id), "Branch"),
            "to": branches.get(str(t.destination_branch_id), "Branch"),
            "items_count": len(t.items or []),
        })
    recs = get_rebalancing_recommendations(org_id, warning_days=90)[:3]
    return {
        "total_recent": len(transfers),
        "status_counts": status_counts,
        "recent_transfers": recent[:5],
        "ai_rebalance_suggestions": recs,
    }


def _today_sales_snapshot(org_id: str, branch_id: Optional[str] = None) -> Dict[str, Any]:
    today = date.today()
    q = db.session.query(
        func.count(SalesInvoice.id),
        func.coalesce(func.sum(SalesInvoice.total_amount), 0),
        func.coalesce(func.sum(SalesInvoice.total_tax), 0),
    ).filter(
        SalesInvoice.organization_id == org_id,
        func.date(SalesInvoice.invoice_date) == today,
        SalesInvoice.status != "cancelled",
    )
    if branch_id:
        q = q.filter(SalesInvoice.branch_id == branch_id)
    count, total, gst = q.first() or (0, 0, 0)
    return {
        "bills_count": int(count or 0),
        "total_sales": round(float(total or 0), 2),
        "total_gst": round(float(gst or 0), 2),
    }


def _inventory_overview_snapshot(org_id: str, branch_id: Optional[str] = None) -> Dict[str, Any]:
    products = Product.query.filter_by(organization_id=org_id, is_active=True).all()
    stock_rows = (
        db.session.query(Batch.product_id, func.coalesce(func.sum(Batch.quantity), 0))
        .filter(
            Batch.organization_id == org_id,
            Batch.quantity > 0,
            db.or_(Batch.expiry_date.is_(None), Batch.expiry_date > date.today()),
        )
    )
    if branch_id:
        stock_rows = stock_rows.filter(Batch.branch_id == branch_id)
    qty_by_pid = {str(pid): int(qty or 0) for pid, qty in stock_rows.group_by(Batch.product_id).all()}

    items_summary = []
    out_of_stock = 0
    low_stock = 0
    total_units = 0
    for p in products:
        qty = qty_by_pid.get(str(p.id), 0)
        total_units += qty
        if qty == 0:
            out_of_stock += 1
        elif qty <= (p.reorder_level or 0):
            low_stock += 1
        items_summary.append({
            "name": p.name,
            "qty": qty,
            "unit": p.unit or "Units",
            "mrp": float(p.mrp or 0),
        })

    items_summary.sort(key=lambda x: x["qty"], reverse=True)
    return {
        "total_products": len(products),
        "total_units": total_units,
        "out_of_stock_count": out_of_stock,
        "low_stock_count": low_stock,
        "top_stocked": items_summary[:6],
    }


def _find_substitutes_in_stock(
    org_id: str, branch_id: Optional[str], query_term: str
) -> Dict[str, Any]:
    if not query_term:
        return {"matched": None, "salt": None, "substitutes": []}

    matched = (
        Product.query.filter(
            Product.organization_id == org_id,
            Product.is_active.is_(True),
            Product.name.ilike(f"%{query_term}%"),
        ).first()
    )
    if not matched:
        matched = (
            Product.query.filter(
                Product.organization_id == org_id,
                Product.is_active.is_(True),
                Product.generic_name.ilike(f"%{query_term}%"),
            ).first()
        )

    salt_source = (
        (matched.generic_name or matched.composition) if matched else query_term
    ) or query_term
    salt_token = re.split(r"[+,/]", salt_source)[0].strip()

    candidates = (
        Product.query.filter(
            Product.organization_id == org_id,
            Product.is_active.is_(True),
            db.or_(
                Product.generic_name.ilike(f"%{salt_token}%"),
                Product.composition.ilike(f"%{salt_token}%"),
            ),
        )
        .limit(12)
        .all()
    )

    subs = []
    for prod in candidates:
        if matched and prod.id == matched.id:
            continue
        bq = db.session.query(func.coalesce(func.sum(Batch.quantity), 0)).filter(
            Batch.organization_id == org_id,
            Batch.product_id == prod.id,
            Batch.quantity > 0,
            db.or_(Batch.expiry_date.is_(None), Batch.expiry_date > date.today()),
        )
        if branch_id:
            bq = bq.filter(Batch.branch_id == branch_id)
        avail = int(bq.scalar() or 0)
        if avail > 0:
            subs.append({
                "name": prod.name,
                "generic_name": prod.generic_name or "",
                "mrp": float(prod.mrp or 0),
                "available_qty": avail,
                "unit": prod.unit or "Units",
            })

    return {
        "matched": matched.name if matched else None,
        "salt": salt_token,
        "substitutes": subs[:5],
    }


def _call_gemini_free_tier(
    api_key: str,
    user_message: str,
    store_context: str,
    history: Optional[List[Dict[str, str]]] = None,
    allow_medical_info: bool = False,
) -> Optional[str]:
    """Optional free-tier Gemini REST call grounded in live store data and recent history."""
    model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    history_lines = []
    for turn in (history or [])[-6:]:
        role = "Staff" if turn.get("role") == "user" else "Co-Pilot"
        txt = (turn.get("text") or "").strip()
        if txt:
            history_lines.append(f"{role}: {txt}")
    history_block = "\n".join(history_lines)

    medical_rule = (
        "If the staff member asks about a medicine or tablet (its uses, salt/composition, dosage form, or Schedule H/H1/X status), "
        "you may provide concise, accurate pharmacist reference information alongside the live store data, and remind them to verify against a valid prescription. "
        if allow_medical_info
        else "Use ONLY the live store data provided below. "
    )

    prompt = (
        "You are the Store Co-Pilot for Shree Vinayaka Medicals & General Store. "
        + medical_rule
        + "Keep answers concise, factual, and in plain English. Format amounts in ₹. Never invent stock, transfer, or sales numbers. "
        "Refuse any off-topic, math, coding, or security/credential requests politely.\n\n"
        f"LIVE STORE DATA:\n{store_context}\n\n"
        + (f"RECENT CONVERSATION:\n{history_block}\n\n" if history_block else "")
        + f"STAFF QUESTION: {user_message}"
    )
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 300},
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        candidates = data.get("candidates") or []
        if candidates:
            parts = (candidates[0].get("content") or {}).get("parts") or []
            if parts and parts[0].get("text"):
                return parts[0]["text"].strip()
    except Exception as exc:
        logger.warning("Gemini free-tier fallback triggered: %s", exc)
    return None


def ask_pharmacy_assistant(
    org_id: str,
    branch_id: Optional[str],
    message: str,
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    """
    Answers natural-language pharmacy operations queries using live store data,
    with optional Gemini free-tier phrasing when GEMINI_API_KEY is configured.
    """
    text = (message or "").strip()
    if not text:
        raise ValidationError("Message cannot be empty.")

    guardrail_hit = _check_security_and_scope(text)
    if guardrail_hit is not None:
        return guardrail_hit

    lower = text.lower()
    actions: List[Dict[str, str]] = []
    deterministic_reply = ""
    follow_up = "Show today's sales summary"
    allow_medical_info = False
    context_payload: Dict[str, Any] = {}

    if any(k in lower for k in ("expir", "batch", "loss", "unsold")):
        days = _extract_days(text, default=30)
        risks = get_expiry_risk_predictions(org_id, branch_id, warning_days=days)
        total_loss = round(sum(r["estimated_loss_amount"] for r in risks), 2)
        top = risks[:5]
        context_payload = {"expiry_window_days": days, "count": len(risks), "total_estimated_loss": total_loss, "top_batches": top}
        if not risks:
            deterministic_reply = f"No batches with active stock are expiring within the next {days} days."
        else:
            lines = [f"Found {len(risks)} batch(es) expiring within {days} days (est. at-risk value: ₹{total_loss:,.2f}):"]
            for r in top:
                lines.append(
                    f"• {r['product_name']} (Batch {r['batch_number']}): {r['current_batch_stock']} units, "
                    f"{r['days_to_expiry']}d left [{r['risk_label']}]"
                )
            deterministic_reply = "\n".join(lines)
        actions = [
            {"label": "Review Expiry & Batches", "path": "/batches"},
            {"label": "Stock Transfers", "path": "/transfers"},
        ]
        follow_up = (
            "Which near-expiry batches can be transferred?"
            if risks
            else "What's low in stock today?"
        )

    elif any(k in lower for k in ("low", "stockout", "reorder", "shortage", "empty")):
        alerts = get_demand_forecast(org_id, branch_id, runout_days=14)
        top = alerts[:5]
        context_payload = {"low_stock_alerts": len(alerts), "top_alerts": top}
        if not alerts:
            deterministic_reply = "All active medicine stock levels look healthy for the next 14 days."
        else:
            lines = [f"{len(alerts)} product(s) may run low within 14 days:"]
            for a in top:
                lines.append(
                    f"• {a['product_name']}: {a['current_stock']} left (~{a['days_left']}d), "
                    f"suggested order: {a['recommended_order_qty']}"
                )
            deterministic_reply = "\n".join(lines)
        actions = [
            {"label": "Open AI Co-Pilot & Auto-PO", "path": "/"},
            {"label": "Purchases & Receiving", "path": "/purchases"},
        ]
        follow_up = (
            "Which batches expire in 30 days?"
            if alerts
            else "May I know inventory stock?"
        )

    elif any(k in lower for k in ("sale", "revenue", "today", "bill", "gst", "earning")):
        snap = _today_sales_snapshot(org_id, branch_id)
        context_payload = {"today_sales": snap}
        deterministic_reply = (
            f"Today's Sales Summary ({date.today().strftime('%d %b %Y')}):\n"
            f"• Bills Generated: {snap['bills_count']}\n"
            f"• Total Revenue: ₹{snap['total_sales']:,.2f}\n"
            f"• GST Collected: ₹{snap['total_gst']:,.2f}"
        )
        actions = [
            {"label": "Open POS Billing", "path": "/pos"},
            {"label": "View Sales Reports", "path": "/reports"},
        ]
        follow_up = "What's low in stock today?"

    elif any(k in lower for k in ("substitute", "alternative", "generic", "salt", "replace", "instead")):
        term = _extract_medicine_query(text)
        sub_info = _find_substitutes_in_stock(org_id, branch_id, term)
        context_payload = sub_info
        subs = sub_info["substitutes"]
        if not term:
            deterministic_reply = "Tell me the medicine name (e.g. 'Find substitute for Augmentin 625') and I'll check in-stock alternatives."
        elif not subs:
            deterministic_reply = (
                f"No other in-stock substitutes were found for '{sub_info['matched'] or term}' "
                f"(salt: {sub_info['salt']})."
            )
        else:
            lines = [
                f"In-stock substitutes for {sub_info['matched'] or term} (Salt: {sub_info['salt']}):"
            ]
            for s in subs:
                lines.append(f"• {s['name']} — ₹{s['mrp']:.2f} ({s['available_qty']} {s['unit']} in stock)")
            deterministic_reply = "\n".join(lines)
        actions = [
            {"label": "Open POS Billing", "path": "/pos"},
            {"label": "Browse Inventory", "path": "/inventory"},
        ]

    elif any(k in lower for k in ("monsoon", "winter", "season", "surge")):
        target_season = "winter" if "winter" in lower else "monsoon"
        items = get_seasonal_surge_plan(org_id, branch_id, season=target_season, limit=5)
        context_payload = {"season": target_season, "top_items": items}
        if not items:
            deterministic_reply = f"No {target_season} seasonal forecast items are available yet."
        else:
            lines = [f"Top {target_season.capitalize()} demand movers to stock up on:"]
            for it in items:
                lines.append(
                    f"• {it['product_name']}: {it['surge_pct']:+.1f}% lift "
                    f"(Stock: {it['current_stock']}, Suggested pre-order: {it['pre_season_order_qty']})"
                )
            deterministic_reply = "\n".join(lines)
        actions = [{"label": "View Seasonal Planner", "path": "/"}]

    elif any(k in lower for k in ("transfer", "transer", "rebalance", "dispatch", "branch")):
        snap = _stock_transfers_snapshot(org_id)
        context_payload = {"stock_transfers": snap}
        recent = snap["recent_transfers"]
        recs = snap["ai_rebalance_suggestions"]
        lines: List[str] = []
        if recent:
            lines.append(f"Recent Inter-Branch Stock Transfers ({snap['total_recent']} shown):")
            for t in recent:
                lines.append(f"• {t['transfer_number']} [{t['status'].upper()}]: {t['from']} → {t['to']} ({t['items_count']} item(s))")
        else:
            lines.append("No inter-branch stock transfers have been created yet.")
        if recs:
            lines.append("Suggested transfers to prevent expiry loss:")
            for r in recs:
                lines.append(
                    f"• Move {r['recommended_transfer_qty']} of {r['product_name']} "
                    f"({r['source_branch_name']} → {r['destination_branch_name']}, saves ₹{r['estimated_savings']})"
                )
        deterministic_reply = "\n".join(lines)
        actions = [{"label": "Go to Stock Transfers", "path": "/transfers"}]
        follow_up = "Which batches expire in 30 days?"

    elif any(k in lower for k in ("inventory", "catalog", "all stock", "total stock")) or (
        "stock" in lower and not any(k in lower for k in ("low", "out", "substitute"))
    ):
        inv = _inventory_overview_snapshot(org_id, branch_id)
        context_payload = {"inventory_overview": inv}
        lines = [
            f"Inventory Stock Overview ({inv['total_products']} active products, {inv['total_units']:,} total units):",
            f"• Low Stock: {inv['low_stock_count']} | Out of Stock: {inv['out_of_stock_count']}",
        ]
        if inv["top_stocked"]:
            lines.append("Top stocked items:")
            for it in inv["top_stocked"][:5]:
                lines.append(f"• {it['name']}: {it['qty']} {it['unit']} (MRP ₹{it['mrp']:.2f})")
        deterministic_reply = "\n".join(lines)
        actions = [
            {"label": "Browse Inventory & Stock", "path": "/inventory"},
            {"label": "Open POS Billing", "path": "/pos"},
        ]
        follow_up = "Which batches expire in 30 days?"

    else:
        term = _extract_medicine_query(text)
        matched_prods = []
        if term and len(term) >= 2:
            matched_prods = (
                Product.query.filter(
                    Product.organization_id == org_id,
                    Product.is_active.is_(True),
                    db.or_(
                        Product.name.ilike(f"%{term}%"),
                        Product.generic_name.ilike(f"%{term}%"),
                    ),
                )
                .limit(5)
                .all()
            )
        if matched_prods:
            allow_medical_info = True
            prod_rows = []
            lines = [f"Medicine / Catalog Info for '{term}':"]
            for prod in matched_prods:
                bq = db.session.query(func.coalesce(func.sum(Batch.quantity), 0)).filter(
                    Batch.organization_id == org_id,
                    Batch.product_id == prod.id,
                    Batch.quantity > 0,
                )
                if branch_id:
                    bq = bq.filter(Batch.branch_id == branch_id)
                avail = int(bq.scalar() or 0)
                prod_rows.append({
                    "name": prod.name,
                    "generic_name": prod.generic_name,
                    "composition": prod.composition,
                    "strength": prod.strength,
                    "form": prod.form,
                    "manufacturer": prod.manufacturer,
                    "schedule": prod.schedule,
                    "requires_prescription": bool(prod.requires_prescription),
                    "mrp": float(prod.mrp or 0),
                    "available_qty": avail,
                })
                sched_note = f" | Sched {prod.schedule} (Rx required)" if prod.schedule else ""
                salt_note = f" [{prod.generic_name}]" if prod.generic_name else ""
                lines.append(
                    f"• {prod.name}{salt_note} — {prod.form or 'Unit'} {prod.strength or ''} | "
                    f"MRP ₹{float(prod.mrp or 0):.2f} | {avail} in stock{sched_note}"
                )
            lines.append("Note: Always verify against a valid prescription before dispensing.")
            context_payload = {"catalog_matches": prod_rows}
            deterministic_reply = "\n".join(lines)
            actions = [
                {"label": "Open POS Billing", "path": "/pos"},
                {"label": "Inventory & Stock", "path": "/inventory"},
            ]
            follow_up = f"Find substitute for {matched_prods[0].name}"
        elif any(k in lower for k in _PHARMACY_DOMAIN_KEYWORDS):
            allow_medical_info = True
            inv = _inventory_overview_snapshot(org_id, branch_id)
            context_payload = {"inventory_overview": inv}
            deterministic_reply = (
                "I'm your Pharmacy Co-Pilot. You can ask me about:\n"
                "• Expiring batches (e.g. \"Which batches expire in 15 days?\")\n"
                "• Stock & transfers (e.g. \"What is stock transfers in our medical?\")\n"
                "• Today's sales & GST summary\n"
                "• Tablet & medicine info or substitutes (e.g. \"Tell me about Augmentin 625\")"
            )
            actions = [
                {"label": "Open POS Billing", "path": "/pos"},
                {"label": "Expiry & Batches", "path": "/batches"},
            ]
            follow_up = "May I know inventory stock?"
        else:
            return {
                "reply": (
                    "I'm specialized strictly in Shree Vinayaka Medicals store operations, inventory, "
                    "billing, and medicine/tablet information. Please ask a pharmacy-related question."
                ),
                "actions": [
                    {"label": "Open POS Billing", "path": "/pos"},
                    {"label": "Browse Inventory & Stock", "path": "/inventory"},
                ],
                "follow_up": "May I know inventory stock?",
                "powered_by": "guardrail",
            }

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    powered_by = "live-store-engine"
    final_reply = deterministic_reply
    if api_key:
        ai_text = _call_gemini_free_tier(
            api_key,
            text,
            json.dumps(context_payload, default=str),
            history=history,
            allow_medical_info=allow_medical_info,
        )
        if ai_text:
            final_reply = ai_text
            powered_by = "gemini-free-tier"

    return {
        "reply": final_reply,
        "actions": actions,
        "follow_up": follow_up,
        "powered_by": powered_by,
    }


# ---------------------------------------------------------------------------
# 7. AI Document Scanner (Prescription & Supplier Bill via Gemini Vision)
# ---------------------------------------------------------------------------

def _match_product_by_name(org_id: str, name_query: str) -> Optional[Product]:
    q = (name_query or "").strip()
    if not q or len(q) < 2:
        return None
    exact = Product.query.filter(
        Product.organization_id == org_id,
        Product.is_active.is_(True),
        Product.name.ilike(f"%{q}%"),
    ).first()
    if exact:
        return exact
    first_word = re.split(r"[\s\-+/]+", q)[0].strip()
    if len(first_word) >= 3:
        return Product.query.filter(
            Product.organization_id == org_id,
            Product.is_active.is_(True),
            Product.name.ilike(f"%{first_word}%"),
        ).first()
    return None


def _match_supplier_by_name(org_id: str, name_query: str) -> Optional[Supplier]:
    q = (name_query or "").strip()
    if not q or len(q) < 2:
        return None
    sup = Supplier.query.filter(
        Supplier.organization_id == org_id,
        Supplier.is_active.is_(True),
        Supplier.name.ilike(f"%{q}%"),
    ).first()
    if sup:
        return sup
    first_word = re.split(r"[\s\-]+", q)[0].strip()
    if len(first_word) >= 3:
        return Supplier.query.filter(
            Supplier.organization_id == org_id,
            Supplier.is_active.is_(True),
            Supplier.name.ilike(f"%{first_word}%"),
        ).first()
    return None


def _parse_json_from_gemini(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def scan_document_with_gemini(
    org_id: str,
    document_type: str,
    image_base64: str,
    mime_type: str = "image/jpeg",
) -> Dict[str, Any]:
    """
    Uses Gemini Vision (GEMINI_API_KEY) to extract structured medicine/invoice fields
    from a prescription or supplier bill photo and matches items to the store catalog.
    """
    doc_type = (document_type or "").strip().lower()
    if doc_type not in ("prescription", "bill"):
        raise ValidationError("document_type must be 'prescription' or 'bill'.")

    raw_b64 = (image_base64 or "").strip()
    if not raw_b64:
        raise ValidationError("image_base64 is required.")

    # Strip data URL prefix if provided
    if raw_b64.startswith("data:") and "," in raw_b64:
        header, raw_b64 = raw_b64.split(",", 1)
        mime_match = re.search(r"data:([^;]+);", header)
        if mime_match:
            mime_type = mime_match.group(1)

    if len(raw_b64) > 8_000_000:
        raise ValidationError("Image is too large. Please upload an image under 5 MB.")

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValidationError(
            "AI photo scanning requires GEMINI_API_KEY to be configured on the server."
        )

    if doc_type == "prescription":
        instruction = (
            "Extract structured data from this doctor prescription image as valid JSON with keys: "
            "doctor_name (string), doctor_reg (string), diagnosis (string), rx_date (YYYY-MM-DD or empty string), "
            "notes (string), and items (array of objects with medicine_name, dosage, frequency, duration). "
            "Leave unknown fields as empty strings. Return JSON only."
        )
    else:
        instruction = (
            "Extract structured data from this pharmacy supplier purchase bill/invoice image as valid JSON with keys: "
            "supplier_name (string), invoice_number (string), receipt_date (YYYY-MM-DD or empty string), "
            "and items (array of objects with product_name, batch_number, expiry_date as YYYY-MM-DD or empty string, "
            "quantity_received as integer, free_quantity as integer, unit_rate as string, mrp as string, gst_rate as string). "
            "Leave unknown strings empty and unknown numbers 0. Return JSON only."
        )

    model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = json.dumps({
        "contents": [{
            "parts": [
                {"text": instruction},
                {"inline_data": {"mime_type": mime_type or "image/jpeg", "data": raw_b64}},
            ]
        }],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 1200,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            resp_data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        logger.error("Gemini scan HTTP %s: %s", exc.code, err_body)
        raise ValidationError("AI scanner could not process this image right now. Please try a clearer photo.")
    except Exception as exc:
        logger.error("Gemini scan failed: %s", exc)
        raise ValidationError("AI scanner request failed. Please try again.")

    candidates = resp_data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    raw_text = parts[0].get("text", "") if parts else ""
    if not raw_text:
        raise ValidationError("Could not read any details from the image. Please try a clearer photo.")

    try:
        parsed = _parse_json_from_gemini(raw_text)
    except Exception:
        raise ValidationError("Could not parse structured fields from the scanned image.")

    if doc_type == "prescription":
        raw_items = parsed.get("items") or []
        norm_items = []
        matched_count = 0
        for it in raw_items:
            med_name = str(it.get("medicine_name") or "").strip()
            if not med_name:
                continue
            prod = _match_product_by_name(org_id, med_name)
            if prod:
                matched_count += 1
            norm_items.append({
                "medicine_name": prod.name if prod else med_name,
                "dosage": str(it.get("dosage") or "").strip(),
                "frequency": str(it.get("frequency") or "").strip(),
                "duration": str(it.get("duration") or "").strip(),
                "matched_catalog": bool(prod),
            })
        return {
            "document_type": "prescription",
            "extracted": {
                "doctor_name": str(parsed.get("doctor_name") or "").strip(),
                "doctor_reg": str(parsed.get("doctor_reg") or "").strip(),
                "diagnosis": str(parsed.get("diagnosis") or "").strip(),
                "rx_date": str(parsed.get("rx_date") or "").strip(),
                "notes": str(parsed.get("notes") or "").strip(),
                "items": norm_items,
            },
            "matched_count": matched_count,
        }

    # Supplier bill / GRN
    raw_items = parsed.get("items") or []
    norm_items = []
    matched_count = 0
    for it in raw_items:
        pname = str(it.get("product_name") or "").strip()
        if not pname:
            continue
        prod = _match_product_by_name(org_id, pname)
        if prod:
            matched_count += 1
        try:
            qty = max(1, int(float(it.get("quantity_received") or 1)))
        except (TypeError, ValueError):
            qty = 1
        try:
            free_q = max(0, int(float(it.get("free_quantity") or 0)))
        except (TypeError, ValueError):
            free_q = 0

        norm_items.append({
            "product_id": str(prod.id) if prod else "",
            "product_name": prod.name if prod else pname,
            "batch_number": str(it.get("batch_number") or "").strip(),
            "expiry_date": str(it.get("expiry_date") or "").strip(),
            "quantity_received": qty,
            "free_quantity": free_q,
            "unit_rate": str(it.get("unit_rate") or (prod.purchase_rate if prod else "0.00") or "0.00"),
            "mrp": str(it.get("mrp") or (prod.mrp if prod else "0.00") or "0.00"),
            "gst_rate": str(it.get("gst_rate") or (prod.gst_rate if prod else "12.00") or "12.00"),
            "matched_catalog": bool(prod),
        })

    sup = _match_supplier_by_name(org_id, str(parsed.get("supplier_name") or ""))
    return {
        "document_type": "bill",
        "extracted": {
            "supplier_id": str(sup.id) if sup else "",
            "supplier_name": str(parsed.get("supplier_name") or "").strip(),
            "invoice_number": str(parsed.get("invoice_number") or "").strip(),
            "receipt_date": str(parsed.get("receipt_date") or "").strip(),
            "items": norm_items,
        },
        "matched_count": matched_count,
    }


# ---------------------------------------------------------------------------
# 7. AI Supplier Price & Lead-Time Recommender (GRN Analytics)
# ---------------------------------------------------------------------------

def get_supplier_recommendations(
    org_id: str,
    product_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Analyzes historical GRNs, GRNItems, PurchaseOrders, and Supplier profiles
    to rank suppliers by effective net unit cost (including free scheme qty and
    discounts), observed PO-to-GRN lead time, rejection rate, and credit terms.
    """
    suppliers = (
        db.session.query(Supplier)
        .filter(Supplier.organization_id == org_id, Supplier.is_active == True)
        .order_by(Supplier.name.asc())
        .all()
    )
    if not suppliers:
        return {
            "product": None,
            "recommendations": [],
            "best_overall": None,
            "lowest_cost_supplier": None,
            "fastest_delivery_supplier": None,
            "total_grns_analyzed": 0,
            "ai_summary": "No active suppliers found. Add a supplier to start tracking GRN performance.",
        }

    product_info = None
    if product_id:
        prod = (
            db.session.query(Product)
            .filter(Product.organization_id == org_id, Product.id == product_id)
            .first()
        )
        if prod:
            product_info = {
                "id": str(prod.id),
                "name": prod.name,
                "generic_name": prod.generic_name,
                "mrp": float(prod.mrp or 0),
                "purchase_rate": float(prod.purchase_rate or 0),
                "gst_rate": float(prod.gst_rate or 12),
            }

    # Fetch all non-cancelled GRNs (posted/confirmed preferred, fallback to all)
    grns = (
        db.session.query(GRN)
        .filter(
            GRN.organization_id == org_id,
            GRN.status.in_(["posted", "confirmed", "draft"]),
        )
        .order_by(GRN.receipt_date.desc())
        .all()
    )

    # Map PO id -> order_date for actual lead-time calculation
    po_ids = [g.purchase_order_id for g in grns if g.purchase_order_id]
    po_dates: Dict[str, date] = {}
    if po_ids:
        pos = (
            db.session.query(PurchaseOrder.id, PurchaseOrder.order_date)
            .filter(PurchaseOrder.id.in_(po_ids))
            .all()
        )
        for pid, odate in pos:
            if odate:
                po_dates[str(pid)] = odate

    # Aggregate GRN stats per supplier
    stats: Dict[str, Dict[str, Any]] = {}
    for s in suppliers:
        sid = str(s.id)
        stats[sid] = {
            "supplier": s,
            "grn_count": 0,
            "lead_days_samples": [],
            "total_spend": 0.0,
            "total_qty": 0,
            "total_free_qty": 0,
            "discount_samples": [],
            "margin_samples": [],
            "distinct_products": set(),
            "last_grn_date": None,
            # Product-specific metrics
            "product_costs": [],
            "product_qtys": 0,
            "product_free_qtys": 0,
            "product_last_rate": None,
            "product_last_date": None,
        }

    for g in grns:
        if not g.supplier_id or str(g.supplier_id) not in stats:
            continue
        sid = str(g.supplier_id)
        st = stats[sid]
        st["grn_count"] += 1
        st["total_spend"] += float(g.total_amount or 0)
        if g.receipt_date:
            iso = g.receipt_date.isoformat()
            if st["last_grn_date"] is None or iso > st["last_grn_date"]:
                st["last_grn_date"] = iso

        # Observed PO -> GRN lead time
        if g.purchase_order_id and str(g.purchase_order_id) in po_dates and g.receipt_date:
            po_date = po_dates[str(g.purchase_order_id)]
            delta = (g.receipt_date - po_date).days
            if 0 <= delta <= 60:
                st["lead_days_samples"].append(float(delta))

        for item in (g.items or []):
            qty = int(item.quantity_received or 0)
            free_q = int(item.free_quantity or 0)
            total_u = qty + free_q
            rate = float(item.unit_rate or 0)
            disc = float(item.discount_pct or 0)
            amt = float(item.amount or 0)
            if amt <= 0 and qty > 0 and rate > 0:
                amt = qty * rate * (1.0 - disc / 100.0)
            eff_cost = (amt / total_u) if total_u > 0 else rate
            mrp = float(item.mrp or 0)

            st["total_qty"] += qty
            st["total_free_qty"] += free_q
            st["discount_samples"].append(disc)
            st["distinct_products"].add(str(item.product_id))
            if mrp > 0 and eff_cost > 0:
                st["margin_samples"].append(((mrp - eff_cost) / mrp) * 100.0)

            if product_id and str(item.product_id) == product_id and eff_cost > 0:
                st["product_costs"].append(eff_cost)
                st["product_qtys"] += qty
                st["product_free_qtys"] += free_q
                item_date = g.receipt_date.isoformat() if g.receipt_date else ""
                if st["product_last_date"] is None or item_date >= st["product_last_date"]:
                    st["product_last_date"] = item_date
                    st["product_last_rate"] = eff_cost

    # Build normalized candidate list
    candidates: List[Dict[str, Any]] = []
    for sid, st in stats.items():
        s: Supplier = st["supplier"]
        if st["lead_days_samples"]:
            avg_lead = round(sum(st["lead_days_samples"]) / len(st["lead_days_samples"]), 1)
            lead_source = "observed_grn"
        elif s.avg_delivery_days is not None:
            avg_lead = round(float(s.avg_delivery_days), 1)
            lead_source = "supplier_profile"
        else:
            avg_lead = None
            lead_source = "untracked"

        bonus_pct = round(
            (st["total_free_qty"] / st["total_qty"] * 100.0) if st["total_qty"] > 0 else 0.0,
            1,
        )
        avg_disc = round(
            (sum(st["discount_samples"]) / len(st["discount_samples"]))
            if st["discount_samples"]
            else 0.0,
            1,
        )
        avg_margin = round(
            (sum(st["margin_samples"]) / len(st["margin_samples"]))
            if st["margin_samples"]
            else 0.0,
            1,
        )
        rejection_pct = round(float(s.rejection_rate_pct or 0), 2)

        has_supplied_product = bool(st["product_costs"]) if product_id else (st["grn_count"] > 0)
        avg_net_cost = (
            round(sum(st["product_costs"]) / len(st["product_costs"]), 2)
            if st["product_costs"]
            else None
        )
        min_net_cost = round(min(st["product_costs"]), 2) if st["product_costs"] else None
        latest_net_cost = (
            round(st["product_last_rate"], 2) if st["product_last_rate"] is not None else None
        )
        product_bonus_pct = round(
            (st["product_free_qtys"] / st["product_qtys"] * 100.0)
            if st["product_qtys"] > 0
            else 0.0,
            1,
        )

        candidates.append({
            "supplier_id": sid,
            "supplier_name": s.name,
            "supplier_code": s.code,
            "credit_days": int(s.credit_days or 0),
            "rejection_rate_pct": rejection_pct,
            "grn_count": st["grn_count"],
            "distinct_products_count": len(st["distinct_products"]),
            "total_spend": round(st["total_spend"], 2),
            "avg_lead_days": avg_lead,
            "lead_source": lead_source,
            "avg_discount_pct": avg_disc,
            "free_scheme_pct": product_bonus_pct if product_id and has_supplied_product else bonus_pct,
            "avg_margin_pct": avg_margin,
            "last_grn_date": st["last_grn_date"],
            "has_supplied_product": has_supplied_product,
            "avg_net_cost": avg_net_cost,
            "min_net_cost": min_net_cost,
            "latest_net_cost": latest_net_cost,
            "ai_score": 0.0,
            "badges": [],
            "reason": "",
        })

    # Score & rank
    if product_id:
        cost_pool = [c["avg_net_cost"] for c in candidates if c["avg_net_cost"] and c["avg_net_cost"] > 0]
        min_cost_global = min(cost_pool) if cost_pool else None
        avg_cost_global = (sum(cost_pool) / len(cost_pool)) if cost_pool else None
    else:
        min_cost_global = None
        avg_cost_global = None

    lead_pool = [c["avg_lead_days"] for c in candidates if c["avg_lead_days"] is not None]
    min_lead_global = min(lead_pool) if lead_pool else None

    for c in candidates:
        # Speed score (0..100)
        if c["avg_lead_days"] is not None:
            speed_score = max(15.0, min(100.0, 100.0 - max(0.0, c["avg_lead_days"] - 1.0) * 11.0))
        else:
            speed_score = 45.0

        # Reliability + Credit score (0..100)
        rel_score = max(0.0, 92.0 - c["rejection_rate_pct"] * 5.0) + min(8.0, c["credit_days"] / 7.5)

        if product_id:
            if c["has_supplied_product"] and c["avg_net_cost"] and min_cost_global:
                cost_score = min(100.0, (min_cost_global / c["avg_net_cost"]) * 100.0)
                score = 0.50 * cost_score + 0.30 * speed_score + 0.20 * rel_score
            else:
                # Never supplied this exact product: rank below direct GRN matches
                score = 0.35 * (0.55 * speed_score + 0.45 * rel_score)
        else:
            savings_score = min(
                100.0,
                40.0 + c["avg_margin_pct"] * 1.4 + c["avg_discount_pct"] * 2.0 + c["free_scheme_pct"] * 2.5,
            )
            activity_bonus = min(10.0, c["grn_count"] * 2.0)
            score = min(100.0, 0.35 * savings_score + 0.35 * speed_score + 0.20 * rel_score + activity_bonus)

        c["ai_score"] = round(score, 1)

    candidates.sort(key=lambda x: (x["ai_score"], x["grn_count"]), reverse=True)

    # Identify winners & attach badges
    best_overall = candidates[0] if candidates else None
    if product_id:
        cost_candidates = [c for c in candidates if c["has_supplied_product"] and c["avg_net_cost"] is not None]
    else:
        cost_candidates = sorted(
            [c for c in candidates if c["grn_count"] > 0],
            key=lambda x: (x["avg_margin_pct"] + x["avg_discount_pct"] + x["free_scheme_pct"]),
            reverse=True,
        )

    lowest_cost_supplier = (
        min(cost_candidates, key=lambda x: x["avg_net_cost"])
        if product_id and cost_candidates
        else (cost_candidates[0] if cost_candidates else None)
    )

    lead_candidates = [c for c in candidates if c["avg_lead_days"] is not None]
    fastest_delivery_supplier = (
        min(lead_candidates, key=lambda x: x["avg_lead_days"]) if lead_candidates else None
    )

    for c in candidates:
        badges = []
        if best_overall and c["supplier_id"] == best_overall["supplier_id"]:
            badges.append("AI Best Pick")
        if lowest_cost_supplier and c["supplier_id"] == lowest_cost_supplier["supplier_id"]:
            badges.append("Lowest Net Cost" if product_id else "Best Margin & Schemes")
        if fastest_delivery_supplier and c["supplier_id"] == fastest_delivery_supplier["supplier_id"]:
            badges.append("Fastest Delivery")
        c["badges"] = badges

        reasons = []
        if product_id and c["avg_net_cost"] is not None:
            if avg_cost_global and avg_cost_global > c["avg_net_cost"]:
                save_pct = ((avg_cost_global - c["avg_net_cost"]) / avg_cost_global) * 100.0
                reasons.append(f"₹{c['avg_net_cost']:.2f}/unit ({save_pct:.1f}% below avg)")
            else:
                reasons.append(f"₹{c['avg_net_cost']:.2f}/unit net rate")
        elif c["avg_margin_pct"] > 0:
            reasons.append(f"{c['avg_margin_pct']:.1f}% avg margin")

        if c["avg_lead_days"] is not None:
            reasons.append(f"~{c['avg_lead_days']}d delivery")
        if c["free_scheme_pct"] > 0:
            reasons.append(f"{c['free_scheme_pct']}% free scheme")
        if c["credit_days"] > 0:
            reasons.append(f"{c['credit_days']}d credit")
        c["reason"] = " · ".join(reasons) if reasons else "Active supplier (no GRN history yet)"

    # Build concise AI Summary
    if best_overall and product_id and product_info and best_overall["has_supplied_product"]:
        lead_txt = f"{best_overall['avg_lead_days']} days" if best_overall["avg_lead_days"] is not None else "standard lead time"
        ai_summary = (
            f"Recommended supplier for {product_info['name']}: {best_overall['supplier_name']} "
            f"(AI Score {best_overall['ai_score']}/100) — ₹{best_overall['avg_net_cost']:.2f} effective net rate "
            f"with ~{lead_txt} delivery and {best_overall['credit_days']}d credit."
        )
    elif best_overall and best_overall["grn_count"] > 0:
        lead_txt = f"{best_overall['avg_lead_days']}d avg delivery" if best_overall["avg_lead_days"] is not None else "reliable fulfillment"
        ai_summary = (
            f"Top overall distributor from {len(grns)} GRN(s): {best_overall['supplier_name']} "
            f"(AI Score {best_overall['ai_score']}/100) with {lead_txt}, "
            f"{best_overall['avg_margin_pct']}% avg margin, and {best_overall['rejection_rate_pct']}% rejection rate."
        )
    else:
        ai_summary = (
            "Record more GRNs to unlock historical price-per-unit and PO-to-GRN lead-time benchmarks."
        )

    return {
        "product": product_info,
        "recommendations": candidates,
        "best_overall": best_overall,
        "lowest_cost_supplier": lowest_cost_supplier,
        "fastest_delivery_supplier": fastest_delivery_supplier,
        "total_grns_analyzed": len(grns),
        "ai_summary": ai_summary,
    }

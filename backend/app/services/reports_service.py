"""
Reports & Statutory GST Analytics Service.
Computes Sales, Profit Margins, Top Movers, HSN-wise GST for GSTR-1 / GSTR-3B,
and generates downloadable CSVs and system backups.
All financial metrics calculated using Decimal paise precision.
"""
import io
import csv
import json
from decimal import Decimal
from datetime import date, datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy import func, or_, and_

from app.models.base import db, utc_now
from app.models.sales import SalesInvoice, SalesInvoiceItem
from app.models.inventory import Product
from app.models.batch import Batch, StockMovement
from app.models.customer_rx import Customer, ControlledDrugRegister

class ReportsService:
    @classmethod
    def get_sales_analytics(
        cls,
        org_id: str,
        branch_id: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> Dict[str, Any]:
        """Aggregate sales revenue, tax, discount, profit margin, and payment mode breakdown."""
        if not from_date:
            from_date = date.today() - timedelta(days=30)
        if not to_date:
            to_date = date.today()

        q = SalesInvoice.query.filter(
            SalesInvoice.organization_id == org_id,
            SalesInvoice.status != "held",
            SalesInvoice.deleted_at.is_(None),
            SalesInvoice.invoice_date >= datetime.combine(from_date, datetime.min.time()),
            SalesInvoice.invoice_date <= datetime.combine(to_date, datetime.max.time()),
        )
        if branch_id:
            q = q.filter(SalesInvoice.branch_id == branch_id)

        invoices = q.all()

        total_sales = Decimal("0.00")
        total_tax = Decimal("0.00")
        total_discount = Decimal("0.00")
        total_cost = Decimal("0.00")
        payment_modes: Dict[str, Decimal] = {"cash": Decimal("0.00"), "upi": Decimal("0.00"), "card": Decimal("0.00"), "credit": Decimal("0.00"), "split": Decimal("0.00")}

        for inv in invoices:
            total_sales += inv.total_amount
            total_tax += inv.total_tax
            total_discount += inv.discount_amount
            mode = inv.payment_mode or "cash"
            payment_modes[mode] = payment_modes.get(mode, Decimal("0.00")) + inv.total_amount

            # Calculate cost of goods sold (COGS) from line items
            for item in inv.items:
                cost = (item.purchase_rate or Decimal("0.00")) * item.quantity
                total_cost += cost

        gross_profit = total_sales - total_tax - total_cost
        margin_pct = ((gross_profit / (total_sales - total_tax)) * Decimal("100.00")).quantize(Decimal("0.01")) if (total_sales - total_tax) > Decimal("0.00") else Decimal("0.00")

        return {
            "from_date": from_date.isoformat(),
            "to_date": to_date.isoformat(),
            "invoice_count": len(invoices),
            "total_sales": str(total_sales),
            "total_tax": str(total_tax),
            "total_discount": str(total_discount),
            "total_cogs": str(total_cost),
            "gross_profit": str(gross_profit),
            "margin_pct": str(margin_pct),
            "payment_modes": {k: str(v) for k, v in payment_modes.items()},
        }

    @classmethod
    def get_hsn_gst_summary(
        cls,
        org_id: str,
        branch_id: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> List[Dict[str, Any]]:
        """HSN-wise GST summary for statutory GSTR-1 Table 12 & GSTR-3B filing."""
        if not from_date:
            from_date = date.today().replace(day=1)
        if not to_date:
            to_date = date.today()

        q = (
            db.session.query(
                SalesInvoiceItem.hsn_code,
                SalesInvoiceItem.gst_rate,
                func.sum(SalesInvoiceItem.quantity).label("total_qty"),
                func.sum(SalesInvoiceItem.taxable_amount).label("total_taxable"),
                func.sum(SalesInvoiceItem.cgst_amount).label("total_cgst"),
                func.sum(SalesInvoiceItem.sgst_amount).label("total_sgst"),
                func.sum(SalesInvoiceItem.igst_amount).label("total_igst"),
                func.sum(SalesInvoiceItem.total_amount).label("total_value"),
            )
            .join(SalesInvoice, SalesInvoiceItem.invoice_id == SalesInvoice.id)
            .filter(
                SalesInvoice.organization_id == org_id,
                SalesInvoice.status != "held",
                SalesInvoice.deleted_at.is_(None),
                SalesInvoice.invoice_date >= datetime.combine(from_date, datetime.min.time()),
                SalesInvoice.invoice_date <= datetime.combine(to_date, datetime.max.time()),
            )
        )
        if branch_id:
            q = q.filter(SalesInvoice.branch_id == branch_id)

        rows = q.group_by(SalesInvoiceItem.hsn_code, SalesInvoiceItem.gst_rate).all()

        results = []
        for r in rows:
            results.append({
                "hsn_code": r.hsn_code or "Unspecified",
                "gst_rate": str(r.gst_rate or Decimal("12.00")),
                "total_qty": int(r.total_qty or 0),
                "total_taxable": str((r.total_taxable or Decimal("0.00")).quantize(Decimal("0.01"))),
                "total_cgst": str((r.total_cgst or Decimal("0.00")).quantize(Decimal("0.01"))),
                "total_sgst": str((r.total_sgst or Decimal("0.00")).quantize(Decimal("0.01"))),
                "total_igst": str((r.total_igst or Decimal("0.00")).quantize(Decimal("0.01"))),
                "total_tax": str(((r.total_cgst or Decimal("0.00")) + (r.total_sgst or Decimal("0.00"))).quantize(Decimal("0.01"))),
                "total_value": str((r.total_value or Decimal("0.00")).quantize(Decimal("0.01"))),
            })
        return results

    @classmethod
    def get_top_movers(cls, org_id: str, branch_id: Optional[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
        """Identify top-selling fast movers by volume and revenue."""
        q = (
            db.session.query(
                SalesInvoiceItem.product_name,
                func.sum(SalesInvoiceItem.quantity).label("total_sold"),
                func.sum(SalesInvoiceItem.total_amount).label("total_revenue"),
            )
            .join(SalesInvoice, SalesInvoiceItem.invoice_id == SalesInvoice.id)
            .filter(
                SalesInvoice.organization_id == org_id,
                SalesInvoice.status != "held",
                SalesInvoice.deleted_at.is_(None),
            )
        )
        if branch_id:
            q = q.filter(SalesInvoice.branch_id == branch_id)

        rows = q.group_by(SalesInvoiceItem.product_name).order_by(func.sum(SalesInvoiceItem.quantity).desc()).limit(limit).all()

        return [
            {
                "product_name": r.product_name,
                "total_sold": int(r.total_sold),
                "total_revenue": str(r.total_revenue.quantize(Decimal("0.01"))),
            }
            for r in rows
        ]

    @classmethod
    def get_dead_and_slow_stock(
        cls,
        org_id: str,
        branch_id: Optional[str] = None,
        lookback_days: int = 60,
        slow_threshold_units: int = 5,
    ) -> Dict[str, Any]:
        """
        Identify dead stock (0 units sold in lookback_days) and slow movers
        (1..slow_threshold_units sold in lookback_days) with capital tied up.
        """
        today = date.today()
        cutoff_dt = datetime.combine(today - timedelta(days=lookback_days), datetime.min.time())

        batch_q = (
            db.session.query(Batch, Product)
            .join(Product, Product.id == Batch.product_id)
            .filter(
                Batch.organization_id == org_id,
                Batch.quantity > 0,
                Batch.expiry_date > today,
            )
        )
        if branch_id:
            batch_q = batch_q.filter(Batch.branch_id == branch_id)

        stock_map: Dict[str, Dict[str, Any]] = {}
        for b, p in batch_q.all():
            pid = str(b.product_id)
            qty = int(b.quantity or 0)
            cost_rate = Decimal(str(b.purchase_rate or p.purchase_rate or b.mrp or p.mrp or 0))
            mrp_rate = Decimal(str(b.mrp or p.mrp or 0))
            if pid not in stock_map:
                stock_map[pid] = {
                    "product_id": pid,
                    "product_name": p.name,
                    "generic_name": p.generic_name,
                    "current_stock": 0,
                    "stock_value": Decimal("0.00"),
                    "mrp_value": Decimal("0.00"),
                    "earliest_expiry": b.expiry_date,
                    "batch_count": 0,
                }
            entry = stock_map[pid]
            entry["current_stock"] += qty
            entry["stock_value"] += cost_rate * qty
            entry["mrp_value"] += mrp_rate * qty
            entry["batch_count"] += 1
            if b.expiry_date and (entry["earliest_expiry"] is None or b.expiry_date < entry["earliest_expiry"]):
                entry["earliest_expiry"] = b.expiry_date

        # Sales in lookback window
        window_q = (
            db.session.query(
                SalesInvoiceItem.product_id,
                func.sum(SalesInvoiceItem.quantity).label("sold_qty"),
            )
            .join(SalesInvoice, SalesInvoiceItem.invoice_id == SalesInvoice.id)
            .filter(
                SalesInvoice.organization_id == org_id,
                SalesInvoice.status != "held",
                SalesInvoice.deleted_at.is_(None),
                SalesInvoice.invoice_date >= cutoff_dt,
            )
        )
        if branch_id:
            window_q = window_q.filter(SalesInvoice.branch_id == branch_id)

        sold_in_window: Dict[str, int] = {
            str(r.product_id): int(r.sold_qty or 0)
            for r in window_q.group_by(SalesInvoiceItem.product_id).all()
            if r.product_id
        }

        # Last sold date across all time
        last_sold_q = (
            db.session.query(
                SalesInvoiceItem.product_id,
                func.max(SalesInvoice.invoice_date).label("last_sold"),
            )
            .join(SalesInvoice, SalesInvoiceItem.invoice_id == SalesInvoice.id)
            .filter(
                SalesInvoice.organization_id == org_id,
                SalesInvoice.status != "held",
                SalesInvoice.deleted_at.is_(None),
            )
        )
        if branch_id:
            last_sold_q = last_sold_q.filter(SalesInvoice.branch_id == branch_id)

        last_sold_map: Dict[str, date] = {}
        for r in last_sold_q.group_by(SalesInvoiceItem.product_id).all():
            if r.product_id and r.last_sold:
                last_sold_map[str(r.product_id)] = (
                    r.last_sold.date() if isinstance(r.last_sold, datetime) else r.last_sold
                )

        items: List[Dict[str, Any]] = []
        dead_count = 0
        slow_count = 0
        dead_val = Decimal("0.00")
        slow_val = Decimal("0.00")

        for pid, info in stock_map.items():
            units_sold = sold_in_window.get(pid, 0)
            if units_sold > slow_threshold_units:
                continue

            classification = "dead_stock" if units_sold == 0 else "slow_mover"
            last_dt = last_sold_map.get(pid)
            days_since_sale = (today - last_dt).days if last_dt else None
            exp_dt = info["earliest_expiry"]
            days_to_exp = (exp_dt - today).days if exp_dt else None

            if classification == "dead_stock":
                dead_count += 1
                dead_val += info["stock_value"]
                if days_to_exp is not None and days_to_exp <= 90:
                    action = "Return to supplier or transfer to high-demand branch"
                else:
                    action = "Run bundle / promotional discount or pause reorders"
            else:
                slow_count += 1
                slow_val += info["stock_value"]
                action = "Reduce reorder quantity and monitor sell-through"

            items.append({
                "product_id": pid,
                "product_name": info["product_name"],
                "generic_name": info["generic_name"],
                "classification": classification,
                "current_stock": info["current_stock"],
                "batch_count": info["batch_count"],
                "units_sold": units_sold,
                "last_sold_date": last_dt.isoformat() if last_dt else None,
                "days_since_last_sale": days_since_sale,
                "earliest_expiry": exp_dt.isoformat() if exp_dt else None,
                "days_to_expiry": days_to_exp,
                "stock_value": str(info["stock_value"].quantize(Decimal("0.01"))),
                "mrp_value": str(info["mrp_value"].quantize(Decimal("0.01"))),
                "recommended_action": action,
            })

        items.sort(key=lambda x: Decimal(x["stock_value"]), reverse=True)
        total_tied = (dead_val + slow_val).quantize(Decimal("0.01"))

        return {
            "lookback_days": lookback_days,
            "slow_threshold_units": slow_threshold_units,
            "summary": {
                "dead_stock_count": dead_count,
                "slow_mover_count": slow_count,
                "dead_stock_value": str(dead_val.quantize(Decimal("0.01"))),
                "slow_mover_value": str(slow_val.quantize(Decimal("0.01"))),
                "total_tied_up_capital": str(total_tied),
            },
            "items": items,
        }

    @classmethod
    def export_sales_csv(
        cls,
        org_id: str,
        branch_id: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> str:
        """Generate formatted CSV string for sales register export."""
        if not from_date:
            from_date = date.today() - timedelta(days=30)
        if not to_date:
            to_date = date.today()

        q = SalesInvoice.query.filter(
            SalesInvoice.organization_id == org_id,
            SalesInvoice.status != "held",
            SalesInvoice.deleted_at.is_(None),
            SalesInvoice.invoice_date >= datetime.combine(from_date, datetime.min.time()),
            SalesInvoice.invoice_date <= datetime.combine(to_date, datetime.max.time()),
        )
        if branch_id:
            q = q.filter(SalesInvoice.branch_id == branch_id)

        invoices = q.order_by(SalesInvoice.invoice_date.asc()).all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Invoice Number", "Date", "Customer Name", "Phone", "Doctor",
            "Payment Mode", "Taxable Amount (Rs)", "CGST (Rs)", "SGST (Rs)",
            "Total Tax (Rs)", "Discount (Rs)", "Grand Total (Rs)"
        ])

        for inv in invoices:
            writer.writerow([
                inv.invoice_number,
                inv.invoice_date.strftime("%Y-%m-%d %H:%M"),
                inv.customer_name,
                inv.customer_phone or "",
                inv.doctor_name or "",
                inv.payment_mode.upper(),
                str(inv.taxable_amount),
                str(inv.cgst_amount),
                str(inv.sgst_amount),
                str(inv.total_tax),
                str(inv.discount_amount),
                str(inv.total_amount),
            ])

        return output.getvalue()

    @classmethod
    def export_all_data(cls, org_id: str) -> Dict[str, Any]:
        """Owner-only complete system backup export (products, batches, customers, invoices)."""
        products = Product.query.filter_by(organization_id=org_id, deleted_at=None).all()
        batches = Batch.query.filter_by(organization_id=org_id, deleted_at=None).all()
        customers = Customer.query.filter_by(organization_id=org_id, deleted_at=None).all()
        invoices = SalesInvoice.query.filter_by(organization_id=org_id, deleted_at=None).limit(1000).all()

        return {
            "organization_id": org_id,
            "exported_at": utc_now().isoformat(),
            "products_count": len(products),
            "batches_count": len(batches),
            "customers_count": len(customers),
            "invoices_count": len(invoices),
            "products": [p.to_dict() for p in products],
            "batches": [b.to_dict() for b in batches],
            "customers": [c.to_dict() for c in customers],
            "invoices": [i.to_dict(include_items=True) for i in invoices],
        }


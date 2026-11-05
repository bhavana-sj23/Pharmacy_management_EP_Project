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

from app.models.base import db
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


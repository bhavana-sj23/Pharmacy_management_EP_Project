"""
Sales, POS Invoicing, Payments, and Cash Register Session Models.
All financial amounts use Numeric(12, 2) / Decimal.
"""
from decimal import Decimal
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Date, DateTime, ForeignKey, Index
from app.models.base import db, BaseModel, generate_uuid, utc_now

class SalesInvoice(BaseModel):
    """
    Sales Tax Invoice issued at POS counter.
    Sequential numbering per branch per Indian financial year (e.g., INV-MAIN-2526-0001).
    """
    __tablename__ = "sales_invoices"

    invoice_number = Column(String(60), nullable=False, unique=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_id = Column(String(36), nullable=True, index=True)
    customer_name = Column(String(150), default="Walk-in Customer", nullable=False)
    customer_phone = Column(String(20), nullable=True, index=True)

    doctor_id = Column(String(36), nullable=True)
    doctor_name = Column(String(150), nullable=True)

    invoice_date = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    # Monetary breakdown
    subtotal = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)           # Gross total before item discounts
    discount_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)    # Overall / extra discount
    discount_pct = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    taxable_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)     # Base amount for GST

    cgst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    sgst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    igst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    total_tax = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)

    rounding_adjustment = Column(Numeric(6, 2), default=Decimal("0.00"), nullable=False) # Round off paise to nearest rupee
    total_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)        # Net payable

    # Payment details
    payment_mode = Column(String(30), default="cash", nullable=False)                     # 'cash', 'upi', 'card', 'credit', 'split'
    payment_status = Column(String(30), default="paid", nullable=False)                   # 'paid', 'partial', 'unpaid'
    paid_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    balance_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)

    status = Column(String(30), default="completed", nullable=False, index=True)          # 'completed', 'held', 'cancelled', 'returned'
    is_return = Column(Boolean, default=False, nullable=False)                            # True if this is a credit note / sales return
    original_invoice_id = Column(String(36), ForeignKey("sales_invoices.id", ondelete="SET NULL"), nullable=True)

    notes = Column(Text, nullable=True)
    cash_register_session_id = Column(String(36), ForeignKey("cash_register_sessions.id", ondelete="SET NULL"), nullable=True)

    items = db.relationship(
        "SalesInvoiceItem",
        backref="invoice",
        lazy="joined",
        primaryjoin="SalesInvoice.id == SalesInvoiceItem.invoice_id",
        cascade="all, delete-orphan",
    )
    payments = db.relationship(
        "Payment",
        backref="invoice",
        lazy="joined",
        primaryjoin="SalesInvoice.id == Payment.invoice_id",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("ix_sales_inv_org_date", "organization_id", "invoice_date"),
        Index("ix_sales_inv_org_branch", "organization_id", "branch_id"),
    )

    def to_dict(self, include_items=True):
        d = super().to_dict()
        d.update({
            "invoice_number": self.invoice_number,
            "user_id": self.user_id,
            "customer_id": self.customer_id,
            "customer_name": self.customer_name,
            "customer_phone": self.customer_phone,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor_name,
            "invoice_date": self.invoice_date.isoformat() if self.invoice_date else None,
            "subtotal": str(self.subtotal),
            "discount_amount": str(self.discount_amount),
            "discount_pct": str(self.discount_pct),
            "taxable_amount": str(self.taxable_amount),
            "cgst_amount": str(self.cgst_amount),
            "sgst_amount": str(self.sgst_amount),
            "igst_amount": str(self.igst_amount),
            "total_tax": str(self.total_tax),
            "rounding_adjustment": str(self.rounding_adjustment),
            "total_amount": str(self.total_amount),
            "payment_mode": self.payment_mode,
            "payment_status": self.payment_status,
            "paid_amount": str(self.paid_amount),
            "balance_amount": str(self.balance_amount),
            "status": self.status,
            "is_return": self.is_return,
            "original_invoice_id": self.original_invoice_id,
            "notes": self.notes,
            "cash_register_session_id": self.cash_register_session_id,
        })
        if include_items:
            d["items"] = [item.to_dict() for item in self.items]
            d["payments"] = [p.to_dict() for p in self.payments]
        return d


class SalesInvoiceItem(db.Model):
    """Line item on a sales bill with tax breakdown and batch deduction reference."""
    __tablename__ = "sales_invoice_items"

    id = Column(String(36), primary_key=True)
    invoice_id = Column(String(36), ForeignKey("sales_invoices.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="SET NULL"), nullable=True, index=True)

    product_name = Column(String(255), nullable=False)
    batch_number = Column(String(100), nullable=True)
    expiry_date = Column(Date, nullable=True)

    quantity = Column(Integer, nullable=False)
    free_quantity = Column(Integer, default=0, nullable=False)
    unit = Column(String(30), default="Nos", nullable=False)

    unit_price = Column(Numeric(12, 2), nullable=False)          # Selling rate per unit (excl/incl tax)
    mrp = Column(Numeric(12, 2), nullable=False)                 # Maximum Retail Price printed on batch
    purchase_rate = Column(Numeric(12, 2), nullable=True)        # Cost price for margin calculation

    discount_pct = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    discount_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    taxable_amount = Column(Numeric(12, 2), nullable=False)      # After item discount

    hsn_code = Column(String(20), nullable=True)
    gst_rate = Column(Numeric(5, 2), default=Decimal("12.00"), nullable=False)
    cgst_rate = Column(Numeric(5, 2), default=Decimal("6.00"), nullable=False)
    cgst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    sgst_rate = Column(Numeric(5, 2), default=Decimal("6.00"), nullable=False)
    sgst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    igst_rate = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    igst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)

    total_amount = Column(Numeric(12, 2), nullable=False)        # Line total = taxable + tax

    def to_dict(self):
        return {
            "id": self.id,
            "invoice_id": self.invoice_id,
            "product_id": self.product_id,
            "batch_id": self.batch_id,
            "product_name": self.product_name,
            "batch_number": self.batch_number,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "quantity": self.quantity,
            "free_quantity": self.free_quantity,
            "unit": self.unit,
            "unit_price": str(self.unit_price),
            "mrp": str(self.mrp),
            "purchase_rate": str(self.purchase_rate) if self.purchase_rate else None,
            "discount_pct": str(self.discount_pct),
            "discount_amount": str(self.discount_amount),
            "taxable_amount": str(self.taxable_amount),
            "hsn_code": self.hsn_code,
            "gst_rate": str(self.gst_rate),
            "cgst_rate": str(self.cgst_rate),
            "cgst_amount": str(self.cgst_amount),
            "sgst_rate": str(self.sgst_rate),
            "sgst_amount": str(self.sgst_amount),
            "igst_rate": str(self.igst_rate),
            "igst_amount": str(self.igst_amount),
            "total_amount": str(self.total_amount),
        }


class Payment(db.Model):
    """Payment transaction against an invoice (supports cash, card, upi, split payments)."""
    __tablename__ = "payments"

    id = Column(String(36), primary_key=True)
    invoice_id = Column(String(36), ForeignKey("sales_invoices.id", ondelete="CASCADE"), nullable=False, index=True)
    payment_mode = Column(String(30), nullable=False)            # 'cash', 'upi', 'card', 'credit'
    amount = Column(Numeric(12, 2), nullable=False)
    reference_number = Column(String(100), nullable=True)        # UPI UTR or Card Auth Code
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "invoice_id": self.invoice_id,
            "payment_mode": self.payment_mode,
            "amount": str(self.amount),
            "reference_number": self.reference_number,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class CashRegisterSession(BaseModel):
    """
    Daybook / Cash register session opened by cashier at start of shift and closed at end.
    Reconciles expected cash vs actual physical counted cash.
    """
    __tablename__ = "cash_register_sessions"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    opened_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    closed_at = Column(DateTime(timezone=True), nullable=True)

    opening_balance = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    closing_balance = Column(Numeric(12, 2), nullable=True)           # Actual counted cash
    expected_closing_balance = Column(Numeric(12, 2), nullable=True)  # Opening + Cash sales + Cash In - Cash Out

    cash_sales = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    upi_sales = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    card_sales = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    credit_sales = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)

    cash_in = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)   # Petty cash additions
    cash_out = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)  # Counter expenses / supplier payouts

    discrepancy = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False) # closing_balance - expected
    status = Column(String(20), default="open", nullable=False, index=True)        # 'open', 'closed'
    notes = Column(Text, nullable=True)

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "user_id": self.user_id,
            "opened_at": self.opened_at.isoformat() if self.opened_at else None,
            "closed_at": self.closed_at.isoformat() if self.closed_at else None,
            "opening_balance": str(self.opening_balance),
            "closing_balance": str(self.closing_balance) if self.closing_balance is not None else None,
            "expected_closing_balance": str(self.expected_closing_balance) if self.expected_closing_balance is not None else None,
            "cash_sales": str(self.cash_sales),
            "upi_sales": str(self.upi_sales),
            "card_sales": str(self.card_sales),
            "credit_sales": str(self.credit_sales),
            "cash_in": str(self.cash_in),
            "cash_out": str(self.cash_out),
            "discrepancy": str(self.discrepancy),
            "status": self.status,
            "notes": self.notes,
        })
        return d


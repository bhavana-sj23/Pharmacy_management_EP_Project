from decimal import Decimal
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Date, DateTime, ForeignKey, Index
from app.models.base import db, BaseModel, utc_now

class Supplier(BaseModel):
    """Supplier/Distributor/Pharma company supplying medicines and general goods."""
    __tablename__ = "suppliers"

    name = Column(String(255), nullable=False, index=True)
    code = Column(String(30), nullable=True)           # Internal supplier code
    contact_person = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)
    gstin = Column(String(15), nullable=True)
    dl_number = Column(String(100), nullable=True)     # Drug licence of supplier/distributor
    pan_number = Column(String(10), nullable=True)

    # Payment & Credit Terms
    credit_days = Column(Integer, default=30, nullable=False)    # Net payment terms in days
    credit_limit = Column(Numeric(12, 2), nullable=True)         # Maximum credit allowed
    outstanding_balance = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)

    # Performance metrics
    avg_delivery_days = Column(Numeric(5, 1), nullable=True)
    rejection_rate_pct = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    batches = db.relationship("Batch", backref="supplier", lazy="dynamic", primaryjoin="Supplier.id == Batch.supplier_id")
    purchase_orders = db.relationship("PurchaseOrder", backref="supplier", lazy="dynamic", primaryjoin="Supplier.id == PurchaseOrder.supplier_id")
    grns = db.relationship("GRN", backref="supplier", lazy="dynamic", primaryjoin="Supplier.id == GRN.supplier_id")

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "name": self.name,
            "code": self.code,
            "contact_person": self.contact_person,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "city": self.city,
            "state": self.state,
            "pincode": self.pincode,
            "gstin": self.gstin,
            "dl_number": self.dl_number,
            "pan_number": self.pan_number,
            "credit_days": self.credit_days,
            "credit_limit": str(self.credit_limit) if self.credit_limit else None,
            "outstanding_balance": str(self.outstanding_balance),
            "avg_delivery_days": str(self.avg_delivery_days) if self.avg_delivery_days else None,
            "rejection_rate_pct": str(self.rejection_rate_pct),
            "is_active": self.is_active,
        })
        return d


class PurchaseOrder(BaseModel):
    """
    Purchase Order sent to a supplier requesting supply of goods.
    Status transitions: draft -> confirmed -> partial -> received -> closed / cancelled
    """
    __tablename__ = "purchase_orders"

    po_number = Column(String(50), nullable=False, unique=True, index=True)
    supplier_id = Column(String(36), ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), nullable=True)   # Staff who created the PO
    order_date = Column(Date, nullable=False)
    expected_delivery_date = Column(Date, nullable=True)
    status = Column(String(30), default="draft", nullable=False, index=True)
    # status: draft, confirmed, partial, received, cancelled

    subtotal = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    gst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    total_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    notes = Column(Text, nullable=True)

    items = db.relationship(
        "PurchaseOrderItem",
        backref="purchase_order",
        lazy="joined",
        primaryjoin="PurchaseOrder.id == PurchaseOrderItem.purchase_order_id",
        cascade="all, delete-orphan",
    )
    grns = db.relationship(
        "GRN",
        backref="purchase_order",
        lazy="dynamic",
        primaryjoin="PurchaseOrder.id == GRN.purchase_order_id",
    )

    def to_dict(self, include_items=True):
        d = super().to_dict()
        d.update({
            "po_number": self.po_number,
            "supplier_id": self.supplier_id,
            "user_id": self.user_id,
            "order_date": self.order_date.isoformat() if self.order_date else None,
            "expected_delivery_date": self.expected_delivery_date.isoformat() if self.expected_delivery_date else None,
            "status": self.status,
            "subtotal": str(self.subtotal),
            "gst_amount": str(self.gst_amount),
            "total_amount": str(self.total_amount),
            "notes": self.notes,
        })
        if include_items:
            d["items"] = [i.to_dict() for i in self.items]
        return d


class PurchaseOrderItem(db.Model):
    """A line item on a Purchase Order."""
    __tablename__ = "purchase_order_items"

    id = Column(String(36), primary_key=True)
    purchase_order_id = Column(String(36), ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)

    quantity_ordered = Column(Integer, nullable=False)
    quantity_received = Column(Integer, default=0, nullable=False)
    unit_rate = Column(Numeric(12, 2), nullable=False)               # Expected purchase price per unit
    free_quantity = Column(Integer, default=0, nullable=False)       # Scheme qty (e.g., 10+1)
    discount_pct = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    gst_rate = Column(Numeric(5, 2), default=Decimal("12.00"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "purchase_order_id": self.purchase_order_id,
            "product_id": self.product_id,
            "quantity_ordered": self.quantity_ordered,
            "quantity_received": self.quantity_received,
            "unit_rate": str(self.unit_rate),
            "free_quantity": self.free_quantity,
            "discount_pct": str(self.discount_pct),
            "gst_rate": str(self.gst_rate),
            "amount": str(self.amount),
        }


class GRN(BaseModel):
    """
    Goods Receipt Note - records actual goods received from supplier against a PO or ad-hoc.
    Each GRN creates corresponding Batch records and StockMovement entries.
    """
    __tablename__ = "grns"

    grn_number = Column(String(50), nullable=False, unique=True, index=True)
    purchase_order_id = Column(String(36), ForeignKey("purchase_orders.id", ondelete="SET NULL"), nullable=True, index=True)
    supplier_id = Column(String(36), ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), nullable=True)    # Staff who received the goods

    receipt_date = Column(Date, nullable=False)
    invoice_number = Column(String(100), nullable=True)  # Supplier's tax invoice number
    invoice_date = Column(Date, nullable=True)

    subtotal = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    gst_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    discount_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    total_amount = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    status = Column(String(30), default="draft", nullable=False)
    # status: draft, confirmed, posted (stock updated)

    notes = Column(Text, nullable=True)

    items = db.relationship(
        "GRNItem",
        backref="grn",
        lazy="joined",
        primaryjoin="GRN.id == GRNItem.grn_id",
        cascade="all, delete-orphan",
    )

    def to_dict(self, include_items=True):
        d = super().to_dict()
        d.update({
            "grn_number": self.grn_number,
            "purchase_order_id": self.purchase_order_id,
            "supplier_id": self.supplier_id,
            "user_id": self.user_id,
            "receipt_date": self.receipt_date.isoformat() if self.receipt_date else None,
            "invoice_number": self.invoice_number,
            "invoice_date": self.invoice_date.isoformat() if self.invoice_date else None,
            "subtotal": str(self.subtotal),
            "gst_amount": str(self.gst_amount),
            "discount_amount": str(self.discount_amount),
            "total_amount": str(self.total_amount),
            "status": self.status,
            "notes": self.notes,
        })
        if include_items:
            d["items"] = [i.to_dict() for i in self.items]
        return d


class GRNItem(db.Model):
    """
    A single line on a GRN. On posting, creates a Batch record and StockMovement.
    """
    __tablename__ = "grn_items"

    id = Column(String(36), primary_key=True)
    grn_id = Column(String(36), ForeignKey("grns.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="SET NULL"), nullable=True)

    batch_number = Column(String(100), nullable=False)
    mfg_date = Column(Date, nullable=True)
    expiry_date = Column(Date, nullable=True)
    quantity_received = Column(Integer, nullable=False)
    free_quantity = Column(Integer, default=0, nullable=False)        # Bonus/scheme units
    unit_rate = Column(Numeric(12, 2), nullable=False)                # Purchase price per unit
    mrp = Column(Numeric(12, 2), nullable=False)                      # MRP printed on batch
    discount_pct = Column(Numeric(5, 2), default=Decimal("0.00"), nullable=False)
    gst_rate = Column(Numeric(5, 2), default=Decimal("12.00"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)                   # Line total after discount, before GST

    def to_dict(self):
        return {
            "id": self.id,
            "grn_id": self.grn_id,
            "product_id": self.product_id,
            "batch_id": self.batch_id,
            "batch_number": self.batch_number,
            "mfg_date": self.mfg_date.isoformat() if self.mfg_date else None,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "quantity_received": self.quantity_received,
            "free_quantity": self.free_quantity,
            "unit_rate": str(self.unit_rate),
            "mrp": str(self.mrp),
            "discount_pct": str(self.discount_pct),
            "gst_rate": str(self.gst_rate),
            "amount": str(self.amount),
        }


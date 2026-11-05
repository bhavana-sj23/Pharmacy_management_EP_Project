from decimal import Decimal
from datetime import date, datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Date, DateTime, Index, ForeignKey, CheckConstraint
from app.models.base import db, BaseModel, generate_uuid, utc_now

class Batch(BaseModel):
    """
    A physical batch of a medicine or general item received from a supplier.
    FEFO (First-Expiry-First-Out) billing logic always picks the earliest expiring batch.
    """
    __tablename__ = "batches"

    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id = Column(String(36), ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True)

    batch_number = Column(String(100), nullable=False)
    mfg_date = Column(Date, nullable=True)                              # Manufacturing date
    expiry_date = Column(Date, nullable=True, index=True)               # Expiry date (NULL for non-expiry items)
    mrp = Column(Numeric(12, 2), nullable=False)                        # MRP printed on this batch label
    ptr = Column(Numeric(12, 2), nullable=True)                         # Price to retailer for this batch
    pts = Column(Numeric(12, 2), nullable=True)                         # Price to stockist for this batch
    purchase_rate = Column(Numeric(12, 2), nullable=True)               # Actual purchase cost per unit
    quantity = Column(Integer, default=0, nullable=False)               # Current on-hand qty
    quantity_received = Column(Integer, default=0, nullable=False)      # Original qty from GRN
    quantity_reserved = Column(Integer, default=0, nullable=False)      # Qty held in open carts
    barcode = Column(String(100), nullable=True, index=True)            # Batch-specific barcode if different
    location = Column(String(100), nullable=True)                       # Physical shelf/rack location

    # For general store items, is_expired is never triggered
    is_blocked = Column(Boolean, default=False, nullable=False)         # Manually blocked (quarantine, recall)

    stock_movements = db.relationship(
        "StockMovement",
        backref="batch",
        lazy="dynamic",
        primaryjoin="Batch.id == StockMovement.batch_id",
    )

    __table_args__ = (
        Index("ix_batches_product_expiry", "product_id", "expiry_date"),
        Index("ix_batches_org_branch", "organization_id", "branch_id"),
        CheckConstraint("quantity >= 0", name="ck_batch_qty_nonneg"),
    )

    @property
    def is_expired(self):
        if not self.expiry_date:
            return False
        return date.today() > self.expiry_date

    @property
    def days_to_expiry(self):
        if not self.expiry_date:
            return None
        return (self.expiry_date - date.today()).days

    @property
    def available_qty(self):
        return max(0, self.quantity - self.quantity_reserved)

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "product_id": self.product_id,
            "supplier_id": self.supplier_id,
            "batch_number": self.batch_number,
            "mfg_date": self.mfg_date.isoformat() if self.mfg_date else None,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "mrp": str(self.mrp),
            "ptr": str(self.ptr) if self.ptr else None,
            "pts": str(self.pts) if self.pts else None,
            "purchase_rate": str(self.purchase_rate) if self.purchase_rate else None,
            "quantity": self.quantity,
            "quantity_received": self.quantity_received,
            "quantity_reserved": self.quantity_reserved,
            "available_qty": self.available_qty,
            "barcode": self.barcode,
            "location": self.location,
            "is_blocked": self.is_blocked,
            "is_expired": self.is_expired,
            "days_to_expiry": self.days_to_expiry,
        })
        return d


class StockMovement(BaseModel):
    """
    Immutable ledger of every stock change: sales, purchases, adjustments, returns, transfers.
    Each row represents a delta (positive=in, negative=out).
    """
    __tablename__ = "stock_movements"

    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), nullable=True, index=True)
    user_id = Column(String(36), nullable=True, index=True)

    # Type of movement: 'sale', 'purchase', 'adjustment', 'return', 'transfer_in', 'transfer_out', 'opening_stock', 'damage', 'expiry_write_off'
    movement_type = Column(String(30), nullable=False, index=True)
    # Delta: positive for stock-in, negative for stock-out
    quantity_delta = Column(Integer, nullable=False)
    quantity_before = Column(Integer, nullable=False)
    quantity_after = Column(Integer, nullable=False)

    # Optional references
    reference_type = Column(String(30), nullable=True)  # 'sale', 'grn', 'adjustment', 'transfer'
    reference_id = Column(String(36), nullable=True, index=True)
    reason = Column(Text, nullable=True)
    unit_cost = Column(Numeric(12, 2), nullable=True)

    __table_args__ = (
        Index("ix_stock_mov_org_product", "organization_id", "product_id"),
    )

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "product_id": self.product_id,
            "batch_id": self.batch_id,
            "user_id": self.user_id,
            "movement_type": self.movement_type,
            "quantity_delta": self.quantity_delta,
            "quantity_before": self.quantity_before,
            "quantity_after": self.quantity_after,
            "reference_type": self.reference_type,
            "reference_id": self.reference_id,
            "reason": self.reason,
            "unit_cost": str(self.unit_cost) if self.unit_cost else None,
        })
        return d


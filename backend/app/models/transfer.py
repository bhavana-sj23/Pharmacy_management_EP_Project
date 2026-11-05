"""
Inter-Branch Stock Transfer & Offline Sync Models.
Supports multi-branch logistics, in-transit status tracking, and offline synchronization outbox.
"""
from decimal import Decimal
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Date, DateTime, ForeignKey, Index
from app.models.base import db, BaseModel, generate_uuid, utc_now

class StockTransfer(BaseModel):
    """
    Inter-branch transfer of batches between pharmacy branches.
    Transitions: draft -> dispatched (in_transit) -> received / cancelled
    """
    __tablename__ = "stock_transfers"

    transfer_number = Column(String(60), nullable=False, unique=True, index=True)
    source_branch_id = Column(String(36), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False, index=True)
    destination_branch_id = Column(String(36), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False, index=True)

    status = Column(String(30), default="draft", nullable=False, index=True)
    # status: 'draft', 'dispatched' (in-transit), 'received', 'cancelled'

    dispatched_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    dispatched_at = Column(DateTime(timezone=True), nullable=True)

    received_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    received_at = Column(DateTime(timezone=True), nullable=True)

    notes = Column(Text, nullable=True)

    items = db.relationship(
        "StockTransferItem",
        backref="transfer",
        lazy="joined",
        primaryjoin="StockTransfer.id == StockTransferItem.transfer_id",
        cascade="all, delete-orphan",
    )

    def to_dict(self, include_items=True):
        d = super().to_dict()
        d.update({
            "transfer_number": self.transfer_number,
            "source_branch_id": self.source_branch_id,
            "destination_branch_id": self.destination_branch_id,
            "status": self.status,
            "dispatched_by_user_id": self.dispatched_by_user_id,
            "dispatched_at": self.dispatched_at.isoformat() if self.dispatched_at else None,
            "received_by_user_id": self.received_by_user_id,
            "received_at": self.received_at.isoformat() if self.received_at else None,
            "notes": self.notes,
        })
        if include_items:
            d["items"] = [i.to_dict() for i in self.items]
        return d


class StockTransferItem(db.Model):
    """Line item on an inter-branch stock transfer."""
    __tablename__ = "stock_transfer_items"

    id = Column(String(36), primary_key=True)
    transfer_id = Column(String(36), ForeignKey("stock_transfers.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    source_batch_id = Column(String(36), ForeignKey("batches.id", ondelete="SET NULL"), nullable=True)

    batch_number = Column(String(100), nullable=False)
    expiry_date = Column(Date, nullable=True)
    mrp = Column(Numeric(12, 2), nullable=False)
    purchase_rate = Column(Numeric(12, 2), nullable=True)

    quantity_dispatched = Column(Integer, nullable=False)
    quantity_received = Column(Integer, default=0, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "transfer_id": self.transfer_id,
            "product_id": self.product_id,
            "source_batch_id": self.source_batch_id,
            "batch_number": self.batch_number,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "mrp": str(self.mrp),
            "purchase_rate": str(self.purchase_rate) if self.purchase_rate else None,
            "quantity_dispatched": self.quantity_dispatched,
            "quantity_received": self.quantity_received,
        }


class SyncOutbox(BaseModel):
    """
    Offline sync queue: stores transactions made offline in IndexedDB to replay and resolve version conflicts.
    """
    __tablename__ = "sync_outbox"

    entity_type = Column(String(50), nullable=False, index=True) # 'sales_invoice', 'customer', 'stock_adjustment'
    entity_id = Column(String(36), nullable=False, index=True)
    action = Column(String(20), nullable=False)                  # 'create', 'update', 'delete'
    payload = Column(Text, nullable=False)                       # JSON serialized
    client_version = Column(Integer, default=1, nullable=False)
    server_version = Column(Integer, default=1, nullable=False)
    status = Column(String(20), default="pending", nullable=False, index=True) # 'pending', 'synced', 'conflict'
    error_message = Column(Text, nullable=True)

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "action": self.action,
            "payload": self.payload,
            "client_version": self.client_version,
            "server_version": self.server_version,
            "status": self.status,
            "error_message": self.error_message,
        })
        return d


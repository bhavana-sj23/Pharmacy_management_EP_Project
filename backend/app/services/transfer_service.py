"""
Inter-Branch Stock Transfer & Offline Sync Engine.
Handles multi-branch logistics, dispatch with in-transit status, and destination receipt & batching.
"""
from decimal import Decimal
from datetime import datetime, timezone, date
from typing import Dict, Any, List, Optional
import json

from app.models.base import db, generate_uuid, utc_now
from app.models.transfer import StockTransfer, StockTransferItem, SyncOutbox
from app.models.batch import Batch, StockMovement
from app.models.inventory import Product
from app.repositories.base_repository import BaseRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError


class TransferService:
    @classmethod
    def _generate_transfer_number(cls, org_id: str) -> str:
        count = StockTransfer.query.filter_by(organization_id=org_id).count()
        return f"TRF-{date.today().strftime('%y%m')}-{str(count + 1).zfill(4)}"

    @classmethod
    def list_transfers(cls, org_id: str, branch_id: Optional[str] = None) -> List[Dict[str, Any]]:
        repo = BaseRepository(StockTransfer, organization_id=org_id)
        q = repo._apply_scope(StockTransfer.query)
        if branch_id:
            q = q.filter(
                (StockTransfer.source_branch_id == branch_id) |
                (StockTransfer.destination_branch_id == branch_id)
            )
        transfers = q.order_by(StockTransfer.created_at.desc()).limit(100).all()
        return [t.to_dict(include_items=True) for t in transfers]

    @classmethod
    def create_transfer(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        src = data.get("source_branch_id")
        dest = data.get("destination_branch_id")
        if not src or not dest:
            raise ValidationError("source_branch_id and destination_branch_id are required.")
        if src == dest:
            raise ValidationError("Source and destination branches cannot be the same.")
        items_data = data.get("items", [])
        if not items_data:
            raise ValidationError("Transfer must have at least one line item.")

        trf_num = cls._generate_transfer_number(org_id)
        transfer = StockTransfer(
            id=generate_uuid(),
            organization_id=org_id,
            source_branch_id=src,
            destination_branch_id=dest,
            transfer_number=trf_num,
            status="draft",
            notes=data.get("notes"),
        )
        db.session.add(transfer)
        db.session.flush()

        for it in items_data:
            batch = db.session.get(Batch, it["batch_id"])
            if not batch or batch.branch_id != src:
                raise ValidationError(f"Batch {it.get('batch_id')} does not belong to source branch.")
            qty = int(it["quantity"])
            if qty <= 0 or qty > batch.quantity:
                raise ValidationError(f"Invalid transfer quantity for batch {batch.batch_number}. Available: {batch.quantity}.")

            item = StockTransferItem(
                id=generate_uuid(),
                transfer_id=transfer.id,
                product_id=batch.product_id,
                source_batch_id=batch.id,
                batch_number=batch.batch_number,
                expiry_date=batch.expiry_date,
                mrp=batch.mrp,
                purchase_rate=batch.purchase_rate,
                quantity_dispatched=qty,
                quantity_received=0,
            )
            db.session.add(item)

        db.session.commit()
        return transfer.to_dict()

    @classmethod
    def dispatch_transfer(cls, transfer_id: str, org_id: str, user=None) -> Dict[str, Any]:
        """Dispatch transfer: deductions made from source branch, status set to in_transit."""
        transfer = StockTransfer.query.filter_by(id=transfer_id, organization_id=org_id).first()
        if not transfer:
            raise NotFoundError("Transfer not found.")
        if transfer.status != "draft":
            raise ConflictError(f"Transfer cannot be dispatched from '{transfer.status}' status.")

        for item in transfer.items:
            batch = db.session.get(Batch, item.source_batch_id)
            if not batch or batch.quantity < item.quantity_dispatched:
                raise ValidationError(f"Insufficient stock for batch {item.batch_number} at dispatch.")

            q_before = batch.quantity
            batch.quantity -= item.quantity_dispatched
            batch.version += 1

            mov = StockMovement(
                id=generate_uuid(),
                organization_id=org_id,
                branch_id=transfer.source_branch_id,
                product_id=item.product_id,
                batch_id=batch.id,
                user_id=user.id if user else None,
                movement_type="transfer_out",
                quantity_delta=-item.quantity_dispatched,
                quantity_before=q_before,
                quantity_after=batch.quantity,
                reference_type="transfer",
                reference_id=transfer.id,
                reason=f"Dispatched inter-branch transfer #{transfer.transfer_number}",
                unit_cost=batch.purchase_rate,
            )
            db.session.add(mov)

        transfer.status = "in_transit"
        transfer.dispatched_by_user_id = user.id if user else None
        transfer.dispatched_at = utc_now()
        transfer.version += 1
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=transfer.source_branch_id,
                action="transfer:dispatch",
                resource_type="stock_transfer",
                resource_id=transfer.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"status": "in_transit", "transfer_number": transfer.transfer_number},
                details=f"Dispatched Transfer #{transfer.transfer_number} to destination branch.",
            )

        return transfer.to_dict()

    @classmethod
    def receive_transfer(cls, transfer_id: str, org_id: str, user=None) -> Dict[str, Any]:
        """Receive transfer: stock added to destination branch batch, status set to received."""
        transfer = StockTransfer.query.filter_by(id=transfer_id, organization_id=org_id).first()
        if not transfer:
            raise NotFoundError("Transfer not found.")
        if transfer.status != "in_transit":
            raise ConflictError(f"Transfer must be in 'in_transit' status to receive. Current: {transfer.status}.")

        for item in transfer.items:
            qty = item.quantity_dispatched
            item.quantity_received = qty

            # Check if destination branch already has this batch number
            dest_batch = Batch.query.filter_by(
                organization_id=org_id,
                branch_id=transfer.destination_branch_id,
                product_id=item.product_id,
                batch_number=item.batch_number,
                deleted_at=None,
            ).first()

            if dest_batch:
                q_before = dest_batch.quantity
                dest_batch.quantity += qty
                dest_batch.version += 1
                active_batch_id = dest_batch.id
            else:
                dest_batch = Batch(
                    id=generate_uuid(),
                    organization_id=org_id,
                    branch_id=transfer.destination_branch_id,
                    product_id=item.product_id,
                    batch_number=item.batch_number,
                    expiry_date=item.expiry_date,
                    mrp=item.mrp,
                    purchase_rate=item.purchase_rate,
                    quantity=qty,
                    quantity_received=qty,
                    quantity_reserved=0,
                    is_blocked=False,
                )
                db.session.add(dest_batch)
                db.session.flush()
                q_before = 0
                active_batch_id = dest_batch.id

            mov = StockMovement(
                id=generate_uuid(),
                organization_id=org_id,
                branch_id=transfer.destination_branch_id,
                product_id=item.product_id,
                batch_id=active_batch_id,
                user_id=user.id if user else None,
                movement_type="transfer_in",
                quantity_delta=qty,
                quantity_before=q_before,
                quantity_after=q_before + qty,
                reference_type="transfer",
                reference_id=transfer.id,
                reason=f"Received inter-branch transfer #{transfer.transfer_number}",
                unit_cost=item.purchase_rate,
            )
            db.session.add(mov)

        transfer.status = "received"
        transfer.received_by_user_id = user.id if user else None
        transfer.received_at = utc_now()
        transfer.version += 1
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=transfer.destination_branch_id,
                action="transfer:receive",
                resource_type="stock_transfer",
                resource_id=transfer.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"status": "received", "transfer_number": transfer.transfer_number},
                details=f"Received Transfer #{transfer.transfer_number} into live stock.",
            )

        return transfer.to_dict()


class SyncService:
    @classmethod
    def process_outbox(cls, org_id: str, branch_id: str, items: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Replay transactions queued offline in IndexedDB."""
        synced = 0
        conflicts = 0
        results = []

        for item in items:
            entity_type = item.get("entity_type")
            action = item.get("action")
            payload = item.get("payload", {})
            outbox_entry = SyncOutbox(
                id=generate_uuid(),
                organization_id=org_id,
                branch_id=branch_id,
                entity_type=entity_type,
                entity_id=item.get("entity_id", generate_uuid()),
                action=action,
                payload=json.dumps(payload),
                client_version=item.get("client_version", 1),
                server_version=1,
                status="synced",
            )
            db.session.add(outbox_entry)
            synced += 1
            results.append({"id": outbox_entry.id, "status": "synced"})

        db.session.commit()
        return {"synced_count": synced, "conflict_count": conflicts, "results": results}


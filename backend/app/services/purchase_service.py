"""
Purchase Service: Supplier management, Purchase Orders, and GRN (Goods Receipt Note) posting.
GRN posting is the critical stock-in operation: creates Batch records and StockMovement entries.
"""
from decimal import Decimal
from datetime import date
from typing import Dict, Any, List, Optional

from app.models.base import db, generate_uuid
from app.models.batch import Batch, StockMovement
from app.models.purchase import Supplier, PurchaseOrder, PurchaseOrderItem, GRN, GRNItem
from app.repositories.purchase_repository import SupplierRepository, PurchaseOrderRepository, GRNRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError


# ---------------------------------------------------------------------------
# Supplier Service
# ---------------------------------------------------------------------------

class SupplierService:
    @classmethod
    def list_suppliers(cls, org_id: str, query: str = "", page: int = 1, per_page: int = 50) -> Dict[str, Any]:
        repo = SupplierRepository(organization_id=org_id)
        if query:
            items = repo.search(query)
            return {"items": [s.to_dict() for s in items], "total": len(items), "page": 1, "per_page": len(items), "pages": 1}
        items, total = repo.list(
            filters={"is_active": True},
            page=page,
            per_page=per_page,
            order_by=Supplier.name.asc()
        )
        return {
            "items": [s.to_dict() for s in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_supplier(cls, supplier_id: str, org_id: str) -> Dict[str, Any]:
        repo = SupplierRepository(organization_id=org_id)
        supplier = repo.get_by_id_or_404(supplier_id)
        return supplier.to_dict()

    @classmethod
    def create_supplier(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("name"):
            raise ValidationError("Supplier name is required.")
        repo = SupplierRepository(organization_id=org_id)
        supplier = Supplier(
            organization_id=org_id,
            name=data["name"].strip(),
            code=data.get("code"),
            contact_person=data.get("contact_person"),
            phone=data.get("phone"),
            email=data.get("email"),
            address=data.get("address"),
            city=data.get("city"),
            state=data.get("state"),
            pincode=data.get("pincode"),
            gstin=data.get("gstin"),
            dl_number=data.get("dl_number"),
            pan_number=data.get("pan_number"),
            credit_days=int(data.get("credit_days", 30)),
            credit_limit=Decimal(str(data["credit_limit"])) if data.get("credit_limit") else None,
            outstanding_balance=Decimal("0.00"),
            is_active=True,
        )
        created = repo.create(supplier)
        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="supplier:create",
                resource_type="supplier",
                resource_id=created.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"name": created.name},
                details=f"Added supplier '{created.name}'.",
            )
        return created.to_dict()

    @classmethod
    def update_supplier(cls, supplier_id: str, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = SupplierRepository(organization_id=org_id)
        supplier = repo.get_by_id_or_404(supplier_id)
        allowed = [
            "name", "code", "contact_person", "phone", "email", "address",
            "city", "state", "pincode", "gstin", "dl_number", "pan_number",
            "credit_days", "credit_limit", "is_active",
        ]
        updates = {}
        for f in allowed:
            if f in data:
                if f == "credit_limit" and data[f] is not None:
                    updates[f] = Decimal(str(data[f]))
                else:
                    updates[f] = data[f]
        updated = repo.update(supplier, updates)
        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="supplier:update",
                resource_type="supplier",
                resource_id=supplier_id,
                user_id=user.id,
                user_name=user.full_name,
                details=f"Updated supplier '{updated.name}'.",
            )
        return updated.to_dict()


# ---------------------------------------------------------------------------
# Purchase Order Service
# ---------------------------------------------------------------------------

class PurchaseOrderService:
    @classmethod
    def _generate_po_number(cls, org_id: str, branch_id: Optional[str]) -> str:
        """Generate sequential PO number: PO-<BRANCH>-<FY>-<SEQ> e.g. PO-MAIN-2425-001."""
        today = date.today()
        # Indian financial year: April to March
        fy_start = today.year if today.month >= 4 else today.year - 1
        fy_label = f"{str(fy_start)[2:]}{str(fy_start + 1)[2:]}"  # e.g. "2526"
        branch_code = (branch_id or "MAIN")[:6].upper().replace("-", "")
        prefix = f"PO-{branch_code}-{fy_label}-"
        # Count existing POs with this prefix for this org
        count = (
            db.session.query(PurchaseOrder)
            .filter(
                PurchaseOrder.organization_id == org_id,
                PurchaseOrder.po_number.like(f"{prefix}%"),
            )
            .count()
        )
        return f"{prefix}{str(count + 1).zfill(4)}"

    @classmethod
    def list_pos(cls, org_id: str, branch_id: Optional[str] = None, page: int = 1, per_page: int = 50) -> Dict[str, Any]:
        repo = PurchaseOrderRepository(organization_id=org_id, branch_id=branch_id)
        items, total = repo.list(page=page, per_page=per_page, order_by=PurchaseOrder.created_at.desc())
        return {
            "items": [po.to_dict(include_items=False) for po in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_po(cls, po_id: str, org_id: str) -> Dict[str, Any]:
        repo = PurchaseOrderRepository(organization_id=org_id)
        po = repo.get_by_id_or_404(po_id)
        return po.to_dict(include_items=True)

    @classmethod
    def create_po(cls, org_id: str, branch_id: Optional[str], data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("items"):
            raise ValidationError("Purchase Order must have at least one item.")
        if not data.get("supplier_id"):
            raise ValidationError("Supplier is required for a Purchase Order.")

        po_number = cls._generate_po_number(org_id, branch_id)
        subtotal = Decimal("0.00")
        gst_total = Decimal("0.00")

        po = PurchaseOrder(
            organization_id=org_id,
            branch_id=branch_id,
            po_number=po_number,
            supplier_id=data["supplier_id"],
            user_id=user.id if user else None,
            order_date=date.fromisoformat(data.get("order_date", date.today().isoformat())),
            expected_delivery_date=date.fromisoformat(data["expected_delivery_date"]) if data.get("expected_delivery_date") else None,
            status="draft",
            notes=data.get("notes"),
            subtotal=Decimal("0.00"),
            gst_amount=Decimal("0.00"),
            total_amount=Decimal("0.00"),
        )
        db.session.add(po)
        db.session.flush()  # get po.id

        for item_data in data["items"]:
            qty = int(item_data["quantity_ordered"])
            rate = Decimal(str(item_data["unit_rate"]))
            discount = Decimal(str(item_data.get("discount_pct", "0.00")))
            gst_rate = Decimal(str(item_data.get("gst_rate", "12.00")))
            free_qty = int(item_data.get("free_quantity", 0))
            line_amt = (rate * qty * (1 - discount / 100)).quantize(Decimal("0.01"))
            line_gst = (line_amt * gst_rate / 100).quantize(Decimal("0.01"))
            subtotal += line_amt
            gst_total += line_gst

            item = PurchaseOrderItem(
                id=generate_uuid(),
                purchase_order_id=po.id,
                product_id=item_data["product_id"],
                quantity_ordered=qty,
                quantity_received=0,
                unit_rate=rate,
                free_quantity=free_qty,
                discount_pct=discount,
                gst_rate=gst_rate,
                amount=line_amt,
            )
            db.session.add(item)

        po.subtotal = subtotal
        po.gst_amount = gst_total
        po.total_amount = subtotal + gst_total
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="purchase_order:create",
                resource_type="purchase_order",
                resource_id=po.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"po_number": po_number, "total": str(po.total_amount)},
                details=f"Created PO {po_number}.",
            )
        return po.to_dict()

    @classmethod
    def update_po_status(cls, po_id: str, org_id: str, status: str, user=None) -> Dict[str, Any]:
        valid_statuses = ["draft", "confirmed", "partial", "received", "cancelled"]
        if status not in valid_statuses:
            raise ValidationError(f"Invalid status. Must be one of: {', '.join(valid_statuses)}.")
        repo = PurchaseOrderRepository(organization_id=org_id)
        po = repo.get_by_id_or_404(po_id)
        old_status = po.status
        po.status = status
        po.version += 1
        db.session.commit()
        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="purchase_order:status_change",
                resource_type="purchase_order",
                resource_id=po_id,
                user_id=user.id,
                user_name=user.full_name,
                old_values={"status": old_status},
                new_values={"status": status},
                details=f"PO {po.po_number} status changed: {old_status} -> {status}.",
            )
        return po.to_dict()


# ---------------------------------------------------------------------------
# GRN Service
# ---------------------------------------------------------------------------

class GRNService:
    @classmethod
    def _generate_grn_number(cls, org_id: str, branch_id: Optional[str]) -> str:
        """Generate sequential GRN number: GRN-<BRANCH>-<FY>-<SEQ>."""
        today = date.today()
        fy_start = today.year if today.month >= 4 else today.year - 1
        fy_label = f"{str(fy_start)[2:]}{str(fy_start + 1)[2:]}"
        branch_code = (branch_id or "MAIN")[:6].upper().replace("-", "")
        prefix = f"GRN-{branch_code}-{fy_label}-"
        count = (
            db.session.query(GRN)
            .filter(
                GRN.organization_id == org_id,
                GRN.grn_number.like(f"{prefix}%"),
            )
            .count()
        )
        return f"{prefix}{str(count + 1).zfill(4)}"

    @classmethod
    def list_grns(cls, org_id: str, branch_id: Optional[str] = None, page: int = 1, per_page: int = 50) -> Dict[str, Any]:
        repo = GRNRepository(organization_id=org_id, branch_id=branch_id)
        items, total = repo.list(page=page, per_page=per_page, order_by=GRN.created_at.desc())
        return {
            "items": [g.to_dict(include_items=False) for g in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_grn(cls, grn_id: str, org_id: str) -> Dict[str, Any]:
        repo = GRNRepository(organization_id=org_id)
        grn = repo.get_by_id_or_404(grn_id)
        return grn.to_dict(include_items=True)

    @classmethod
    def create_grn(cls, org_id: str, branch_id: Optional[str], data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("items"):
            raise ValidationError("GRN must have at least one item.")

        grn_number = cls._generate_grn_number(org_id, branch_id)
        subtotal = Decimal("0.00")
        gst_total = Decimal("0.00")
        discount_total = Decimal("0.00")

        grn = GRN(
            organization_id=org_id,
            branch_id=branch_id,
            grn_number=grn_number,
            purchase_order_id=data.get("purchase_order_id"),
            supplier_id=data.get("supplier_id"),
            user_id=user.id if user else None,
            receipt_date=date.fromisoformat(data.get("receipt_date", date.today().isoformat())),
            invoice_number=data.get("invoice_number"),
            invoice_date=date.fromisoformat(data["invoice_date"]) if data.get("invoice_date") else None,
            status="draft",
            notes=data.get("notes"),
            subtotal=Decimal("0.00"),
            gst_amount=Decimal("0.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("0.00"),
        )
        db.session.add(grn)
        db.session.flush()

        for item_data in data["items"]:
            qty = int(item_data["quantity_received"])
            free_qty = int(item_data.get("free_quantity", 0))
            rate = Decimal(str(item_data["unit_rate"]))
            mrp_val = Decimal(str(item_data["mrp"]))
            discount = Decimal(str(item_data.get("discount_pct", "0.00")))
            gst_rate = Decimal(str(item_data.get("gst_rate", "12.00")))
            line_base = rate * qty
            line_discount = (line_base * discount / 100).quantize(Decimal("0.01"))
            line_amt = (line_base - line_discount).quantize(Decimal("0.01"))
            line_gst = (line_amt * gst_rate / 100).quantize(Decimal("0.01"))
            subtotal += line_amt
            gst_total += line_gst
            discount_total += line_discount

            grn_item = GRNItem(
                id=generate_uuid(),
                grn_id=grn.id,
                product_id=item_data["product_id"],
                batch_number=item_data["batch_number"],
                mfg_date=date.fromisoformat(item_data["mfg_date"]) if item_data.get("mfg_date") else None,
                expiry_date=date.fromisoformat(item_data["expiry_date"]) if item_data.get("expiry_date") else None,
                quantity_received=qty,
                free_quantity=free_qty,
                unit_rate=rate,
                mrp=mrp_val,
                discount_pct=discount,
                gst_rate=gst_rate,
                amount=line_amt,
            )
            db.session.add(grn_item)

        grn.subtotal = subtotal
        grn.gst_amount = gst_total
        grn.discount_amount = discount_total
        grn.total_amount = subtotal + gst_total
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="grn:create",
                resource_type="grn",
                resource_id=grn.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"grn_number": grn_number, "total": str(grn.total_amount)},
                details=f"Created GRN {grn_number}.",
            )
        return grn.to_dict()

    @classmethod
    def post_grn(cls, grn_id: str, org_id: str, branch_id: Optional[str], user=None) -> Dict[str, Any]:
        """
        Post a GRN: creates Batch records, StockMovement entries, updates supplier balance.
        This is an idempotent-checked operation: once posted, cannot be re-posted.
        """
        repo = GRNRepository(organization_id=org_id)
        grn = repo.get_by_id_or_404(grn_id)

        if grn.status == "posted":
            raise ConflictError("GRN is already posted. Cannot post again.")
        if grn.status == "draft":
            raise ValidationError("GRN must be in 'confirmed' status before posting. Confirm it first.")

        effective_branch = branch_id or grn.branch_id

        for item in grn.items:
            total_qty = item.quantity_received + item.free_quantity

            # Create a Batch record for this GRN line
            batch = Batch(
                organization_id=org_id,
                branch_id=effective_branch,
                product_id=item.product_id,
                supplier_id=grn.supplier_id,
                batch_number=item.batch_number,
                mfg_date=item.mfg_date,
                expiry_date=item.expiry_date,
                mrp=item.mrp,
                purchase_rate=item.unit_rate,
                quantity=total_qty,
                quantity_received=total_qty,
                quantity_reserved=0,
                is_blocked=False,
            )
            db.session.add(batch)
            db.session.flush()  # get batch.id

            # Link back
            item.batch_id = batch.id

            # Create immutable StockMovement
            movement = StockMovement(
                organization_id=org_id,
                branch_id=effective_branch,
                product_id=item.product_id,
                batch_id=batch.id,
                user_id=user.id if user else None,
                movement_type="purchase",
                quantity_delta=total_qty,
                quantity_before=0,
                quantity_after=total_qty,
                reference_type="grn",
                reference_id=grn.id,
                reason=f"GRN {grn.grn_number} posted",
                unit_cost=item.unit_rate,
            )
            db.session.add(movement)

            # Update product's purchase_rate to reflect latest cost
            from app.models.inventory import Product
            product = db.session.get(Product, item.product_id)
            if product:
                product.purchase_rate = item.unit_rate
                product.mrp = item.mrp  # keep MRP up to date from latest batch

        # Update supplier outstanding balance
        if grn.supplier_id:
            supplier = db.session.get(Supplier, grn.supplier_id)
            if supplier:
                supplier.outstanding_balance += grn.total_amount

        # Mark linked Purchase Order as received
        if grn.purchase_order_id:
            linked_po = db.session.get(PurchaseOrder, grn.purchase_order_id)
            if linked_po and linked_po.status not in ("received", "cancelled"):
                linked_po.status = "received"
                linked_po.version += 1

        grn.status = "posted"
        grn.version += 1
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=effective_branch,
                action="grn:post",
                resource_type="grn",
                resource_id=grn.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"status": "posted", "grn_number": grn.grn_number},
                details=f"Posted GRN {grn.grn_number}: stock updated for {len(grn.items)} items.",
            )
        return grn.to_dict()

    @classmethod
    def confirm_grn(cls, grn_id: str, org_id: str, user=None) -> Dict[str, Any]:
        """Move GRN from draft to confirmed (ready to post)."""
        repo = GRNRepository(organization_id=org_id)
        grn = repo.get_by_id_or_404(grn_id)
        if grn.status != "draft":
            raise ConflictError(f"GRN is already in '{grn.status}' status.")
        grn.status = "confirmed"
        grn.version += 1
        db.session.commit()
        return grn.to_dict()


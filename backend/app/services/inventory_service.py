from decimal import Decimal
from typing import Dict, Any, List, Optional, Tuple
from app.models.inventory import Category, Product, ProductBarcode
from app.models.batch import Batch, StockMovement
from app.models.base import db, generate_uuid
from app.repositories.inventory_repository import CategoryRepository, ProductRepository, BatchRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError

class CategoryService:
    @classmethod
    def list_categories(cls, org_id: str) -> List[Dict[str, Any]]:
        repo = CategoryRepository(organization_id=org_id)
        items, _ = repo.list(page=1, per_page=500)
        return [c.to_dict() for c in items]

    @classmethod
    def create_category(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = CategoryRepository(organization_id=org_id)
        if not data.get("name"):
            raise ValidationError("Category name is required.")
        slug = data.get("slug") or data["name"].lower().replace(" ", "-")
        if repo.get_by_slug(slug):
            raise ValidationError(f"Category with slug '{slug}' already exists.")
        cat = Category(
            organization_id=org_id,
            name=data["name"],
            slug=slug,
            description=data.get("description"),
            is_medicine=data.get("is_medicine", True),
            is_active=True,
        )
        created = repo.create(cat)
        return created.to_dict()


class ProductService:
    @classmethod
    def search(cls, org_id: str, query: str, is_medicine: Optional[bool] = None, limit: int = 20, branch_id: Optional[str] = None) -> List[Dict[str, Any]]:
        repo = ProductRepository(organization_id=org_id)
        results = repo.search(query=query, limit=limit, is_medicine=is_medicine)
        batch_repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        stock_map = batch_repo.get_bulk_stock_for_products([p.id for p in results])
        enriched = []
        for p in results:
            d = p.to_dict()
            d["stock"] = stock_map.get(p.id, {
                "total_qty": 0,
                "available_qty": 0,
                "near_expiry_qty": 0,
                "expired_qty": 0,
                "batches": [],
            })
            enriched.append(d)
        return enriched

    @classmethod
    def get_product(cls, product_id: str, org_id: str, branch_id: Optional[str] = None) -> Dict[str, Any]:
        repo = ProductRepository(organization_id=org_id)
        product = repo.get_by_id_or_404(product_id)
        batch_repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        d = product.to_dict()
        d["stock"] = batch_repo.get_stock_for_product(product.id)
        return d

    @classmethod
    def get_by_barcode(cls, barcode: str, org_id: str) -> Optional[Dict[str, Any]]:
        repo = ProductRepository(organization_id=org_id)
        product = repo.get_by_barcode(barcode)
        if not product:
            return None
        batch_repo = BatchRepository(organization_id=org_id)
        d = product.to_dict()
        d["stock"] = batch_repo.get_stock_for_product(product.id)
        return d

    @classmethod
    def create_product(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = ProductRepository(organization_id=org_id)
        if not data.get("name"):
            raise ValidationError("Product name is required.")
        if not data.get("unit"):
            raise ValidationError("Unit of measure is required (e.g., Strip, Vial, Kg, Nos).")

        # Validate schedule for controlled drugs
        schedule = data.get("schedule", "").upper() if data.get("schedule") else None
        is_controlled = schedule in ["H", "H1", "X"] if schedule else False

        product = Product(
            organization_id=org_id,
            category_id=data.get("category_id"),
            name=data["name"].strip(),
            generic_name=data.get("generic_name", "").strip() or None,
            composition=data.get("composition"),
            strength=data.get("strength"),
            form=data.get("form"),
            manufacturer=data.get("manufacturer"),
            barcode=data.get("barcode"),
            is_medicine=data.get("is_medicine", True),
            is_controlled=is_controlled,
            schedule=schedule,
            hsn_code=data.get("hsn_code"),
            gst_rate=Decimal(str(data.get("gst_rate", "12.00"))),
            includes_gst=data.get("includes_gst", True),
            mrp=Decimal(str(data["mrp"])) if data.get("mrp") else None,
            ptr=Decimal(str(data["ptr"])) if data.get("ptr") else None,
            pts=Decimal(str(data["pts"])) if data.get("pts") else None,
            purchase_rate=Decimal(str(data["purchase_rate"])) if data.get("purchase_rate") else None,
            reorder_level=int(data.get("reorder_level", 10)),
            unit=data.get("unit", "Nos"),
            is_active=True,
            requires_prescription=data.get("requires_prescription", is_controlled),
        )
        created = repo.create(product)

        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="product:create",
                resource_type="product",
                resource_id=created.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"name": created.name, "is_medicine": created.is_medicine, "schedule": created.schedule},
                details=f"Added product '{created.name}' to catalog.",
            )
        return created.to_dict()

    @classmethod
    def update_product(cls, product_id: str, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = ProductRepository(organization_id=org_id)
        product = repo.get_by_id_or_404(product_id)
        old_values = product.to_dict()

        allowed_fields = [
            "name", "generic_name", "composition", "strength", "form", "manufacturer",
            "barcode", "category_id", "hsn_code", "gst_rate", "includes_gst",
            "mrp", "ptr", "pts", "purchase_rate", "reorder_level", "unit",
            "is_active", "requires_prescription", "schedule",
        ]
        update_dict = {}
        for f in allowed_fields:
            if f in data:
                if f in ["mrp", "ptr", "pts", "purchase_rate", "gst_rate"] and data[f] is not None:
                    update_dict[f] = Decimal(str(data[f]))
                else:
                    update_dict[f] = data[f]

        updated = repo.update(product, update_dict, expected_version=data.get("version"))

        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="product:update",
                resource_type="product",
                resource_id=product_id,
                user_id=user.id,
                user_name=user.full_name,
                old_values=old_values,
                new_values=updated.to_dict(),
                details=f"Updated product '{updated.name}'.",
            )
        return updated.to_dict()

    @classmethod
    def list_products(cls, org_id: str, page: int = 1, per_page: int = 50,
                      category_id: Optional[str] = None, is_medicine: Optional[bool] = None,
                      is_active: Optional[bool] = True, branch_id: Optional[str] = None) -> Dict[str, Any]:
        repo = ProductRepository(organization_id=org_id)
        filters = {}
        if category_id:
            filters["category_id"] = category_id
        if is_medicine is not None:
            filters["is_medicine"] = is_medicine
        if is_active is not None:
            filters["is_active"] = is_active
        items, total = repo.list(filters=filters, page=page, per_page=per_page, order_by=Product.name.asc())
        batch_repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        stock_map = batch_repo.get_bulk_stock_for_products([p.id for p in items])
        enriched = []
        for p in items:
            d = p.to_dict()
            d["stock"] = stock_map.get(p.id, {
                "total_qty": 0,
                "available_qty": 0,
                "near_expiry_qty": 0,
                "expired_qty": 0,
                "batches": [],
            })
            enriched.append(d)
        return {
            "items": enriched,
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_low_stock(cls, org_id: str) -> List[Dict[str, Any]]:
        repo = ProductRepository(organization_id=org_id)
        return repo.get_low_stock_products()


class BatchService:
    @classmethod
    def get_fefo_batches(cls, product_id: str, org_id: str, branch_id: Optional[str] = None) -> List[Dict[str, Any]]:
        repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        batches = repo.get_fefo_batches(product_id)
        return [b.to_dict() for b in batches]

    @classmethod
    def get_expiry_summary(cls, org_id: str, branch_id: Optional[str] = None) -> Dict[str, Any]:
        """Return batches categorized by expiry buckets: expired, 0-30, 31-60, 61-90 days."""
        repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        all_30 = repo.get_expiring_batches(days=30)
        all_90 = repo.get_expiring_batches(days=90)
        expired = repo.get_expired_batches()

        bucket_30 = [b for b in all_30]
        bucket_60 = [b for b in all_90 if b not in all_30 and b.days_to_expiry is not None and 31 <= b.days_to_expiry <= 60]
        bucket_90 = [b for b in all_90 if b not in all_30 and b not in bucket_60 and b.days_to_expiry is not None and 61 <= b.days_to_expiry <= 90]

        return {
            "expired": {
                "count": len(expired),
                "batches": [b.to_dict() for b in expired]
            },
            "expiring_30": {
                "count": len(bucket_30),
                "batches": [b.to_dict() for b in bucket_30]
            },
            "expiring_60": {
                "count": len(bucket_60),
                "batches": [b.to_dict() for b in bucket_60]
            },
            "expiring_90": {
                "count": len(bucket_90),
                "batches": [b.to_dict() for b in bucket_90]
            },
        }

    @classmethod
    def adjust_stock(
        cls,
        batch_id: str,
        org_id: str,
        branch_id: Optional[str],
        quantity_delta: int,
        reason: str,
        user=None,
    ) -> Dict[str, Any]:
        """Manual stock adjustment (positive = add, negative = remove)."""
        repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        batch = repo.get_by_id_or_404(batch_id)
        old_qty = batch.quantity

        if batch.quantity + quantity_delta < 0:
            raise ValidationError(f"Cannot reduce stock below zero. Current qty: {batch.quantity}, delta: {quantity_delta}.")

        batch.quantity += quantity_delta
        batch.version += 1
        db.session.commit()

        # Record stock movement
        movement = StockMovement(
            organization_id=org_id,
            branch_id=branch_id or batch.branch_id,
            product_id=batch.product_id,
            batch_id=batch.id,
            user_id=user.id if user else None,
            movement_type="adjustment",
            quantity_delta=quantity_delta,
            quantity_before=old_qty,
            quantity_after=batch.quantity,
            reference_type="adjustment",
            reason=reason,
        )
        db.session.add(movement)
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="stock:adjust",
                resource_type="batch",
                resource_id=batch.id,
                user_id=user.id,
                user_name=user.full_name,
                old_values={"quantity": old_qty},
                new_values={"quantity": batch.quantity, "delta": quantity_delta},
                details=f"Manual stock adjustment for batch {batch.batch_number}: {quantity_delta:+d}. Reason: {reason}",
            )

        return batch.to_dict()


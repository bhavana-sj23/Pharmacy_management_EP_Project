from typing import Optional, List, Tuple, Dict, Any
from datetime import date, timedelta
from sqlalchemy import func, or_, and_
from app.models.inventory import Category, Product, ProductBarcode
from app.models.batch import Batch
from app.models.base import db
from app.repositories.base_repository import BaseRepository

class CategoryRepository(BaseRepository[Category]):
    def __init__(self, organization_id: Optional[str] = None):
        super().__init__(Category, organization_id, None)

    def get_by_slug(self, slug: str) -> Optional[Category]:
        q = self._apply_scope(self.model.query)
        return q.filter(Category.slug == slug).first()


class ProductRepository(BaseRepository[Product]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(Product, organization_id, branch_id)

    def search(self, query: str, limit: int = 20, is_medicine: Optional[bool] = None) -> List[Product]:
        """Fuzzy search by name, generic name, barcode, or composition."""
        q = self._apply_scope(self.model.query).filter(Product.is_active == True)
        if is_medicine is not None:
            q = q.filter(Product.is_medicine == is_medicine)
        if query:
            pattern = f"%{query}%"
            q = q.filter(
                or_(
                    Product.name.ilike(pattern),
                    Product.generic_name.ilike(pattern),
                    Product.composition.ilike(pattern),
                    Product.barcode.ilike(pattern),
                    Product.manufacturer.ilike(pattern),
                )
            )
        return q.order_by(Product.name.asc()).limit(limit).all()

    def get_by_barcode(self, barcode: str) -> Optional[Product]:
        # Check product-level barcode
        q = self._apply_scope(self.model.query)
        product = q.filter(Product.barcode == barcode).first()
        if product:
            return product
        # Check product_barcodes table
        pb = ProductBarcode.query.filter(ProductBarcode.barcode == barcode).first()
        if pb:
            return pb.product
        return None

    def get_low_stock_products(self) -> List[Dict[str, Any]]:
        """Return products where total available quantity across batches <= reorder_level."""
        q = self._apply_scope(self.model.query).filter(Product.is_active == True)
        products = q.all()
        low_stock = []
        for p in products:
            total_qty = (
                db.session.query(func.sum(Batch.quantity))
                .filter(
                    Batch.product_id == p.id,
                    Batch.deleted_at.is_(None),
                    Batch.is_blocked == False,
                )
                .scalar() or 0
            )
            if total_qty <= p.reorder_level:
                d = p.to_dict()
                d["current_stock"] = total_qty
                low_stock.append(d)
        return low_stock


class BatchRepository(BaseRepository[Batch]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(Batch, organization_id, branch_id)

    def get_fefo_batches(self, product_id: str, min_qty: int = 1) -> List[Batch]:
        """
        Return in-stock, non-expired, non-blocked batches for a product sorted by
        expiry date ascending (First-Expiry-First-Out).
        """
        today = date.today()
        q = self._apply_scope(self.model.query).filter(
            Batch.product_id == product_id,
            Batch.quantity > 0,
            Batch.is_blocked == False,
            or_(Batch.expiry_date.is_(None), Batch.expiry_date > today),
        )
        return q.order_by(Batch.expiry_date.asc().nullslast()).all()

    def get_expiring_batches(self, days: int = 90) -> List[Batch]:
        """Return batches expiring within `days` days and still in stock."""
        today = date.today()
        cutoff = today + timedelta(days=days)
        q = self._apply_scope(self.model.query).filter(
            Batch.expiry_date.isnot(None),
            Batch.expiry_date <= cutoff,
            Batch.expiry_date >= today,
            Batch.quantity > 0,
            Batch.is_blocked == False,
        )
        return q.order_by(Batch.expiry_date.asc()).all()

    def get_expired_batches(self) -> List[Batch]:
        """Return expired batches still in stock (quantity > 0)."""
        today = date.today()
        q = self._apply_scope(self.model.query).filter(
            Batch.expiry_date.isnot(None),
            Batch.expiry_date < today,
            Batch.quantity > 0,
        )
        return q.order_by(Batch.expiry_date.asc()).all()

    def get_stock_for_product(self, product_id: str) -> Dict[str, Any]:
        """Get consolidated stock summary for a product."""
        today = date.today()
        batches = self._apply_scope(self.model.query).filter(
            Batch.product_id == product_id,
            Batch.is_blocked == False,
        ).order_by(Batch.expiry_date.asc().nullslast()).all()

        total_qty = sum(b.quantity for b in batches)
        available_qty = sum(b.available_qty for b in batches)
        near_expiry_qty = sum(
            b.quantity for b in batches
            if b.expiry_date and b.expiry_date <= today + timedelta(days=90)
        )
        expired_qty = sum(
            b.quantity for b in batches
            if b.expiry_date and b.expiry_date < today
        )

        return {
            "total_qty": total_qty,
            "available_qty": available_qty,
            "near_expiry_qty": near_expiry_qty,
            "expired_qty": expired_qty,
            "batches": [b.to_dict() for b in batches],
        }

    def get_bulk_stock_for_products(self, product_ids: List[str]) -> Dict[str, Dict[str, Any]]:
        """Get consolidated stock summary for multiple products in a single SQL query."""
        stock_map: Dict[str, Dict[str, Any]] = {}
        if not product_ids:
            return stock_map

        for pid in product_ids:
            stock_map[pid] = {
                "total_qty": 0,
                "available_qty": 0,
                "near_expiry_qty": 0,
                "expired_qty": 0,
                "batches": [],
            }

        today = date.today()
        near_cutoff = today + timedelta(days=90)

        batches = self._apply_scope(self.model.query).filter(
            Batch.product_id.in_(product_ids),
            Batch.is_blocked == False,
        ).order_by(Batch.expiry_date.asc().nullslast()).all()

        for b in batches:
            s = stock_map.get(b.product_id)
            if s is not None:
                s["total_qty"] += b.quantity
                s["available_qty"] += b.available_qty
                if b.expiry_date and b.expiry_date <= near_cutoff:
                    s["near_expiry_qty"] += b.quantity
                if b.expiry_date and b.expiry_date < today:
                    s["expired_qty"] += b.quantity
                s["batches"].append(b.to_dict())

        return stock_map


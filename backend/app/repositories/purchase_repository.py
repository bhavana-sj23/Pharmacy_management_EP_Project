from typing import Optional, List, Tuple
from app.models.purchase import Supplier, PurchaseOrder, GRN
from app.models.base import db
from app.repositories.base_repository import BaseRepository

class SupplierRepository(BaseRepository[Supplier]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(Supplier, organization_id, branch_id)

    def search(self, query: str, limit: int = 20) -> List[Supplier]:
        q = self._apply_scope(self.model.query).filter(Supplier.is_active == True)
        if query:
            pattern = f"%{query}%"
            q = q.filter(
                db.or_(
                    Supplier.name.ilike(pattern),
                    Supplier.phone.ilike(pattern),
                    Supplier.gstin.ilike(pattern),
                )
            )
        return q.order_by(Supplier.name.asc()).limit(limit).all()


class PurchaseOrderRepository(BaseRepository[PurchaseOrder]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(PurchaseOrder, organization_id, branch_id)

    def get_by_po_number(self, po_number: str) -> Optional[PurchaseOrder]:
        q = self._apply_scope(self.model.query)
        return q.filter(PurchaseOrder.po_number == po_number).first()

    def list_by_status(self, status: str, page: int = 1, per_page: int = 50) -> Tuple[List[PurchaseOrder], int]:
        q = self._apply_scope(self.model.query).filter(PurchaseOrder.status == status)
        total = q.count()
        items = q.order_by(PurchaseOrder.order_date.desc()).offset((page - 1) * per_page).limit(per_page).all()
        return items, total


class GRNRepository(BaseRepository[GRN]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(GRN, organization_id, branch_id)

    def get_by_grn_number(self, grn_number: str) -> Optional[GRN]:
        q = self._apply_scope(self.model.query)
        return q.filter(GRN.grn_number == grn_number).first()

    def get_by_po(self, po_id: str) -> List[GRN]:
        q = self._apply_scope(self.model.query)
        return q.filter(GRN.purchase_order_id == po_id).order_by(GRN.receipt_date.desc()).all()


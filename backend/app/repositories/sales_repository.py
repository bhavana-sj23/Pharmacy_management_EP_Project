from typing import Optional, List, Tuple, Dict, Any
from datetime import date, datetime
from sqlalchemy import or_, and_, func
from app.models.sales import SalesInvoice, SalesInvoiceItem, Payment, CashRegisterSession
from app.models.base import db
from app.repositories.base_repository import BaseRepository

class SalesInvoiceRepository(BaseRepository[SalesInvoice]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(SalesInvoice, organization_id, branch_id)

    def generate_invoice_number(self, branch_id: Optional[str] = None) -> str:
        """
        Generate sequential Indian financial year invoice number:
        INV-<BRANCH>-<FY>-<SEQ> (e.g., INV-MAIN-2526-0001).
        """
        today = date.today()
        # FY starts in April (Month 4)
        fy_start = today.year if today.month >= 4 else today.year - 1
        fy_label = f"{str(fy_start)[2:]}{str(fy_start + 1)[2:]}"
        branch_code = (branch_id or "MAIN")[:6].upper().replace("-", "")
        prefix = f"INV-{branch_code}-{fy_label}-"

        # Count existing bills with this prefix for this org
        count = (
            db.session.query(SalesInvoice)
            .filter(
                SalesInvoice.organization_id == self.organization_id,
                SalesInvoice.invoice_number.like(f"{prefix}%"),
            )
            .count()
        )
        return f"{prefix}{str(count + 1).zfill(4)}"

    def get_by_invoice_number(self, invoice_number: str) -> Optional[SalesInvoice]:
        q = self._apply_scope(self.model.query)
        return q.filter(SalesInvoice.invoice_number == invoice_number).first()

    def get_held_invoices(self) -> List[SalesInvoice]:
        q = self._apply_scope(self.model.query).filter(SalesInvoice.status == "held")
        return q.order_by(SalesInvoice.invoice_date.desc()).all()

    def list_invoices(
        self,
        page: int = 1,
        per_page: int = 50,
        query: str = "",
        payment_mode: Optional[str] = None,
        status: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> Tuple[List[SalesInvoice], int]:
        q = self._apply_scope(self.model.query)

        if status:
            q = q.filter(SalesInvoice.status == status)
        else:
            q = q.filter(SalesInvoice.status != "held")

        if payment_mode:
            q = q.filter(SalesInvoice.payment_mode == payment_mode)

        if from_date:
            q = q.filter(SalesInvoice.invoice_date >= datetime.combine(from_date, datetime.min.time()))
        if to_date:
            q = q.filter(SalesInvoice.invoice_date <= datetime.combine(to_date, datetime.max.time()))

        if query:
            pat = f"%{query}%"
            q = q.filter(
                or_(
                    SalesInvoice.invoice_number.ilike(pat),
                    SalesInvoice.customer_name.ilike(pat),
                    SalesInvoice.customer_phone.ilike(pat),
                )
            )

        total = q.count()
        items = q.order_by(SalesInvoice.invoice_date.desc()).offset((page - 1) * per_page).limit(per_page).all()
        return items, total


class CashRegisterRepository(BaseRepository[CashRegisterSession]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(CashRegisterSession, organization_id, branch_id)

    def get_active_session(self, user_id: Optional[str] = None) -> Optional[CashRegisterSession]:
        q = self._apply_scope(self.model.query).filter(CashRegisterSession.status == "open")
        if user_id:
            # First look for current user's session in this branch
            user_session = q.filter(CashRegisterSession.user_id == user_id).first()
            if user_session:
                return user_session
        return q.first()


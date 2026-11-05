"""
Customer & Doctor Management Service.
Handles patient profiles, allergies, chronic conditions, and customer credit (udhaar) ledgers.
"""
from decimal import Decimal
from typing import Dict, Any, List, Optional
from sqlalchemy import or_

from app.models.base import db, generate_uuid, utc_now
from app.models.customer_rx import Customer, Doctor, CustomerLedger
from app.repositories.base_repository import BaseRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError


class DoctorService:
    @classmethod
    def list_doctors(cls, org_id: str, query: str = "") -> List[Dict[str, Any]]:
        repo = BaseRepository(Doctor, organization_id=org_id)
        q = repo._apply_scope(Doctor.query).filter(Doctor.is_active == True)
        if query:
            pat = f"%{query}%"
            q = q.filter(
                or_(
                    Doctor.name.ilike(pat),
                    Doctor.reg_number.ilike(pat),
                    Doctor.hospital_name.ilike(pat),
                    Doctor.phone.ilike(pat),
                )
            )
        doctors = q.order_by(Doctor.name.asc()).limit(100).all()
        return [d.to_dict() for d in doctors]

    @classmethod
    def create_doctor(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("name"):
            raise ValidationError("Doctor name is required.")
        doc = Doctor(
            id=generate_uuid(),
            organization_id=org_id,
            name=data["name"].strip(),
            reg_number=data.get("reg_number", "").strip() or None,
            qualification=data.get("qualification"),
            specialization=data.get("specialization"),
            hospital_name=data.get("hospital_name"),
            phone=data.get("phone"),
            email=data.get("email"),
            address=data.get("address"),
            is_active=True,
        )
        db.session.add(doc)
        db.session.commit()
        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="doctor:create",
                resource_type="doctor",
                resource_id=doc.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"name": doc.name, "reg_number": doc.reg_number},
                details=f"Registered Doctor '{doc.name}' (Reg: {doc.reg_number}).",
            )
        return doc.to_dict()


class CustomerService:
    @classmethod
    def list_customers(cls, org_id: str, query: str = "", page: int = 1, per_page: int = 50) -> Dict[str, Any]:
        repo = BaseRepository(Customer, organization_id=org_id)
        q = repo._apply_scope(Customer.query).filter(Customer.is_active == True)
        if query:
            pat = f"%{query}%"
            q = q.filter(
                or_(
                    Customer.name.ilike(pat),
                    Customer.phone.ilike(pat),
                    Customer.email.ilike(pat),
                )
            )
        total = q.count()
        items = q.order_by(Customer.name.asc()).offset((page - 1) * per_page).limit(per_page).all()
        return {
            "items": [c.to_dict() for c in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_customer(cls, customer_id: str, org_id: str) -> Dict[str, Any]:
        repo = BaseRepository(Customer, organization_id=org_id)
        cust = repo.get_by_id_or_404(customer_id)
        d = cust.to_dict()
        # Include ledger history
        ledgers = (
            CustomerLedger.query.filter_by(customer_id=cust.id)
            .order_by(CustomerLedger.created_at.desc())
            .limit(20)
            .all()
        )
        d["recent_ledger"] = [l.to_dict() for l in ledgers]
        return d

    @classmethod
    def create_customer(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("name") or not data.get("phone"):
            raise ValidationError("Customer name and phone number are required.")
        phone = data["phone"].strip()

        # Check existing customer with same phone in org
        existing = Customer.query.filter_by(organization_id=org_id, phone=phone, deleted_at=None).first()
        if existing:
            raise ConflictError(f"Customer with phone '{phone}' already exists: {existing.name}.")

        cust = Customer(
            id=generate_uuid(),
            organization_id=org_id,
            name=data["name"].strip(),
            phone=phone,
            email=data.get("email"),
            address=data.get("address"),
            city=data.get("city"),
            pincode=data.get("pincode"),
            allergies=data.get("allergies"),
            chronic_conditions=data.get("chronic_conditions"),
            notes=data.get("notes"),
            primary_doctor_id=data.get("primary_doctor_id"),
            credit_limit=Decimal(str(data.get("credit_limit", "5000.00"))),
            current_balance=Decimal("0.00"),
            is_active=True,
        )
        db.session.add(cust)
        db.session.commit()
        if user:
            AuditService.record_action(
                organization_id=org_id,
                action="customer:create",
                resource_type="customer",
                resource_id=cust.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"name": cust.name, "phone": cust.phone},
                details=f"Registered customer '{cust.name}' ({cust.phone}).",
            )
        return cust.to_dict()

    @classmethod
    def record_repayment(
        cls,
        customer_id: str,
        org_id: str,
        branch_id: Optional[str],
        data: Dict[str, Any],
        user=None
    ) -> Dict[str, Any]:
        """Record a customer payment against their outstanding udhaar / credit balance."""
        repo = BaseRepository(Customer, organization_id=org_id)
        cust = repo.get_by_id_or_404(customer_id)

        amt = Decimal(str(data.get("amount", "0.00")))
        if amt <= Decimal("0.00"):
            raise ValidationError("Payment repayment amount must be greater than zero.")

        if amt > cust.current_balance:
            raise ValidationError(f"Amount (₹{amt}) exceeds customer's outstanding balance (₹{cust.current_balance}).")

        cust.current_balance -= amt
        cust.version += 1

        ledger = CustomerLedger(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            customer_id=cust.id,
            user_id=user.id if user else None,
            entry_type="payment",
            amount=amt,
            balance_after=cust.current_balance,
            payment_mode=data.get("payment_mode", "cash"),
            reference_number=data.get("reference_number"),
            notes=data.get("notes", "Udhaar repayment received"),
        )
        db.session.add(ledger)
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="customer:repayment",
                resource_type="customer",
                resource_id=cust.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"repaid": str(amt), "balance_after": str(cust.current_balance)},
                details=f"Recorded udhaar repayment of ₹{amt} from {cust.name}. Remaining: ₹{cust.current_balance}.",
            )

        return {
            "customer": cust.to_dict(),
            "ledger_entry": ledger.to_dict(),
            "new_balance": str(cust.current_balance),
        }

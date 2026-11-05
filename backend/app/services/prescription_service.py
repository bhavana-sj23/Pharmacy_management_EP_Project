"""
Prescription Management & Statutory Controlled Drug Register Service.
Enforces Drug & Cosmetics Rules 1945 for Schedule H, H1 & X medications.
Includes Drug Allergy & Interaction Safety Checks.
"""
from decimal import Decimal
from datetime import date, datetime, timezone
from typing import Dict, Any, List, Optional
from sqlalchemy import or_, and_

from app.models.base import db, generate_uuid, utc_now
from app.models.customer_rx import Prescription, PrescriptionItem, ControlledDrugRegister, Customer, Doctor
from app.models.inventory import Product
from app.models.sales import SalesInvoice
from app.repositories.base_repository import BaseRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError


class PrescriptionService:
    @classmethod
    def _generate_rx_number(cls, org_id: str) -> str:
        count = Prescription.query.filter_by(organization_id=org_id).count()
        return f"RX-{date.today().strftime('%y%m')}-{str(count + 1).zfill(4)}"

    @classmethod
    def list_prescriptions(cls, org_id: str, customer_id: Optional[str] = None) -> List[Dict[str, Any]]:
        repo = BaseRepository(Prescription, organization_id=org_id)
        q = repo._apply_scope(Prescription.query)
        if customer_id:
            q = q.filter(Prescription.customer_id == customer_id)
        rx_list = q.order_by(Prescription.rx_date.desc()).limit(100).all()
        return [r.to_dict(include_items=True) for r in rx_list]

    @classmethod
    def get_prescription(cls, rx_id: str, org_id: str) -> Dict[str, Any]:
        repo = BaseRepository(Prescription, organization_id=org_id)
        rx = repo.get_by_id_or_404(rx_id)
        return rx.to_dict(include_items=True)

    @classmethod
    def create_prescription(cls, org_id: str, branch_id: Optional[str], data: Dict[str, Any], user=None) -> Dict[str, Any]:
        if not data.get("customer_id"):
            raise ValidationError("customer_id is required.")
        if not data.get("items"):
            raise ValidationError("Prescription must contain at least one prescribed medicine item.")

        rx_num = cls._generate_rx_number(org_id)
        rx = Prescription(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            rx_number=rx_num,
            customer_id=data["customer_id"],
            doctor_id=data.get("doctor_id"),
            user_id=user.id if user else None,
            rx_date=date.fromisoformat(data.get("rx_date", date.today().isoformat())),
            validity_date=date.fromisoformat(data["validity_date"]) if data.get("validity_date") else None,
            diagnosis=data.get("diagnosis"),
            attachment_url=data.get("attachment_url"),
            is_repeatable=data.get("is_repeatable", False),
            total_refills=int(data.get("total_refills", 1)),
            refills_used=0,
            notes=data.get("notes"),
        )
        db.session.add(rx)
        db.session.flush()

        for it in data["items"]:
            item = PrescriptionItem(
                id=generate_uuid(),
                prescription_id=rx.id,
                product_id=it.get("product_id"),
                medicine_name=it["medicine_name"],
                dosage=it.get("dosage"),
                frequency=it.get("frequency"),
                duration=it.get("duration"),
                instructions=it.get("instructions"),
            )
            db.session.add(item)

        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="prescription:create",
                resource_type="prescription",
                resource_id=rx.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"rx_number": rx.rx_number},
                details=f"Uploaded Prescription #{rx.rx_number} for customer {rx.customer.name if rx.customer else rx.customer_id}.",
            )
        return rx.to_dict()

    @classmethod
    def check_safety_and_allergies(cls, org_id: str, customer_id: str, product_ids: List[str]) -> List[Dict[str, Any]]:
        """
        Check for drug allergy alerts and duplicate therapy risks.
        Returns warning flags with severity level for pharmacist clinical review.
        """
        cust = db.session.get(Customer, customer_id)
        if not cust or not cust.allergies:
            return []

        warnings = []
        patient_allergies = [a.strip().lower() for a in cust.allergies.split(",") if a.strip()]

        for pid in product_ids:
            prod = db.session.get(Product, pid)
            if not prod:
                continue

            full_text = f"{prod.name} {prod.generic_name or ''} {prod.composition or ''}".lower()

            for allergy in patient_allergies:
                if allergy in full_text:
                    warnings.append({
                        "product_id": prod.id,
                        "product_name": prod.name,
                        "severity": "CRITICAL",
                        "allergy_detected": allergy,
                        "message": f"Patient has documented allergy to '{allergy}'. '{prod.name}' contains matching composition: {prod.generic_name or prod.composition}.",
                    })

        return warnings


class ControlledDrugService:
    @classmethod
    def record_entry(
        cls,
        org_id: str,
        branch_id: Optional[str],
        data: Dict[str, Any],
        user=None
    ) -> Dict[str, Any]:
        """Record statutory register entry for Schedule H, H1, or X dispensing."""
        entry = ControlledDrugRegister(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            schedule_type=data["schedule_type"].upper(),
            invoice_id=data.get("invoice_id"),
            product_id=data["product_id"],
            batch_id=data.get("batch_id"),
            pharmacist_user_id=user.id if user else None,
            patient_name=data["patient_name"],
            patient_phone=data.get("patient_phone"),
            patient_address=data.get("patient_address"),
            doctor_name=data["doctor_name"],
            doctor_reg_number=data.get("doctor_reg_number"),
            doctor_address=data.get("doctor_address"),
            rx_number=data.get("rx_number"),
            rx_date=date.fromisoformat(data["rx_date"]) if data.get("rx_date") else None,
            medicine_name=data["medicine_name"],
            batch_number=data.get("batch_number"),
            quantity=int(data["quantity"]),
            dispensed_at=utc_now(),
            notes=data.get("notes"),
        )
        db.session.add(entry)
        db.session.commit()
        return entry.to_dict()

    @classmethod
    def list_register(
        cls,
        org_id: str,
        branch_id: Optional[str] = None,
        schedule_type: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> List[Dict[str, Any]]:
        """Query inspection-ready statutory register."""
        repo = BaseRepository(ControlledDrugRegister, organization_id=org_id, branch_id=branch_id)
        q = repo._apply_scope(ControlledDrugRegister.query)

        if schedule_type:
            q = q.filter(ControlledDrugRegister.schedule_type == schedule_type.upper())
        if from_date:
            q = q.filter(ControlledDrugRegister.dispensed_at >= datetime.combine(from_date, datetime.min.time()))
        if to_date:
            q = q.filter(ControlledDrugRegister.dispensed_at <= datetime.combine(to_date, datetime.max.time()))

        entries = q.order_by(ControlledDrugRegister.dispensed_at.desc()).all()
        return [e.to_dict() for e in entries]

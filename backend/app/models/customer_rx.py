"""
Customer, Doctor Registry, Prescription Management, and Controlled Drugs Register (Schedule H, H1 & X) Models.
Compliant with Indian Drugs & Cosmetics Rules 1945.
All financial amounts use Numeric(12, 2) / Decimal.
"""
from decimal import Decimal
from datetime import date, datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Date, DateTime, ForeignKey, Index
from app.models.base import db, BaseModel, generate_uuid, utc_now

class Doctor(BaseModel):
    """Registered medical practitioner directory."""
    __tablename__ = "doctors"

    name = Column(String(150), nullable=False, index=True)
    reg_number = Column(String(100), nullable=True, index=True)     # State / National Medical Council Reg No
    qualification = Column(String(100), nullable=True)             # MBBS, MD, etc.
    specialization = Column(String(100), nullable=True)            # Cardiology, General Medicine, etc.
    hospital_name = Column(String(200), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(150), nullable=True)
    address = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    prescriptions = db.relationship("Prescription", backref="doctor", lazy="dynamic", primaryjoin="Doctor.id == Prescription.doctor_id")

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "name": self.name,
            "reg_number": self.reg_number,
            "qualification": self.qualification,
            "specialization": self.specialization,
            "hospital_name": self.hospital_name,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "is_active": self.is_active,
        })
        return d


class Customer(BaseModel):
    """Customer & Patient profiles with chronic medication, allergies and credit balance."""
    __tablename__ = "customers"

    name = Column(String(150), nullable=False, index=True)
    phone = Column(String(20), nullable=False, index=True)
    email = Column(String(150), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)

    # Health Profile
    allergies = Column(Text, nullable=True)                        # e.g., "Penicillin, Sulfa drugs"
    chronic_conditions = Column(Text, nullable=True)               # e.g., "Hypertension, Type 2 Diabetes"
    notes = Column(Text, nullable=True)
    primary_doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True)

    # Credit & Ledger
    credit_limit = Column(Numeric(12, 2), default=Decimal("5000.00"), nullable=False)
    current_balance = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False) # Outstanding udhaar balance
    loyalty_points = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    prescriptions = db.relationship("Prescription", backref="customer", lazy="dynamic", primaryjoin="Customer.id == Prescription.customer_id")
    ledger_entries = db.relationship("CustomerLedger", backref="customer", lazy="dynamic", primaryjoin="Customer.id == CustomerLedger.customer_id")

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "name": self.name,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "city": self.city,
            "pincode": self.pincode,
            "allergies": self.allergies,
            "chronic_conditions": self.chronic_conditions,
            "notes": self.notes,
            "primary_doctor_id": self.primary_doctor_id,
            "credit_limit": str(self.credit_limit),
            "current_balance": str(self.current_balance),
            "loyalty_points": self.loyalty_points,
            "is_active": self.is_active,
        })
        return d


class Prescription(BaseModel):
    """
    Prescription record linked to doctor and patient.
    Stores photo/PDF attachment path in private Supabase / local storage. No OCR required.
    """
    __tablename__ = "prescriptions"

    rx_number = Column(String(60), nullable=False, unique=True, index=True)
    customer_id = Column(String(36), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True) # Pharmacist who uploaded

    rx_date = Column(Date, nullable=False, default=date.today)
    validity_date = Column(Date, nullable=True)                     # Expiry of repeat dispensing
    diagnosis = Column(String(255), nullable=True)
    attachment_url = Column(String(500), nullable=True)             # Storage URL/path of photo/PDF

    is_repeatable = Column(Boolean, default=False, nullable=False)
    total_refills = Column(Integer, default=1, nullable=False)
    refills_used = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    notes = Column(Text, nullable=True)

    items = db.relationship(
        "PrescriptionItem",
        backref="prescription",
        lazy="joined",
        primaryjoin="Prescription.id == PrescriptionItem.prescription_id",
        cascade="all, delete-orphan",
    )

    def to_dict(self, include_items=True):
        d = super().to_dict()
        d.update({
            "rx_number": self.rx_number,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "customer_phone": self.customer.phone if self.customer else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.name if self.doctor else None,
            "doctor_reg": self.doctor.reg_number if self.doctor else None,
            "rx_date": self.rx_date.isoformat() if self.rx_date else None,
            "validity_date": self.validity_date.isoformat() if self.validity_date else None,
            "diagnosis": self.diagnosis,
            "attachment_url": self.attachment_url,
            "is_repeatable": self.is_repeatable,
            "total_refills": self.total_refills,
            "refills_used": self.refills_used,
            "is_active": self.is_active,
            "notes": self.notes,
        })
        if include_items:
            d["items"] = [item.to_dict() for item in self.items]
        return d


class PrescriptionItem(db.Model):
    """Line item / prescribed medication on an Rx."""
    __tablename__ = "prescription_items"

    id = Column(String(36), primary_key=True)
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    medicine_name = Column(String(255), nullable=False)
    dosage = Column(String(100), nullable=True)                     # e.g., "500mg"
    frequency = Column(String(100), nullable=True)                  # e.g., "1-0-1 after food"
    duration = Column(String(50), nullable=True)                    # e.g., "5 days"
    instructions = Column(String(255), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "prescription_id": self.prescription_id,
            "product_id": self.product_id,
            "medicine_name": self.medicine_name,
            "dosage": self.dosage,
            "frequency": self.frequency,
            "duration": self.duration,
            "instructions": self.instructions,
        }


class ControlledDrugRegister(BaseModel):
    """
    Statutory register for Schedule H, H1 & X drugs under Drugs & Cosmetics Rules 1945.
    Must record patient name, address, doctor name, registration number, medicine dispensed, quantity, date.
    Inspection-ready printable register.
    """
    __tablename__ = "controlled_drug_registers"

    schedule_type = Column(String(10), nullable=False, index=True)   # 'H', 'H1', 'X'
    invoice_id = Column(String(36), ForeignKey("sales_invoices.id", ondelete="SET NULL"), nullable=True, index=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="SET NULL"), nullable=True)
    pharmacist_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    patient_name = Column(String(150), nullable=False)
    patient_phone = Column(String(20), nullable=True)
    patient_address = Column(Text, nullable=True)

    doctor_name = Column(String(150), nullable=False)
    doctor_reg_number = Column(String(100), nullable=True)
    doctor_address = Column(Text, nullable=True)

    rx_number = Column(String(100), nullable=True)
    rx_date = Column(Date, nullable=True)

    medicine_name = Column(String(255), nullable=False)
    batch_number = Column(String(100), nullable=True)
    quantity = Column(Integer, nullable=False)
    dispensed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    notes = Column(Text, nullable=True)

    __table_args__ = (
        Index("ix_controlled_reg_org_sched", "organization_id", "schedule_type"),
        Index("ix_controlled_reg_date", "organization_id", "dispensed_at"),
    )

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "schedule_type": self.schedule_type,
            "invoice_id": self.invoice_id,
            "product_id": self.product_id,
            "batch_id": self.batch_id,
            "pharmacist_user_id": self.pharmacist_user_id,
            "patient_name": self.patient_name,
            "patient_phone": self.patient_phone,
            "patient_address": self.patient_address,
            "doctor_name": self.doctor_name,
            "doctor_reg_number": self.doctor_reg_number,
            "doctor_address": self.doctor_address,
            "rx_number": self.rx_number,
            "rx_date": self.rx_date.isoformat() if self.rx_date else None,
            "medicine_name": self.medicine_name,
            "batch_number": self.batch_number,
            "quantity": self.quantity,
            "dispensed_at": self.dispensed_at.isoformat() if self.dispensed_at else None,
            "notes": self.notes,
        })
        return d


class CustomerLedger(BaseModel):
    """Ledger of credit sales (udhaar) and payment repayments per customer."""
    __tablename__ = "customer_ledgers"

    customer_id = Column(String(36), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, index=True)
    invoice_id = Column(String(36), ForeignKey("sales_invoices.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    entry_type = Column(String(20), nullable=False)                 # 'credit_sale', 'payment', 'adjustment'
    amount = Column(Numeric(12, 2), nullable=False)                 # positive amount
    balance_after = Column(Numeric(12, 2), nullable=False)
    payment_mode = Column(String(30), nullable=True)                # 'cash', 'upi', 'card'
    reference_number = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "customer_id": self.customer_id,
            "invoice_id": self.invoice_id,
            "user_id": self.user_id,
            "entry_type": self.entry_type,
            "amount": str(self.amount),
            "balance_after": str(self.balance_after),
            "payment_mode": self.payment_mode,
            "reference_number": self.reference_number,
            "notes": self.notes,
        })
        return d

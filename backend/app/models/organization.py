import uuid
from sqlalchemy import Column, String, Boolean, Text, Integer, DateTime, ForeignKey
from app.models.base import db, BaseModel, generate_uuid, utc_now

class Organization(db.Model):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    legal_name = Column(String(255), nullable=True)
    gstin = Column(String(15), nullable=True)
    dl_number_20b = Column(String(50), nullable=True)
    dl_number_21b = Column(String(50), nullable=True)
    address_line1 = Column(String(255), nullable=True)
    address_line2 = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True, default="Karnataka")
    pincode = Column(String(10), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    currency = Column(String(10), default="INR", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    version = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    branches = db.relationship(
        "Branch",
        backref="organization",
        lazy="dynamic",
        primaryjoin="Organization.id == Branch.organization_id",
        cascade="all, delete-orphan",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "legal_name": self.legal_name,
            "gstin": self.gstin,
            "dl_number_20b": self.dl_number_20b,
            "dl_number_21b": self.dl_number_21b,
            "address_line1": self.address_line1,
            "address_line2": self.address_line2,
            "city": self.city,
            "state": self.state,
            "pincode": self.pincode,
            "phone": self.phone,
            "email": self.email,
            "currency": self.currency,
            "is_active": self.is_active,
            "version": self.version,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Branch(BaseModel):
    __tablename__ = "branches"

    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    code = Column(String(20), nullable=False)
    address_line = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True, default="Karnataka")
    pincode = Column(String(10), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    dl_number = Column(String(100), nullable=True)
    gstin = Column(String(15), nullable=True)
    is_headquarters = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    users = db.relationship(
        "User",
        backref="branch",
        lazy="dynamic",
        primaryjoin="Branch.id == User.branch_id",
    )

    def to_dict(self):
        data = super().to_dict()
        data["name"] = self.name
        data["code"] = self.code
        data["address_line"] = self.address_line
        data["city"] = self.city
        data["state"] = self.state
        data["pincode"] = self.pincode
        data["phone"] = self.phone
        data["email"] = self.email
        data["dl_number"] = self.dl_number
        data["gstin"] = self.gstin
        data["is_headquarters"] = self.is_headquarters
        data["is_active"] = self.is_active
        return data


class Setting(BaseModel):
    __tablename__ = "settings"

    category = Column(String(50), nullable=False, default="general")
    key = Column(String(100), nullable=False)
    value = Column(Text, nullable=True)
    description = Column(String(255), nullable=True)

    def to_dict(self):
        data = super().to_dict()
        data["category"] = self.category
        data["key"] = self.key
        data["value"] = self.value
        data["description"] = self.description
        return data

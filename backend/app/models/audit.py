import json
from sqlalchemy import Column, String, Text, DateTime, JSON
from app.models.base import db, BaseModel, generate_uuid, utc_now

class AuditLog(BaseModel):
    __tablename__ = "audit_logs"

    user_id = Column(String(36), nullable=True, index=True)
    user_name = Column(String(100), nullable=True)
    action = Column(String(100), nullable=False, index=True)  # e.g., auth:login, price:change, stock:adjust
    resource_type = Column(String(100), nullable=False, index=True)  # e.g., product, batch, bill, user
    resource_id = Column(String(36), nullable=True, index=True)
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(String(255), nullable=True)
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)
    details = Column(Text, nullable=True)

    def to_dict(self):
        data = super().to_dict()
        data["user_id"] = self.user_id
        data["user_name"] = self.user_name
        data["action"] = self.action
        data["resource_type"] = self.resource_type
        data["resource_id"] = self.resource_id
        data["ip_address"] = self.ip_address
        data["user_agent"] = self.user_agent
        data["old_values"] = self.old_values
        data["new_values"] = self.new_values
        data["details"] = self.details
        return data


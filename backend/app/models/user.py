import uuid
from datetime import datetime, timezone
import bcrypt
from sqlalchemy import Column, String, Boolean, Integer, DateTime, ForeignKey, Table
from app.models.base import db, BaseModel, generate_uuid, utc_now

role_permissions = Table(
    "role_permissions",
    db.metadata,
    Column("role_id", String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", String(36), ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)

class Role(db.Model):
    __tablename__ = "roles"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), nullable=True, index=True)
    name = Column(String(50), nullable=False)
    display_name = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    is_system_role = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    users = db.relationship("User", backref="role", lazy="dynamic", primaryjoin="Role.id == User.role_id")
    permissions = db.relationship("Permission", secondary=role_permissions, backref="roles", lazy="joined")

    def to_dict(self, include_permissions=True):
        res = {
            "id": self.id,
            "organization_id": self.organization_id,
            "name": self.name,
            "display_name": self.display_name,
            "description": self.description,
            "is_system_role": self.is_system_role,
        }
        if include_permissions:
            res["permissions"] = [p.to_dict() for p in self.permissions]
        return res


class Permission(db.Model):
    __tablename__ = "permissions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    code = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    module = Column(String(50), nullable=False, index=True)
    description = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "code": self.code,
            "name": self.name,
            "module": self.module,
            "description": self.description,
        }


class User(BaseModel):
    __tablename__ = "users"

    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    branch_id = Column(String(36), ForeignKey("branches.id", ondelete="SET NULL"), nullable=True, index=True)
    username = Column(String(50), nullable=False, index=True)
    email = Column(String(255), nullable=False, index=True)
    phone = Column(String(20), nullable=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    role_id = Column(String(36), ForeignKey("roles.id"), nullable=False, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_totp_enabled = Column(Boolean, default=False, nullable=False)
    totp_secret = Column(String(64), nullable=True)
    failed_login_attempts = Column(Integer, default=0, nullable=False)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    last_login_at = Column(DateTime(timezone=True), nullable=True)

    def set_password(self, password: str):
        salt = bcrypt.gensalt(rounds=12)
        self.password_hash = bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

    def check_password(self, password: str) -> bool:
        if not self.password_hash:
            return False
        return bcrypt.checkpw(password.encode("utf-8"), self.password_hash.encode("utf-8"))

    def has_permission(self, permission_code: str) -> bool:
        if not self.role:
            return False
        if self.role.name == "owner":
            return True
        return any(p.code == permission_code for p in self.role.permissions)

    def get_permission_codes(self) -> list:
        if not self.role:
            return []
        if self.role.name == "owner":
            all_perms = Permission.query.all()
            return [p.code for p in all_perms]
        return [p.code for p in self.role.permissions]

    def to_dict(self, include_role=True):
        data = super().to_dict()
        data.pop("password_hash", None)
        data.pop("totp_secret", None)
        if include_role and self.role:
            data["role"] = self.role.to_dict(include_permissions=False)
            data["permissions"] = self.get_permission_codes()
        return data

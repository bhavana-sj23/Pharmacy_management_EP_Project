from typing import Dict, Any, List, Optional
from app.models.user import User, Role
from app.repositories.user_repository import UserRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError

class UserService:
    @classmethod
    def list_users(cls, org_id: str, branch_id: Optional[str] = None, page: int = 1, per_page: int = 50):
        repo = UserRepository(organization_id=org_id, branch_id=branch_id)
        items, total = repo.list(page=page, per_page=per_page)
        return {
            "items": [u.to_dict(include_role=True) for u in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }

    @classmethod
    def get_user(cls, user_id: str, org_id: str) -> Dict[str, Any]:
        repo = UserRepository(organization_id=org_id)
        user = repo.get_by_id_or_404(user_id)
        return user.to_dict(include_role=True)

    @classmethod
    def create_user(cls, org_id: str, data: Dict[str, Any], current_user=None) -> Dict[str, Any]:
        repo = UserRepository(organization_id=org_id)
        
        required_fields = ["username", "email", "password", "full_name", "role_id"]
        for f in required_fields:
            if not data.get(f):
                raise ValidationError(f"Field '{f}' is required.")

        if repo.get_by_username(data["username"]):
            raise ValidationError(f"Username '{data['username']}' is already in use.")

        if repo.get_by_email(data["email"]):
            raise ValidationError(f"Email '{data['email']}' is already registered.")

        role = repo.get_role_by_id(data["role_id"])
        if not role:
            raise ValidationError("Specified role not found.")

        user = User(
            organization_id=org_id,
            branch_id=data.get("branch_id"),
            username=data["username"].strip().lower(),
            email=data["email"].strip().lower(),
            phone=data.get("phone"),
            full_name=data["full_name"].strip(),
            role_id=role.id,
            is_active=data.get("is_active", True),
        )
        user.set_password(data["password"])
        created = repo.create(user)

        if current_user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=created.branch_id,
                action="user:create",
                resource_type="user",
                resource_id=created.id,
                user_id=current_user.id,
                user_name=current_user.full_name,
                new_values={"username": created.username, "role": role.name, "email": created.email},
                details=f"Created staff account '{created.username}' with role '{role.display_name}'."
            )

        return created.to_dict(include_role=True)

    @classmethod
    def update_user(cls, user_id: str, org_id: str, data: Dict[str, Any], current_user=None) -> Dict[str, Any]:
        repo = UserRepository(organization_id=org_id)
        user = repo.get_by_id_or_404(user_id)
        old_values = user.to_dict(include_role=True)

        if "password" in data and data["password"]:
            user.set_password(data["password"])

        update_fields = {}
        for f in ["full_name", "phone", "email", "role_id", "branch_id", "is_active"]:
            if f in data:
                update_fields[f] = data[f]

        updated = repo.update(user, update_fields, expected_version=data.get("version"))

        if current_user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=user.branch_id,
                action="user:update",
                resource_type="user",
                resource_id=user.id,
                user_id=current_user.id,
                user_name=current_user.full_name,
                old_values=old_values,
                new_values=updated.to_dict(include_role=True),
                details=f"Updated staff account '{updated.username}'."
            )

        return updated.to_dict(include_role=True)


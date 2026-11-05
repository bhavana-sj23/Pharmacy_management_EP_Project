from typing import List, Dict, Any
from app.repositories.user_repository import UserRepository
from app.utils.errors import ForbiddenError

class RBACService:
    @staticmethod
    def get_user_permissions(user) -> List[str]:
        if not user:
            return []
        return user.get_permission_codes()

    @staticmethod
    def user_has_permission(user, permission_code: str) -> bool:
        if not user:
            return False
        return user.has_permission(permission_code)

    @staticmethod
    def user_has_any_permission(user, permission_codes: List[str]) -> bool:
        if not user:
            return False
        if user.role and user.role.name == "owner":
            return True
        user_perms = set(user.get_permission_codes())
        return any(code in user_perms for code in permission_codes)

    @staticmethod
    def user_has_role(user, role_names: List[str]) -> bool:
        if not user or not user.role:
            return False
        return user.role.name in [r.lower() for r in role_names]

    @classmethod
    def enforce_permission(cls, user, permission_code: str):
        if not cls.user_has_permission(user, permission_code):
            raise ForbiddenError(f"Permission denied. Required permission: '{permission_code}'.")

    @classmethod
    def enforce_role(cls, user, role_names: List[str]):
        if not cls.user_has_role(user, role_names):
            raise ForbiddenError(f"Role restricted. Required one of: {role_names}.")

    @classmethod
    def list_roles_and_permissions(cls) -> Dict[str, Any]:
        repo = UserRepository()
        roles = repo.list_roles()
        permissions = repo.list_permissions()
        return {
            "roles": [r.to_dict(include_permissions=True) for r in roles],
            "permissions": [p.to_dict() for p in permissions],
        }


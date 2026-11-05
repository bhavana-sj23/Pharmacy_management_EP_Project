from typing import Optional, List
from app.models.user import User, Role, Permission
from app.repositories.base_repository import BaseRepository

class UserRepository(BaseRepository[User]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(User, organization_id, branch_id)

    def get_by_username(self, username: str) -> Optional[User]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(User.username == username.strip().lower()).first()

    def get_by_email(self, email: str) -> Optional[User]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(User.email == email.strip().lower()).first()

    def get_role_by_name(self, role_name: str) -> Optional[Role]:
        return Role.query.filter(Role.name == role_name.strip().lower()).first()

    def get_role_by_id(self, role_id: str) -> Optional[Role]:
        return Role.query.filter(Role.id == role_id).first()

    def list_roles(self) -> List[Role]:
        return Role.query.all()

    def list_permissions(self) -> List[Permission]:
        return Permission.query.order_by(Permission.module, Permission.name).all()


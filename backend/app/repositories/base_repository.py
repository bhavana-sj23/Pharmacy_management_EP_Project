from datetime import datetime, timezone
from typing import Type, TypeVar, Generic, List, Optional, Tuple, Dict, Any
from sqlalchemy import select, func, and_
from app.models.base import db, BaseModel
from app.utils.errors import NotFoundError, ConflictError

T = TypeVar("T", bound=BaseModel)

class BaseRepository(Generic[T]):
    def __init__(self, model: Type[T], organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        self.model = model
        self.organization_id = organization_id
        self.branch_id = branch_id

    def _apply_scope(self, query):
        """Applies multi-tenant org and branch scoping plus soft-delete filtering."""
        conditions = []
        if hasattr(self.model, "deleted_at"):
            conditions.append(self.model.deleted_at.is_(None))
        if self.organization_id and hasattr(self.model, "organization_id"):
            conditions.append(self.model.organization_id == self.organization_id)
        if self.branch_id and hasattr(self.model, "branch_id"):
            conditions.append(
                db.or_(
                    self.model.branch_id == self.branch_id,
                    self.model.branch_id.is_(None)
                )
            )
        if conditions:
            query = query.filter(and_(*conditions))
        return query

    def get_by_id(self, entity_id: str) -> Optional[T]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(self.model.id == entity_id).first()

    def get_by_id_or_404(self, entity_id: str) -> T:
        entity = self.get_by_id(entity_id)
        if not entity:
            raise NotFoundError(f"{self.model.__name__} not found with id {entity_id}")
        return entity

    def list(
        self,
        filters: Optional[Dict[str, Any]] = None,
        page: int = 1,
        per_page: int = 50,
        order_by: Optional[Any] = None,
    ) -> Tuple[List[T], int]:
        query = self.model.query
        query = self._apply_scope(query)

        if filters:
            for key, val in filters.items():
                if hasattr(self.model, key) and val is not None:
                    query = query.filter(getattr(self.model, key) == val)

        total = query.count()

        if order_by is not None:
            query = query.order_by(order_by)
        elif hasattr(self.model, "created_at"):
            query = query.order_by(self.model.created_at.desc())

        items = query.offset((page - 1) * per_page).limit(per_page).all()
        return items, total

    def create(self, entity: T) -> T:
        if self.organization_id and hasattr(entity, "organization_id") and not entity.organization_id:
            entity.organization_id = self.organization_id
        if self.branch_id and hasattr(entity, "branch_id") and not entity.branch_id:
            entity.branch_id = self.branch_id
        db.session.add(entity)
        db.session.commit()
        return entity

    def update(self, entity: T, update_dict: Dict[str, Any], expected_version: Optional[int] = None) -> T:
        if expected_version is not None and hasattr(entity, "version"):
            if entity.version != expected_version:
                raise ConflictError(
                    f"Conflict detected. Expected version {expected_version}, but entity has version {entity.version}."
                )

        for key, val in update_dict.items():
            if hasattr(entity, key) and key not in ["id", "created_at", "organization_id"]:
                setattr(entity, key, val)

        if hasattr(entity, "version"):
            entity.version += 1
        if hasattr(entity, "updated_at"):
            entity.updated_at = datetime.now(timezone.utc)

        db.session.commit()
        return entity

    def soft_delete(self, entity: T) -> None:
        entity.soft_delete()
        db.session.commit()

    def hard_delete(self, entity: T) -> None:
        db.session.delete(entity)
        db.session.commit()


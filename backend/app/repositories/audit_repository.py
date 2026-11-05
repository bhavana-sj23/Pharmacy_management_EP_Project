from typing import Optional, List, Tuple, Any, Dict
from app.models.audit import AuditLog
from app.models.base import db
from app.repositories.base_repository import BaseRepository

class AuditRepository(BaseRepository[AuditLog]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(AuditLog, organization_id, branch_id)

    def log(
        self,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        user_id: Optional[str] = None,
        user_name: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        old_values: Optional[dict] = None,
        new_values: Optional[dict] = None,
        details: Optional[str] = None,
    ) -> AuditLog:
        audit_entry = AuditLog(
            organization_id=self.organization_id or "global",
            branch_id=self.branch_id,
            user_id=user_id,
            user_name=user_name,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            ip_address=ip_address,
            user_agent=user_agent,
            old_values=old_values,
            new_values=new_values,
            details=details,
        )
        db.session.add(audit_entry)
        db.session.commit()
        return audit_entry

    def list_logs(
        self,
        page: int = 1,
        per_page: int = 50,
        action: Optional[str] = None,
        resource_type: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> Tuple[List[AuditLog], int]:
        query = self.model.query
        query = self._apply_scope(query)

        if action:
            query = query.filter(AuditLog.action == action)
        if resource_type:
            query = query.filter(AuditLog.resource_type == resource_type)
        if user_id:
            query = query.filter(AuditLog.user_id == user_id)

        total = query.count()
        items = query.order_by(AuditLog.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
        return items, total


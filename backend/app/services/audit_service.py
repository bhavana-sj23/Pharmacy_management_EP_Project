from typing import Optional, Dict, Any
from flask import request
from app.repositories.audit_repository import AuditRepository

class AuditService:
    @staticmethod
    def _get_client_ip() -> str:
        if request:
            if request.headers.get("X-Forwarded-For"):
                return request.headers.get("X-Forwarded-For").split(",")[0].strip()
            return request.remote_addr or "127.0.0.1"
        return "127.0.0.1"

    @staticmethod
    def _get_user_agent() -> str:
        if request and request.headers.get("User-Agent"):
            return request.headers.get("User-Agent")[:250]
        return "Unknown"

    @classmethod
    def record_action(
        cls,
        organization_id: str,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        branch_id: Optional[str] = None,
        user_id: Optional[str] = None,
        user_name: Optional[str] = None,
        old_values: Optional[Dict[str, Any]] = None,
        new_values: Optional[Dict[str, Any]] = None,
        details: Optional[str] = None,
    ):
        repo = AuditRepository(organization_id=organization_id, branch_id=branch_id)
        return repo.log(
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            user_id=user_id,
            user_name=user_name,
            ip_address=cls._get_client_ip(),
            user_agent=cls._get_user_agent(),
            old_values=old_values,
            new_values=new_values,
            details=details,
        )

    @classmethod
    def list_logs(
        cls,
        organization_id: str,
        branch_id: Optional[str] = None,
        page: int = 1,
        per_page: int = 50,
        action: Optional[str] = None,
        resource_type: Optional[str] = None,
        user_id: Optional[str] = None,
    ):
        repo = AuditRepository(organization_id=organization_id, branch_id=branch_id)
        items, total = repo.list_logs(
            page=page,
            per_page=per_page,
            action=action,
            resource_type=resource_type,
            user_id=user_id,
        )
        return {
            "items": [item.to_dict() for item in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page if per_page else 1,
        }


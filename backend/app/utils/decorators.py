from functools import wraps
from flask import request, g
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from app.repositories.user_repository import UserRepository
from app.services.rbac_service import RBACService
from app.services.audit_service import AuditService
from app.utils.errors import UnauthorizedError, ForbiddenError

def get_current_user():
    verify_jwt_in_request()
    user_id = get_jwt_identity()
    if hasattr(g, "current_user") and g.current_user and g.current_user.id == user_id:
        return g.current_user
    repo = UserRepository()
    user = repo.get_by_id(user_id)
    if not user or not user.is_active:
        raise UnauthorizedError("User session is invalid or account is disabled.")
    g.current_user = user
    return user


def require_auth():
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            get_current_user()
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def permission_required(permission_code: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            RBACService.enforce_permission(user, permission_code)
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def role_required(*role_names: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            RBACService.enforce_role(user, list(role_names))
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def audit_logged(action: str, resource_type: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = getattr(g, "current_user", None)
            res = fn(*args, **kwargs)
            if user:
                AuditService.record_action(
                    organization_id=user.organization_id,
                    branch_id=user.branch_id,
                    user_id=user.id,
                    user_name=user.full_name,
                    action=action,
                    resource_type=resource_type,
                    details=f"Executed {fn.__name__} successfully."
                )
            return res
        return wrapper
    return decorator

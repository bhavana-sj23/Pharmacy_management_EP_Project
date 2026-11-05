from datetime import datetime, timedelta, timezone
from typing import Dict, Any, Tuple
from flask_jwt_extended import create_access_token, create_refresh_token, decode_token
from app.repositories.user_repository import UserRepository
from app.services.audit_service import AuditService
from app.utils.errors import UnauthorizedError, ValidationError, ForbiddenError
from app.models.base import db

class AuthService:
    MAX_FAILED_ATTEMPTS = 5
    LOCKOUT_MINUTES = 15

    @classmethod
    def authenticate(cls, username_or_email: str, password: str) -> Dict[str, Any]:
        if not username_or_email or not password:
            raise ValidationError("Username/email and password are required.")

        repo = UserRepository()
        user = repo.get_by_username(username_or_email) or repo.get_by_email(username_or_email)

        if not user:
            raise UnauthorizedError("Invalid credentials provided.")

        now = datetime.now(timezone.utc)

        # Check account lockout
        if user.locked_until and user.locked_until > now:
            minutes_left = int((user.locked_until - now).total_seconds() / 60) + 1
            raise ForbiddenError(f"Account temporarily locked due to failed attempts. Try again in {minutes_left} minutes.")

        if not user.is_active:
            raise ForbiddenError("This user account has been deactivated. Please contact your store administrator.")

        # Check password
        if not user.check_password(password):
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= cls.MAX_FAILED_ATTEMPTS:
                user.locked_until = now + timedelta(minutes=cls.LOCKOUT_MINUTES)
            db.session.commit()

            AuditService.record_action(
                organization_id=user.organization_id,
                branch_id=user.branch_id,
                user_id=user.id,
                user_name=user.full_name,
                action="auth:login:failed",
                resource_type="user",
                resource_id=user.id,
                details=f"Failed password attempt ({user.failed_login_attempts}/{cls.MAX_FAILED_ATTEMPTS})."
            )
            raise UnauthorizedError("Invalid credentials provided.")

        # Success - reset failed counters
        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
        db.session.commit()

        # Generate tokens
        additional_claims = {
            "org_id": user.organization_id,
            "branch_id": user.branch_id,
            "role": user.role.name if user.role else "cashier",
            "full_name": user.full_name,
        }

        access_token = create_access_token(identity=user.id, additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=user.id, additional_claims=additional_claims)

        AuditService.record_action(
            organization_id=user.organization_id,
            branch_id=user.branch_id,
            user_id=user.id,
            user_name=user.full_name,
            action="auth:login:success",
            resource_type="user",
            resource_id=user.id,
            details="User logged in successfully."
        )

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": user.to_dict(include_role=True),
        }

    @classmethod
    def refresh_session(cls, user_id: str) -> Dict[str, Any]:
        repo = UserRepository()
        user = repo.get_by_id(user_id)
        if not user or not user.is_active:
            raise UnauthorizedError("User is no longer active.")

        additional_claims = {
            "org_id": user.organization_id,
            "branch_id": user.branch_id,
            "role": user.role.name if user.role else "cashier",
            "full_name": user.full_name,
        }
        access_token = create_access_token(identity=user.id, additional_claims=additional_claims)
        return {
            "access_token": access_token,
            "user": user.to_dict(include_role=True),
        }

    @classmethod
    def change_password(cls, user, old_password: str, new_password: str) -> bool:
        if not user.check_password(old_password):
            raise ValidationError("Current password does not match.")
        if len(new_password) < 8:
            raise ValidationError("New password must be at least 8 characters long.")

        user.set_password(new_password)
        db.session.commit()

        AuditService.record_action(
            organization_id=user.organization_id,
            branch_id=user.branch_id,
            user_id=user.id,
            user_name=user.full_name,
            action="auth:password:changed",
            resource_type="user",
            resource_id=user.id,
            details="User password updated successfully."
        )
        return True


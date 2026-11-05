from typing import Dict, Any, List, Optional
from app.models.organization import Organization, Branch, Setting
from app.repositories.organization_repository import OrganizationRepository, BranchRepository, SettingRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError

class OrganizationService:
    @classmethod
    def get_organization(cls, org_id: Optional[str] = None) -> Dict[str, Any]:
        repo = OrganizationRepository()
        org = repo.get_by_id(org_id) if org_id else repo.get_first_active()
        if not org:
            raise NotFoundError("Organization profile not configured.")
        return org.to_dict()

    @classmethod
    def update_organization(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = OrganizationRepository()
        org = repo.get_by_id(org_id)
        if not org:
            raise NotFoundError("Organization not found.")

        old_values = org.to_dict()

        for field in [
            "name", "legal_name", "gstin", "dl_number_20b", "dl_number_21b",
            "address_line1", "address_line2", "city", "state", "pincode", "phone", "email"
        ]:
            if field in data:
                setattr(org, field, data[field])

        org.version += 1
        repo.save(org)

        if user:
            AuditService.record_action(
                organization_id=org.id,
                action="organization:update",
                resource_type="organization",
                resource_id=org.id,
                user_id=user.id,
                user_name=user.full_name,
                old_values=old_values,
                new_values=org.to_dict(),
                details="Updated store organization profile."
            )

        return org.to_dict()

    @classmethod
    def list_branches(cls, org_id: str) -> List[Dict[str, Any]]:
        repo = BranchRepository(organization_id=org_id)
        branches = repo.list_all_active()
        return [b.to_dict() for b in branches]

    @classmethod
    def get_branch(cls, branch_id: str, org_id: str) -> Dict[str, Any]:
        repo = BranchRepository(organization_id=org_id)
        branch = repo.get_by_id_or_404(branch_id)
        return branch.to_dict()

    @classmethod
    def create_branch(cls, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = BranchRepository(organization_id=org_id)
        if not data.get("name") or not data.get("code"):
            raise ValidationError("Branch name and unique code are required.")

        existing = repo.get_by_code(data["code"])
        if existing:
            raise ValidationError(f"Branch with code '{data['code']}' already exists.")

        branch = Branch(
            organization_id=org_id,
            name=data["name"],
            code=data["code"].upper(),
            address_line=data.get("address_line"),
            city=data.get("city"),
            state=data.get("state", "Karnataka"),
            pincode=data.get("pincode"),
            phone=data.get("phone"),
            email=data.get("email"),
            dl_number=data.get("dl_number"),
            gstin=data.get("gstin"),
            is_headquarters=data.get("is_headquarters", False),
            is_active=True,
        )
        created = repo.create(branch)

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=created.id,
                action="branch:create",
                resource_type="branch",
                resource_id=created.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values=created.to_dict(),
                details=f"Created new branch '{created.name}'."
            )

        return created.to_dict()

    @classmethod
    def update_branch(cls, branch_id: str, org_id: str, data: Dict[str, Any], user=None) -> Dict[str, Any]:
        repo = BranchRepository(organization_id=org_id)
        branch = repo.get_by_id_or_404(branch_id)
        old_values = branch.to_dict()

        expected_version = data.get("version")
        updated = repo.update(branch, data, expected_version=expected_version)

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="branch:update",
                resource_type="branch",
                resource_id=branch_id,
                user_id=user.id,
                user_name=user.full_name,
                old_values=old_values,
                new_values=updated.to_dict(),
                details=f"Updated branch '{updated.name}'."
            )

        return updated.to_dict()

    @classmethod
    def get_settings(cls, org_id: str, branch_id: Optional[str] = None) -> Dict[str, Any]:
        repo = SettingRepository(organization_id=org_id, branch_id=branch_id)
        return repo.get_all_dict()

    @classmethod
    def update_settings(cls, org_id: str, settings_dict: Dict[str, Any], branch_id: Optional[str] = None, user=None) -> Dict[str, Any]:
        repo = SettingRepository(organization_id=org_id, branch_id=branch_id)
        updated = {}
        for k, v in settings_dict.items():
            s = repo.set_setting(key=k, value=str(v), category="general")
            updated[k] = s.value

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="settings:update",
                resource_type="setting",
                user_id=user.id,
                user_name=user.full_name,
                new_values=updated,
                details="Updated store operational settings."
            )

        return updated


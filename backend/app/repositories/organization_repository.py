from typing import Optional, List
from app.models.organization import Organization, Branch, Setting
from app.models.base import db
from app.repositories.base_repository import BaseRepository

class OrganizationRepository:
    def get_by_id(self, org_id: str) -> Optional[Organization]:
        return Organization.query.filter(
            Organization.id == org_id,
            Organization.deleted_at.is_(None)
        ).first()

    def get_first_active(self) -> Optional[Organization]:
        return Organization.query.filter(
            Organization.is_active == True,
            Organization.deleted_at.is_(None)
        ).first()

    def save(self, org: Organization) -> Organization:
        db.session.add(org)
        db.session.commit()
        return org


class BranchRepository(BaseRepository[Branch]):
    def __init__(self, organization_id: Optional[str] = None):
        super().__init__(Branch, organization_id, None)

    def get_by_code(self, code: str) -> Optional[Branch]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(Branch.code == code.strip().upper()).first()

    def list_all_active(self) -> List[Branch]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(Branch.is_active == True).order_by(Branch.name.asc()).all()


class SettingRepository(BaseRepository[Setting]):
    def __init__(self, organization_id: Optional[str] = None, branch_id: Optional[str] = None):
        super().__init__(Setting, organization_id, branch_id)

    def get_setting(self, key: str) -> Optional[Setting]:
        query = self.model.query
        query = self._apply_scope(query)
        return query.filter(Setting.key == key).first()

    def get_all_dict(self) -> dict:
        query = self.model.query
        query = self._apply_scope(query)
        settings = query.all()
        return {s.key: s.value for s in settings}

    def set_setting(self, key: str, value: str, category: str = "general", description: Optional[str] = None) -> Setting:
        setting = self.get_setting(key)
        if setting:
            setting.value = value
            if description:
                setting.description = description
            setting.version += 1
        else:
            setting = Setting(
                organization_id=self.organization_id or "",
                branch_id=self.branch_id,
                category=category,
                key=key,
                value=value,
                description=description
            )
            db.session.add(setting)
        db.session.commit()
        return setting


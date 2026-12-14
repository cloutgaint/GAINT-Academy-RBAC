"""Phase 06-07 tables.

Additive only: Base.metadata.create_all creates missing tables but never alters
existing ones, so every new attribute lives in its own table keyed to the
existing tenant/user/group identifiers.
"""
import datetime as dt
from sqlalchemy import String, Text, DateTime, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base
from .models import utcnow


class InstitutionMembership(Base):
    """Access for a user to an institution other than their home tenant."""
    __tablename__ = "institution_memberships"
    __table_args__ = (UniqueConstraint("user_id", "tenant_id", name="uq_membership_user_tenant"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    role: Mapped[str] = mapped_column(String(80))
    campus_id: Mapped[int] = mapped_column()
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)


class CampusAssignment(Base):
    """Additional campuses a user may operate in within one tenant."""
    __tablename__ = "campus_assignments"
    __table_args__ = (UniqueConstraint("user_id", "tenant_id", "campus_code", name="uq_campus_assignment"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_code: Mapped[int] = mapped_column()
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)


class ActiveScope(Base):
    """Last institution/campus a user switched to; reused for new tokens."""
    __tablename__ = "user_active_scopes"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    tenant_id: Mapped[int] = mapped_column()
    campus_id: Mapped[int] = mapped_column()
    role: Mapped[str] = mapped_column(String(80))
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class HierarchyNode(Base):
    __tablename__ = "hierarchy_nodes"
    __table_args__ = (UniqueConstraint("tenant_id", "campus_id", "level", "code", name="uq_hierarchy_code"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(index=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("hierarchy_nodes.id"), nullable=True, index=True)
    level: Mapped[str] = mapped_column(String(40))
    code: Mapped[str] = mapped_column(String(80))
    name: Mapped[str] = mapped_column(String(180))


class GroupPlacement(Base):
    """Places an academic group (class/section) at a leaf of the hierarchy."""
    __tablename__ = "academic_group_placements"
    group_id: Mapped[int] = mapped_column(ForeignKey("academic_groups.id"), primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    node_id: Mapped[int] = mapped_column(ForeignKey("hierarchy_nodes.id"), index=True)


class InstitutionBranding(Base):
    __tablename__ = "institution_branding"
    tenant_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    display_name: Mapped[str] = mapped_column(String(180), default="")
    tagline: Mapped[str] = mapped_column(String(180), default="")
    primary_color: Mapped[str] = mapped_column(String(7), default="#3e63dd")
    accent_color: Mapped[str] = mapped_column(String(7), default="#37b7d8")
    logo_data_url: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class InstitutionOnboarding(Base):
    """Absent row = legacy/active institution."""
    __tablename__ = "institution_onboarding"
    tenant_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    status: Mapped[str] = mapped_column(String(20), default="Onboarding")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)


class PermissionOverride(Base):
    """Tenant-specific grant/deny on top of the built-in role policy.

    user_id NULL = applies to every user holding `role` in the tenant.
    """
    __tablename__ = "permission_overrides"
    __table_args__ = (UniqueConstraint("tenant_id", "role", "user_id", "page", "action", name="uq_permission_override"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    role: Mapped[str] = mapped_column(String(80))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    page: Mapped[str] = mapped_column(String(100))
    action: Mapped[str] = mapped_column(String(40))
    effect: Mapped[str] = mapped_column(String(10))
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

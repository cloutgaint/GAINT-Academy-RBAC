"""Additively reconcile databases with the current SQLAlchemy metadata."""

from alembic import op
from sqlalchemy import inspect

from app.database import Base
from app import models  # noqa: F401 - registers mapped tables
from app import tenancy_models  # noqa: F401 - registers tenant/audit tables
from app import account_erasure, communication, community, compliance, hr_models, identity_documents, transport  # noqa: F401

revision = "20261022_14"
down_revision = "20261022_13"
branch_labels = None
depends_on = None


def upgrade():
    """Create missing tables and add missing columns without dropping data."""
    bind = op.get_bind()
    existing_tables = set(inspect(bind).get_table_names())

    for table in Base.metadata.sorted_tables:
        if table.name not in existing_tables:
            table.create(bind=bind, checkfirst=True)

    inspector = inspect(bind)
    for table in Base.metadata.sorted_tables:
        existing_columns = {column["name"] for column in inspector.get_columns(table.name)}
        for column in table.columns:
            if column.name in existing_columns:
                continue
            addition = column.copy()
            # Existing rows cannot satisfy a newly introduced required field.
            addition.nullable = True
            op.add_column(table.name, addition)


def downgrade():
    # Dropping discovered tables or columns could destroy existing records.
    pass

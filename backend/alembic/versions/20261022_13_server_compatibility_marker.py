"""Recognize the migration revision already deployed on existing servers."""

revision = "20261022_13"
down_revision = "20261001_01"
branch_labels = None
depends_on = None


def upgrade():
    # Schema reconciliation is performed by the following additive revision.
    pass


def downgrade():
    # Never remove server data merely to cross the compatibility marker.
    pass

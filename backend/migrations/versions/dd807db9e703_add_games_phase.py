"""add games.phase

Revision ID: dd807db9e703
Revises: 264446412778
Create Date: 2026-12-29 16:42:28.051143

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'dd807db9e703'
down_revision: Union[str, Sequence[str], None] = '264446412778'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add the 'accusation' value to the gameh_status enum.

    Autogenerate cannot detect enum-value additions (it produced an empty
    upgrade), so this ALTER TYPE is hand-written. Postgres cannot run
    ADD VALUE inside a transaction block in older versions; Alembic's
    transactional DDL here is fine on modern Postgres/Neon.
    """
    op.execute("ALTER TYPE game_status ADD VALUE IF NOT EXISTS 'accusation'")


def downgrade() -> None:
    """Postgres cannot remove enum values, so downgrade is a no-op."""
    pass

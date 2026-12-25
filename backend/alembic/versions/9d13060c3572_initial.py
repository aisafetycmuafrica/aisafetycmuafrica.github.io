"""Establish the initial migration baseline before module tables are added."""

from typing import Sequence, Union

revision: str = "9d13060c3572"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the initial empty schema baseline."""


def downgrade() -> None:
    """Remove the initial empty schema baseline."""

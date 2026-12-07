"""Unifica el folio de la muestra y conserva su referencia anterior."""

import sqlalchemy as sa
from alembic import op

revision = "a83d41c7e692"
down_revision = "90ad21b48a2e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("reclamo", sa.Column("folio_anterior", sa.String(40), nullable=True))
    op.create_unique_constraint("uq_reclamo_folio_anterior", "reclamo", ["folio_anterior"])
    op.execute("""
        UPDATE reclamo
        SET folio_anterior = folio,
            folio = 'R-' || TO_CHAR(fecha_ingreso AT TIME ZONE 'America/Santiago', 'YYYY')
                || '-' || LPAD(id_reclamo::text, GREATEST(6, LENGTH(id_reclamo::text)), '0')
        WHERE origen <> 'historico' AND fecha_ingreso IS NOT NULL AND folio ~ '^SI1-[0-9]{4}$'
    """)


def downgrade() -> None:
    op.execute("UPDATE reclamo SET folio = folio_anterior WHERE folio_anterior IS NOT NULL")
    op.drop_constraint("uq_reclamo_folio_anterior", "reclamo", type_="unique")
    op.drop_column("reclamo", "folio_anterior")

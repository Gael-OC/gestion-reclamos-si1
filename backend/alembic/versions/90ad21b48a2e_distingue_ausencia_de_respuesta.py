"""Distingue en el historial las gestiones sin respuesta de la empresa."""

from alembic import op

revision = "90ad21b48a2e"
down_revision = "3bfc8fd12a01"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "UPDATE gestion SET accion = CASE accion "
        "WHEN 'respuesta_empresa' THEN 'sin_respuesta_empresa' "
        "WHEN 'otra_gestion_empresa' THEN 'otra_gestion_sin_respuesta_empresa' END "
        "WHERE accion IN ('respuesta_empresa', 'otra_gestion_empresa') "
        "AND detalle = 'La empresa no respondió a tiempo.'"
    )


def downgrade() -> None:
    op.execute(
        "UPDATE gestion SET accion = CASE accion "
        "WHEN 'sin_respuesta_empresa' THEN 'respuesta_empresa' "
        "WHEN 'otra_gestion_sin_respuesta_empresa' THEN 'otra_gestion_empresa' END "
        "WHERE accion IN ('sin_respuesta_empresa', 'otra_gestion_sin_respuesta_empresa')"
    )

"""Vincula el flujo del consumidor con el esquema existente."""

import sqlalchemy as sa
from alembic import op

revision = "3bfc8fd12a01"
down_revision = "21f41b2bb6ef"
branch_labels = None
depends_on = None

_PORTAL_COMPLETO = (
    "id_consumidor IS NOT NULL AND id_empresa IS NOT NULL "
    "AND id_comuna IS NOT NULL AND id_clasificacion IS NOT NULL "
    "AND id_estado IS NOT NULL AND asunto IS NOT NULL AND descripcion IS NOT NULL "
    "AND fecha_ingreso IS NOT NULL AND fecha_limite IS NOT NULL"
)


def upgrade() -> None:
    # Recrear el enum permite reclasificar los ingresos antiguos en la misma transacción.
    op.execute("ALTER TYPE origen_reclamo RENAME TO origen_reclamo_anterior")
    op.execute("CREATE TYPE origen_reclamo AS ENUM ('portal', 'historico', 'interno')")
    op.execute(
        "ALTER TABLE reclamo ALTER COLUMN origen TYPE origen_reclamo "
        "USING origen::text::origen_reclamo"
    )
    op.execute("DROP TYPE origen_reclamo_anterior")
    op.execute(
        "UPDATE reclamo SET origen = 'interno' WHERE origen = 'portal' "
        f"AND NOT ({_PORTAL_COMPLETO})"
    )
    op.create_check_constraint(
        "ck_reclamo_portal_completo", "reclamo", f"origen <> 'portal' OR ({_PORTAL_COMPLETO})"
    )
    op.create_index("ix_reclamo_id_consumidor", "reclamo", ["id_consumidor"])
    op.add_column(
        "reclamo",
        sa.Column(
            "antecedentes_recibidos", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )
    op.add_column("reclamo", sa.Column("operacion_portal", sa.Uuid()))
    op.create_unique_constraint(
        "uq_reclamo_operacion_portal", "reclamo", ["id_consumidor", "operacion_portal"]
    )
    op.execute(
        "INSERT INTO perfil (nombre) SELECT 'cliente' "
        "WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nombre = 'cliente')"
    )


def downgrade() -> None:
    # Se preservan usuarios y antecedentes. La API previa no reconoce el nuevo rol.
    op.execute(
        "UPDATE gestion SET accion = 'cambio_estado' "
        "WHERE accion IN ('solicitud_empresa', 'respuesta_empresa', "
        "'otra_gestion_empresa', 'antecedentes_recibidos')"
    )
    op.execute("UPDATE gestion SET accion = 'gestion' WHERE accion = 'revision'")
    op.drop_column("reclamo", "antecedentes_recibidos")
    op.drop_constraint("uq_reclamo_operacion_portal", "reclamo", type_="unique")
    op.drop_column("reclamo", "operacion_portal")
    op.drop_index("ix_reclamo_id_consumidor", "reclamo")
    op.drop_constraint("ck_reclamo_portal_completo", "reclamo", type_="check")
    op.execute("ALTER TYPE origen_reclamo RENAME TO origen_reclamo_ampliado")
    op.execute("CREATE TYPE origen_reclamo AS ENUM ('portal', 'historico')")
    op.execute(
        "ALTER TABLE reclamo ALTER COLUMN origen TYPE origen_reclamo "
        "USING (CASE origen::text WHEN 'interno' THEN 'portal' ELSE origen::text END)"
        "::origen_reclamo"
    )
    op.execute("DROP TYPE origen_reclamo_ampliado")

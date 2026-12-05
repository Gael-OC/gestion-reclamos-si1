"""Completa las columnas que usa el flujo interno de la API.

Revision ID: 21f41b2bb6ef
Revises: cd41e207cc7d
"""

import sqlalchemy as sa
from alembic import op

revision = "21f41b2bb6ef"
down_revision = "cd41e207cc7d"
branch_labels = None
depends_on = None

_CAMPOS_RECLAMO = (
    ("folio", sa.String(40)),
    ("registrado_por_id", sa.Integer()),
    ("consumidor_nombre", sa.String(160)),
    ("consumidor_rut", sa.String(16)),
    ("consumidor_correo", sa.String(254)),
    ("consumidor_telefono", sa.String(21)),
    ("empresa_nombre", sa.String(160)),
    ("empresa_rut", sa.String(16)),
    ("categoria", sa.String(160)),
    ("canal", sa.String(20)),
    ("actualizado_en", sa.DateTime(timezone=True)),
)
_ROLES = ("administrador", "supervisor", "funcionario")
_ESTADOS = (
    "ingresado",
    "pendiente_antecedentes",
    "asignado",
    "en_gestion",
    "esperando_empresa",
    "cerrado",
    "anulado",
)


def upgrade() -> None:
    op.add_column(
        "usuario", sa.Column("activo", sa.Boolean(), server_default=sa.true(), nullable=False)
    )
    op.alter_column("usuario", "correo", existing_type=sa.String(160), type_=sa.String(254))

    for nombre, tipo in _CAMPOS_RECLAMO:
        op.add_column("reclamo", sa.Column(nombre, tipo))
    op.create_unique_constraint("uq_reclamo_folio", "reclamo", ["folio"])
    op.create_foreign_key(
        "fk_reclamo_registrado_por", "reclamo", "usuario", ["registrado_por_id"], ["id_usuario"]
    )
    for columna in ("registrado_por_id", "id_responsable", "fecha_limite"):
        op.create_index(f"ix_reclamo_{columna}", "reclamo", [columna])
    for columna in ("fecha_ingreso", "fecha_cierre"):
        op.alter_column(
            "reclamo",
            columna,
            existing_type=sa.Date(),
            type_=sa.DateTime(timezone=True),
            postgresql_using=f"({columna}::timestamp AT TIME ZONE 'America/Santiago')",
        )
    op.alter_column("reclamo", "resultado", existing_type=sa.String(60), type_=sa.Text())

    for columna in ("id_funcionario_anterior", "id_funcionario_nuevo"):
        op.add_column("gestion", sa.Column(columna, sa.Integer()))
        op.create_foreign_key(
            f"fk_gestion_{columna}", "gestion", "usuario", [columna], ["id_usuario"]
        )
    op.alter_column(
        "gestion",
        "fecha",
        existing_type=sa.DateTime(),
        type_=sa.DateTime(timezone=True),
        postgresql_using="fecha AT TIME ZONE 'UTC'",
    )
    op.alter_column("gestion", "detalle", existing_type=sa.Text(), nullable=True)
    op.create_index("ix_gestion_id_reclamo", "gestion", ["id_reclamo"])

    # Se dejan intactos los registros de catálogo ingresados anteriormente.
    for tabla, nombres in (("perfil", _ROLES), ("estado", _ESTADOS)):
        for nombre in nombres:
            valor = op.inline_literal(nombre)
            catalogo = sa.table(tabla, sa.column("nombre", sa.String()))
            op.execute(
                catalogo.insert().from_select(
                    ["nombre"],
                    sa.select(valor).where(
                        ~sa.exists(sa.select(1).where(catalogo.c.nombre == valor))
                    ),
                )
            )


def downgrade() -> None:
    op.drop_index("ix_gestion_id_reclamo", table_name="gestion")
    op.execute("UPDATE gestion SET detalle = '' WHERE detalle IS NULL")
    op.alter_column("gestion", "detalle", existing_type=sa.Text(), nullable=False)
    op.alter_column(
        "gestion",
        "fecha",
        existing_type=sa.DateTime(timezone=True),
        type_=sa.DateTime(),
        postgresql_using="fecha AT TIME ZONE 'UTC'",
    )
    for columna in ("id_funcionario_nuevo", "id_funcionario_anterior"):
        op.drop_constraint(f"fk_gestion_{columna}", "gestion", type_="foreignkey")
        op.drop_column("gestion", columna)

    op.alter_column("reclamo", "resultado", existing_type=sa.Text(), type_=sa.String(60))
    for columna in ("fecha_cierre", "fecha_ingreso"):
        op.alter_column(
            "reclamo",
            columna,
            existing_type=sa.DateTime(timezone=True),
            type_=sa.Date(),
            postgresql_using=f"({columna} AT TIME ZONE 'America/Santiago')::date",
        )
    for columna in ("fecha_limite", "id_responsable", "registrado_por_id"):
        op.drop_index(f"ix_reclamo_{columna}", table_name="reclamo")
    op.drop_constraint("fk_reclamo_registrado_por", "reclamo", type_="foreignkey")
    op.drop_constraint("uq_reclamo_folio", "reclamo", type_="unique")
    for nombre, _ in reversed(_CAMPOS_RECLAMO):
        op.drop_column("reclamo", nombre)

    op.alter_column("usuario", "correo", existing_type=sa.String(254), type_=sa.String(160))
    op.drop_column("usuario", "activo")

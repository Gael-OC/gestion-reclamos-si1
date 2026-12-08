"""El supervisor administra las cuentas: se retira el perfil administrador.

Las cuentas de administrador sin registros asociados se eliminan; las que
tengan historial pasan a supervisor para conservar la trazabilidad.
"""

from alembic import op

revision = "b5e1c2d3f4a6"
down_revision = "a83d41c7e692"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        DELETE FROM usuario u
        USING perfil p
        WHERE u.id_perfil = p.id_perfil AND p.nombre = 'administrador'
          AND NOT EXISTS (SELECT 1 FROM reclamo r
                          WHERE u.id_usuario IN (r.id_consumidor, r.id_responsable,
                                                 r.registrado_por_id))
          AND NOT EXISTS (SELECT 1 FROM gestion g
                          WHERE u.id_usuario IN (g.id_usuario, g.id_funcionario_anterior,
                                                 g.id_funcionario_nuevo))
          AND NOT EXISTS (SELECT 1 FROM antecedente a WHERE a.id_autor = u.id_usuario)
    """)
    op.execute("""
        UPDATE usuario
        SET id_perfil = (SELECT id_perfil FROM perfil WHERE nombre = 'supervisor')
        WHERE id_perfil = (SELECT id_perfil FROM perfil WHERE nombre = 'administrador')
    """)
    op.execute("DELETE FROM perfil WHERE nombre = 'administrador'")


def downgrade() -> None:
    op.execute("""
        INSERT INTO perfil (nombre)
        SELECT 'administrador'
        WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nombre = 'administrador')
    """)

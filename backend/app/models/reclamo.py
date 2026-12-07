from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    false,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Reclamo(Base):
    """Conserva los catálogos y los datos informados al ingresar cada reclamo."""

    __tablename__ = "reclamo"
    __table_args__ = (
        UniqueConstraint("id_consumidor", "operacion_portal", name="uq_reclamo_operacion_portal"),
        CheckConstraint(
            "origen <> 'portal' OR (id_consumidor IS NOT NULL AND id_empresa IS NOT NULL "
            "AND id_comuna IS NOT NULL AND id_clasificacion IS NOT NULL "
            "AND id_estado IS NOT NULL AND asunto IS NOT NULL AND descripcion IS NOT NULL "
            "AND fecha_ingreso IS NOT NULL AND fecha_limite IS NOT NULL)",
            name="ck_reclamo_portal_completo",
        ),
    )

    id_reclamo: Mapped[int] = mapped_column(Integer, primary_key=True)
    folio: Mapped[str | None] = mapped_column(String(40), unique=True)
    folio_anterior: Mapped[str | None] = mapped_column(String(40), unique=True)
    id_consumidor: Mapped[int | None] = mapped_column(ForeignKey("usuario.id_usuario"), index=True)
    registrado_por_id: Mapped[int | None] = mapped_column(
        ForeignKey("usuario.id_usuario"), index=True
    )
    id_responsable: Mapped[int | None] = mapped_column(ForeignKey("usuario.id_usuario"), index=True)
    id_estado: Mapped[int | None] = mapped_column(ForeignKey("estado.id_estado"))
    id_empresa: Mapped[int | None] = mapped_column(ForeignKey("empresa.id_empresa"))
    id_clasificacion: Mapped[int | None] = mapped_column(
        ForeignKey("clasificacion.id_clasificacion")
    )
    id_comuna: Mapped[int | None] = mapped_column(ForeignKey("comuna.id_comuna"))
    asunto: Mapped[str | None] = mapped_column(String(150))
    descripcion: Mapped[str | None] = mapped_column(Text)
    consumidor_nombre: Mapped[str | None] = mapped_column(String(160))
    consumidor_rut: Mapped[str | None] = mapped_column(String(16))
    consumidor_correo: Mapped[str | None] = mapped_column(String(254))
    consumidor_telefono: Mapped[str | None] = mapped_column(String(21))
    empresa_nombre: Mapped[str | None] = mapped_column(String(160))
    empresa_rut: Mapped[str | None] = mapped_column(String(16))
    categoria: Mapped[str | None] = mapped_column(String(160))
    canal: Mapped[str | None] = mapped_column(String(20))
    fecha_ingreso: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    fecha_limite: Mapped[date | None] = mapped_column(Date, index=True)
    fecha_cierre: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    actualizado_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resultado: Mapped[str | None] = mapped_column(Text)
    origen: Mapped[str] = mapped_column(
        Enum("portal", "historico", "interno", name="origen_reclamo")
    )
    antecedentes_recibidos: Mapped[bool] = mapped_column(Boolean, server_default=false())
    operacion_portal: Mapped[UUID | None] = mapped_column(Uuid)

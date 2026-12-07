from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

from app.domain.enums import CanalIngreso, EstadoReclamo, OrigenReclamo, SituacionPlazo, TipoEvento
from app.schemas.usuarios import UsuarioResumen
from app.schemas.validadores import Correo, Rut

TextoCorto = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
TextoLargo = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=10, max_length=5000)
]
Comentario = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Telefono = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[\d\s-]{8,20}$")]


class _DatosReclamo(BaseModel):
    consumidor_nombre: TextoCorto
    consumidor_rut: Rut | None = None
    consumidor_correo: Correo | None = None
    consumidor_telefono: Telefono | None = None
    empresa_nombre: TextoCorto
    empresa_rut: Rut | None = None
    categoria: TextoCorto = Field(examples=["Telecomunicaciones"])
    descripcion: TextoLargo


class ReclamoCrear(_DatosReclamo):
    canal: CanalIngreso = CanalIngreso.PRESENCIAL


class ReclamoPortalCrear(BaseModel):
    operacion: UUID | None = None
    asunto: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    empresa: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    mercado: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    comuna: Literal[
        "Andacollo",
        "Canela",
        "Combarbalá",
        "Coquimbo",
        "Illapel",
        "La Higuera",
        "La Serena",
        "Los Vilos",
        "Monte Patria",
        "Ovalle",
        "Paiguano",
        "Punitaqui",
        "Río Hurtado",
        "Salamanca",
        "Vicuña",
    ]
    descripcion: TextoLargo


class AporteSolicitud(BaseModel):
    contenido: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)
    ]


class ReclamoActualizar(BaseModel):
    """Corrige datos del reclamo. Solo se modifican los campos enviados."""

    consumidor_nombre: TextoCorto | None = None
    consumidor_rut: Rut | None = None
    consumidor_correo: Correo | None = None
    consumidor_telefono: Telefono | None = None
    empresa_nombre: TextoCorto | None = None
    empresa_rut: Rut | None = None
    categoria: TextoCorto | None = None
    descripcion: TextoLargo | None = None


class PlazoLeer(BaseModel):
    fecha_limite: date
    dias_transcurridos: int = Field(description="Días corridos desde el ingreso (hasta el cierre).")
    dias_restantes: int | None = Field(
        description="Días corridos hasta la fecha límite; negativo si venció. Nulo si terminó."
    )
    situacion: SituacionPlazo


class ReclamoResumen(BaseModel):
    """Fila del listado de reclamos."""

    id: int
    folio: str
    asunto: str | None = None
    origen: OrigenReclamo = OrigenReclamo.INTERNO
    antecedentes_recibidos: bool = False
    estado: EstadoReclamo
    consumidor_nombre: str
    empresa_nombre: str
    categoria: str
    canal: CanalIngreso
    fecha_ingreso: datetime
    funcionario: UsuarioResumen | None
    plazo: PlazoLeer


class ReclamoDetalle(ReclamoResumen):
    comuna: str | None = None
    consumidor_rut: str | None
    consumidor_correo: str | None
    consumidor_telefono: str | None
    empresa_rut: str | None
    descripcion: str
    registrado_por: UsuarioResumen | None
    fecha_cierre: datetime | None
    resultado: str | None
    actualizado_en: datetime


class CambioEstadoSolicitud(BaseModel):
    estado: EstadoReclamo
    comentario: Comentario | None = Field(
        default=None,
        description="Obligatorio para cerrar, anular o pedir antecedentes.",
    )


class GestionSolicitud(BaseModel):
    descripcion: Comentario = Field(examples=["Se envió oficio a la empresa por correo."])
    accion: Literal["nota", "analizar", "solicitar_empresa", "registrar_respuesta"] = "nota"
    responder_antes_de: date | None = None
    respondio: bool | None = Field(
        default=None, description="Resultado del contacto al registrar la respuesta de la empresa."
    )
    otra_gestion: bool = False


class AsignacionSolicitud(BaseModel):
    funcionario_id: int
    motivo: Comentario | None = None


class EventoLeer(BaseModel):
    id: int
    tipo: TipoEvento
    fecha: datetime
    usuario: UsuarioResumen | None
    detalle: str | None
    estado_anterior: EstadoReclamo | None
    estado_nuevo: EstadoReclamo | None
    funcionario_anterior: UsuarioResumen | None
    funcionario_nuevo: UsuarioResumen | None


class ResumenPlazos(BaseModel):
    """Conteos a la fecha de corte sobre los reclamos visibles para el usuario."""

    fecha_corte: date
    activos: int
    sin_asignar: int
    en_plazo: int
    por_vencer: int
    vencidos: int

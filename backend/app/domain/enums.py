from enum import StrEnum


class Rol(StrEnum):
    """Roles de usuario (propuesta pendiente de confirmar por el equipo)."""

    ADMINISTRADOR = "administrador"
    SUPERVISOR = "supervisor"
    FUNCIONARIO = "funcionario"
    CLIENTE = "cliente"


class OrigenReclamo(StrEnum):
    PORTAL = "portal"
    INTERNO = "interno"
    HISTORICO = "historico"


class EstadoReclamo(StrEnum):
    """Estados del proceso; coinciden con `frontend/src/features/reclamos/estados.ts`."""

    INGRESADO = "ingresado"
    PENDIENTE_ANTECEDENTES = "pendiente_antecedentes"
    ASIGNADO = "asignado"
    EN_GESTION = "en_gestion"
    ESPERANDO_EMPRESA = "esperando_empresa"
    CERRADO = "cerrado"
    ANULADO = "anulado"

    @property
    def es_activo(self) -> bool:
        return self not in ESTADOS_FINALES


ESTADOS_FINALES = frozenset({EstadoReclamo.CERRADO, EstadoReclamo.ANULADO})
ESTADOS_ACTIVOS = frozenset(EstadoReclamo) - ESTADOS_FINALES


class CanalIngreso(StrEnum):
    WEB = "web"
    PRESENCIAL = "presencial"
    TELEFONO = "telefono"
    CORREO = "correo"


DETALLE_SIN_RESPUESTA = "La empresa no respondió a tiempo."


class TipoEvento(StrEnum):
    """Tipos de evento del historial de seguimiento de un reclamo."""

    CREACION = "creacion"
    ACTUALIZACION = "actualizacion"
    ASIGNACION = "asignacion"
    REASIGNACION = "reasignacion"
    CAMBIO_ESTADO = "cambio_estado"
    GESTION = "gestion"
    SOLICITUD_EMPRESA = "solicitud_empresa"
    RESPUESTA_EMPRESA = "respuesta_empresa"
    SIN_RESPUESTA_EMPRESA = "sin_respuesta_empresa"
    OTRA_GESTION_EMPRESA = "otra_gestion_empresa"
    OTRA_GESTION_SIN_RESPUESTA = "otra_gestion_sin_respuesta_empresa"
    ANTECEDENTES_RECIBIDOS = "antecedentes_recibidos"
    REVISION = "revision"


class SituacionPlazo(StrEnum):
    """Situación del plazo de gestión, calculada a la fecha de corte."""

    EN_PLAZO = "en_plazo"
    POR_VENCER = "por_vencer"
    VENCIDO = "vencido"
    CERRADO_EN_PLAZO = "cerrado_en_plazo"
    CERRADO_FUERA_DE_PLAZO = "cerrado_fuera_de_plazo"
    NO_APLICA = "no_aplica"

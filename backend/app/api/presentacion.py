"""Convierte entidades del dominio en los esquemas de respuesta de la API."""

from app.domain.entidades import EventoSeguimiento, Reclamo, Usuario
from app.domain.enums import TipoEvento
from app.repositories.base import Repositorios
from app.schemas.reclamos import EventoLeer, PlazoLeer, ReclamoDetalle, ReclamoResumen
from app.schemas.usuarios import UsuarioResumen
from app.services.control_plazos import ServicioPlazos


class Presentador:
    def __init__(self, repos: Repositorios, plazos: ServicioPlazos) -> None:
        self._plazos = plazos
        self._hoy = plazos.reloj.hoy()
        # Los usuarios son pocos: se cargan una vez para resolver nombres sin N consultas.
        self._usuarios = {u.id: u for u in repos.usuarios.listar()}

    def usuario(self, usuario_id: int | None) -> UsuarioResumen | None:
        usuario: Usuario | None = self._usuarios.get(usuario_id) if usuario_id else None
        return UsuarioResumen.model_validate(usuario) if usuario else None

    def plazo(self, reclamo: Reclamo) -> PlazoLeer:
        evaluacion = self._plazos.evaluar(reclamo, self._hoy)
        return PlazoLeer(
            fecha_limite=evaluacion.fecha_limite,
            dias_transcurridos=evaluacion.dias_transcurridos,
            dias_restantes=evaluacion.dias_restantes,
            situacion=evaluacion.situacion,
        )

    def resumen(self, reclamo: Reclamo, *, publico: bool = False) -> ReclamoResumen:
        return ReclamoResumen(**self._comunes(reclamo, publico=publico))

    def detalle(self, reclamo: Reclamo, *, publico: bool = False) -> ReclamoDetalle:
        return ReclamoDetalle(
            **self._comunes(reclamo, publico=publico),
            comuna=reclamo.comuna,
            consumidor_rut=reclamo.consumidor_rut,
            consumidor_correo=reclamo.consumidor_correo,
            consumidor_telefono=reclamo.consumidor_telefono,
            empresa_rut=reclamo.empresa_rut,
            descripcion=reclamo.descripcion,
            registrado_por=None if publico else self.usuario(reclamo.registrado_por_id),
            fecha_cierre=reclamo.fecha_cierre,
            resultado=reclamo.resultado,
            actualizado_en=reclamo.actualizado_en,
        )

    def evento(self, evento: EventoSeguimiento, *, publico: bool = False) -> EventoLeer:
        return EventoLeer(
            id=evento.id,
            tipo=evento.tipo,
            fecha=evento.fecha,
            usuario=None if publico else self.usuario(evento.usuario_id),
            detalle=None if publico and evento.tipo == TipoEvento.ASIGNACION else evento.detalle,
            estado_anterior=evento.estado_anterior,
            estado_nuevo=evento.estado_nuevo,
            funcionario_anterior=None if publico else self.usuario(evento.funcionario_anterior_id),
            funcionario_nuevo=None if publico else self.usuario(evento.funcionario_nuevo_id),
        )

    def _comunes(self, reclamo: Reclamo, *, publico: bool) -> dict:
        return {
            "id": reclamo.id,
            "folio": reclamo.folio,
            "asunto": reclamo.asunto,
            "origen": reclamo.origen,
            "antecedentes_recibidos": reclamo.antecedentes_recibidos,
            "estado": reclamo.estado,
            "consumidor_nombre": reclamo.consumidor_nombre,
            "empresa_nombre": reclamo.empresa_nombre,
            "categoria": reclamo.categoria,
            "canal": reclamo.canal,
            "fecha_ingreso": reclamo.fecha_ingreso,
            "funcionario": None if publico else self.usuario(reclamo.funcionario_id),
            "plazo": self.plazo(reclamo),
        }

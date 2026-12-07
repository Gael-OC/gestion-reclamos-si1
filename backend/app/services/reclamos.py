"""Gestión y seguimiento de reclamos."""

from collections.abc import Sequence
from dataclasses import dataclass

from app.core.errores import Conflicto, ReglaNegocio
from app.domain.entidades import AporteAntecedente, EventoSeguimiento, Reclamo, Usuario
from app.domain.enums import (
    DETALLE_SIN_RESPUESTA,
    ESTADOS_ACTIVOS,
    CanalIngreso,
    EstadoReclamo,
    OrigenReclamo,
    Rol,
    SituacionPlazo,
    TipoEvento,
)
from app.repositories.base import FiltroReclamos, OrdenReclamos
from app.schemas.reclamos import (
    GestionSolicitud,
    ReclamoActualizar,
    ReclamoCrear,
    ReclamoPortalCrear,
)
from app.services import permisos
from app.services.base import Servicio
from app.services.flujo_estados import validar_transicion
from app.services.plazos import calcular_fecha_limite, rango_fecha_limite


@dataclass(slots=True)
class CriteriosListado:
    estados: Sequence[EstadoReclamo] = ()
    funcionario_id: int | None = None
    sin_asignar: bool = False
    antecedentes_recibidos: bool | None = None
    situacion_plazo: SituacionPlazo | None = None
    texto: str | None = None
    orden: OrdenReclamos = "fecha_ingreso_desc"
    pagina: int = 1
    por_pagina: int = 20


class ServicioReclamos(Servicio):
    # ---- Consultas -------------------------------------------------------------

    def obtener(self, reclamo_id: int, usuario: Usuario, *, bloquear: bool = False) -> Reclamo:
        return permisos.exigir_visible(
            usuario, self.repos.reclamos.obtener(reclamo_id, bloquear=bloquear)
        )

    def listar(self, criterios: CriteriosListado, usuario: Usuario) -> tuple[list[Reclamo], int]:
        filtro = self.filtro_base(usuario)
        filtro.estados = list(criterios.estados)
        if usuario.rol != Rol.CLIENTE:
            filtro.funcionario_id = criterios.funcionario_id
        filtro.sin_asignar = criterios.sin_asignar
        filtro.antecedentes_recibidos = criterios.antecedentes_recibidos
        filtro.texto = criterios.texto
        filtro.orden = criterios.orden
        filtro.desplazamiento = (criterios.pagina - 1) * criterios.por_pagina
        filtro.limite = criterios.por_pagina
        if criterios.situacion_plazo is not None:
            self._aplicar_situacion(filtro, criterios.situacion_plazo)
        return self.repos.reclamos.buscar(filtro)

    def filtro_base(self, usuario: Usuario) -> FiltroReclamos:
        """Filtro que restringe a lo que el usuario puede ver."""
        filtro = FiltroReclamos()
        if usuario.rol == Rol.CLIENTE:
            filtro.consumidor_id = usuario.id
        elif not permisos.es_gestor(usuario):
            filtro.visible_para_usuario_id = usuario.id
        return filtro

    def _aplicar_situacion(self, filtro: FiltroReclamos, situacion: SituacionPlazo) -> None:
        if situacion in (
            SituacionPlazo.CERRADO_EN_PLAZO,
            SituacionPlazo.CERRADO_FUERA_DE_PLAZO,
            SituacionPlazo.NO_APLICA,
        ):
            raise ReglaNegocio("Solo se puede filtrar por en_plazo, por_vencer o vencido.")
        activos = ESTADOS_ACTIVOS
        filtro.estados = [e for e in filtro.estados if e in activos] or sorted(activos)
        filtro.fecha_limite_desde, filtro.fecha_limite_hasta = rango_fecha_limite(
            situacion, self.reloj.hoy(), self.settings.dias_alerta
        )

    def seguimiento(self, reclamo_id: int, usuario: Usuario) -> list[EventoSeguimiento]:
        self.obtener(reclamo_id, usuario)
        eventos = self.repos.eventos.listar_por_reclamo(reclamo_id)
        return [e for e in eventos if e.comunicable] if usuario.rol == Rol.CLIENTE else eventos

    # ---- Comandos --------------------------------------------------------------

    def crear(self, datos: ReclamoCrear, usuario: Usuario) -> Reclamo:
        permisos.exigir_rol(usuario, Rol.ADMINISTRADOR, Rol.SUPERVISOR, Rol.FUNCIONARIO)
        return self._crear(datos, usuario)

    def crear_portal(self, datos: ReclamoPortalCrear, usuario: Usuario) -> Reclamo:
        permisos.exigir_rol(usuario, Rol.CLIENTE)
        if datos.operacion is not None:
            self.repos.usuarios.obtener(usuario.id, bloquear=True)
            previos, _ = self.repos.reclamos.buscar(
                FiltroReclamos(consumidor_id=usuario.id, operacion_portal=datos.operacion, limite=1)
            )
            if previos:
                return previos[0]
        return self._crear(
            ReclamoCrear(
                consumidor_nombre=usuario.nombre,
                consumidor_correo=usuario.correo,
                empresa_nombre=datos.empresa,
                categoria=datos.mercado,
                descripcion=datos.descripcion,
                canal=CanalIngreso.WEB,
            ),
            usuario,
            portal=datos,
        )

    def _crear(
        self, datos: ReclamoCrear, usuario: Usuario, *, portal: ReclamoPortalCrear | None = None
    ) -> Reclamo:
        ahora = self.reloj.ahora()
        fecha_local = self.reloj.fecha_local(ahora)
        reclamo = self.repos.reclamos.crear(
            Reclamo(
                id=0,
                folio="",
                **datos.model_dump(),
                estado=EstadoReclamo.INGRESADO,
                registrado_por_id=usuario.id,
                fecha_ingreso=ahora,
                fecha_limite=calcular_fecha_limite(fecha_local, self.settings.plazo_dias),
                actualizado_en=ahora,
                origen=OrigenReclamo.PORTAL if portal else OrigenReclamo.INTERNO,
                consumidor_id=usuario.id if portal else None,
                asunto=portal.asunto if portal else None,
                comuna=portal.comuna if portal else None,
                operacion_portal=portal.operacion if portal else None,
            )
        )
        reclamo.folio = f"R-{fecha_local.year}-{reclamo.id:06d}"
        reclamo = self.repos.reclamos.guardar(reclamo)
        self.registrar_evento(
            reclamo, usuario, TipoEvento.CREACION, "Reclamo registrado.", comunicable=bool(portal)
        )
        return reclamo

    def actualizar(self, reclamo_id: int, datos: ReclamoActualizar, usuario: Usuario) -> Reclamo:
        reclamo = self._operable(reclamo_id, usuario)
        cambios = datos.model_dump(exclude_unset=True)
        obligatorios = {"consumidor_nombre", "empresa_nombre", "categoria", "descripcion"}
        cambios = {
            campo: valor
            for campo, valor in cambios.items()
            if getattr(reclamo, campo) != valor and not (valor is None and campo in obligatorios)
        }
        if not cambios:
            return reclamo
        for campo, valor in cambios.items():
            setattr(reclamo, campo, valor)
        reclamo.actualizado_en = self.reloj.ahora()
        reclamo = self.repos.reclamos.guardar(reclamo)
        detalle = "Campos actualizados: " + ", ".join(sorted(cambios)) + "."
        self.registrar_evento(reclamo, usuario, TipoEvento.ACTUALIZACION, detalle)
        return reclamo

    def cambiar_estado(
        self, reclamo_id: int, nuevo: EstadoReclamo, comentario: str | None, usuario: Usuario
    ) -> Reclamo:
        reclamo = self._operable(reclamo_id, usuario)
        if nuevo == EstadoReclamo.ANULADO:
            permisos.exigir_rol(usuario, Rol.ADMINISTRADOR, Rol.SUPERVISOR)
        if nuevo == EstadoReclamo.ASIGNADO:
            raise Conflicto("Para asignar un reclamo usa el endpoint de asignación.")
        comunicable = nuevo in (
            EstadoReclamo.CERRADO,
            EstadoReclamo.ANULADO,
            EstadoReclamo.PENDIENTE_ANTECEDENTES,
        )
        return self._transicion(reclamo, nuevo, comentario, usuario, comunicable=comunicable)[0]

    def _transicion(
        self,
        reclamo: Reclamo,
        nuevo: EstadoReclamo,
        comentario: str | None,
        usuario: Usuario,
        *,
        tipo: TipoEvento = TipoEvento.CAMBIO_ESTADO,
        comunicable: bool = False,
    ) -> tuple[Reclamo, EventoSeguimiento]:
        validar_transicion(reclamo, nuevo, comentario)
        anterior = reclamo.estado
        ahora = self.reloj.ahora()
        reclamo.estado = nuevo
        reclamo.actualizado_en = ahora
        if not nuevo.es_activo or nuevo == EstadoReclamo.PENDIENTE_ANTECEDENTES:
            reclamo.antecedentes_recibidos = False
        if nuevo in (EstadoReclamo.CERRADO, EstadoReclamo.ANULADO):
            reclamo.fecha_cierre = ahora
            reclamo.resultado = comentario
        reclamo = self.repos.reclamos.guardar(reclamo)
        evento = self.registrar_evento(
            reclamo,
            usuario,
            tipo,
            comentario,
            estado_anterior=anterior,
            estado_nuevo=nuevo,
            comunicable=comunicable,
        )
        return reclamo, evento

    def aportar_antecedente(self, reclamo_id: int, contenido: str, usuario: Usuario) -> Reclamo:
        permisos.exigir_rol(usuario, Rol.CLIENTE)
        reclamo = self.obtener(reclamo_id, usuario, bloquear=True)
        if reclamo.estado != EstadoReclamo.PENDIENTE_ANTECEDENTES:
            raise Conflicto("El caso no tiene una solicitud de antecedentes abierta.")
        self.repos.eventos.guardar_antecedente(
            AporteAntecedente(reclamo.id, usuario.id, self.reloj.ahora(), contenido)
        )
        reclamo.antecedentes_recibidos = True
        destino = EstadoReclamo.EN_GESTION if reclamo.funcionario_id else EstadoReclamo.INGRESADO
        return self._transicion(
            reclamo,
            destino,
            contenido,
            usuario,
            tipo=TipoEvento.ANTECEDENTES_RECIBIDOS,
            comunicable=True,
        )[0]

    def revisar_antecedentes(self, reclamo_id: int, usuario: Usuario) -> Reclamo:
        permisos.exigir_rol(usuario, Rol.SUPERVISOR, Rol.ADMINISTRADOR)
        reclamo = self._operable(reclamo_id, usuario)
        if not reclamo.antecedentes_recibidos or reclamo.funcionario_id is None:
            raise Conflicto("Corresponde revisar los antecedentes de un caso con responsable.")
        reclamo.antecedentes_recibidos = False
        reclamo.actualizado_en = self.reloj.ahora()
        reclamo = self.repos.reclamos.guardar(reclamo)
        self.registrar_evento(
            reclamo, usuario, TipoEvento.REVISION, "Antecedentes revisados.", comunicable=True
        )
        return reclamo

    def registrar_gestion(
        self, reclamo_id: int, descripcion: str, usuario: Usuario
    ) -> EventoSeguimiento:
        reclamo = self._operable(reclamo_id, usuario)
        reclamo.actualizado_en = self.reloj.ahora()
        self.repos.reclamos.guardar(reclamo)
        return self.registrar_evento(reclamo, usuario, TipoEvento.GESTION, descripcion)

    def ejecutar_gestion(
        self, reclamo_id: int, datos: GestionSolicitud, usuario: Usuario
    ) -> EventoSeguimiento:
        if datos.accion == "nota":
            return self.registrar_gestion(reclamo_id, datos.descripcion, usuario)
        reclamo = self._operable(reclamo_id, usuario)
        if datos.accion == "solicitar_empresa":
            fecha = datos.responder_antes_de
            if fecha is None or fecha < self.reloj.hoy():
                raise ReglaNegocio("Indica una fecha de respuesta igual o posterior a hoy.")
            return self._transicion(
                reclamo,
                EstadoReclamo.ESPERANDO_EMPRESA,
                f"Responder antes del {fecha:%d-%m-%Y}. {datos.descripcion}",
                usuario,
                tipo=TipoEvento.SOLICITUD_EMPRESA,
            )[1]
        if datos.accion == "registrar_respuesta":
            if reclamo.estado != EstadoReclamo.ESPERANDO_EMPRESA:
                raise Conflicto("El caso no está esperando una respuesta de la empresa.")
            respondio = datos.respondio
            if respondio is None:
                respondio = datos.descripcion != DETALLE_SIN_RESPUESTA
            if datos.otra_gestion:
                tipo = (
                    TipoEvento.OTRA_GESTION_EMPRESA
                    if respondio
                    else TipoEvento.OTRA_GESTION_SIN_RESPUESTA
                )
            else:
                tipo = (
                    TipoEvento.RESPUESTA_EMPRESA if respondio else TipoEvento.SIN_RESPUESTA_EMPRESA
                )
            return self._transicion(
                reclamo,
                EstadoReclamo.EN_GESTION,
                datos.descripcion,
                usuario,
                tipo=tipo,
            )[1]
        if reclamo.estado != EstadoReclamo.ASIGNADO:
            raise Conflicto("El caso debe estar asignado para registrar el análisis inicial.")
        return self._transicion(reclamo, EstadoReclamo.EN_GESTION, datos.descripcion, usuario)[1]

    # ---- Apoyo -----------------------------------------------------------------

    def _operable(self, reclamo_id: int, usuario: Usuario) -> Reclamo:
        reclamo = self.obtener(reclamo_id, usuario, bloquear=True)
        permisos.exigir_operable(usuario, reclamo)
        if not reclamo.estado.es_activo:
            raise Conflicto(f"El reclamo está {reclamo.estado} y no admite cambios.")
        if usuario.rol == Rol.FUNCIONARIO and reclamo.antecedentes_recibidos:
            raise Conflicto("Supervisión debe revisar los antecedentes antes de continuar.")
        return reclamo

    def registrar_evento(
        self,
        reclamo: Reclamo,
        usuario: Usuario,
        tipo: TipoEvento,
        detalle: str | None,
        **extra: object,
    ) -> EventoSeguimiento:
        return self.repos.eventos.agregar(
            EventoSeguimiento(
                id=0,
                reclamo_id=reclamo.id,
                tipo=tipo,
                fecha=self.reloj.ahora(),
                usuario_id=usuario.id,
                detalle=detalle,
                **extra,  # type: ignore[arg-type]
            )
        )

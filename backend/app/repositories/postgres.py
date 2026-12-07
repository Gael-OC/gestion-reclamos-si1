"""Repositorios PostgreSQL que comparten la transacción de la solicitud."""

from dataclasses import asdict, replace
from datetime import UTC

from psycopg.errors import UniqueViolation
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.core.errores import Conflicto, NoEncontrado
from app.domain.entidades import AporteAntecedente, EventoSeguimiento, Reclamo, Usuario
from app.domain.enums import (
    ESTADOS_ACTIVOS,
    CanalIngreso,
    EstadoReclamo,
    OrigenReclamo,
    Rol,
    TipoEvento,
)
from app.models import Antecedente, Clasificacion, Comuna, Empresa, Estado, Gestion, Perfil
from app.models import Reclamo as FilaReclamo
from app.models import Usuario as FilaUsuario
from app.repositories.base import FiltroReclamos, Repositorios


def _id_estado(sesion: Session, estado: EstadoReclamo) -> int:
    id_estado = sesion.scalar(
        select(Estado.id_estado).where(Estado.nombre == estado).order_by(Estado.id_estado).limit(1)
    )
    if id_estado is None:
        raise RuntimeError(f"Falta el estado {estado}. Aplica las migraciones de PostgreSQL.")
    return id_estado


def _id_perfil(sesion: Session, rol: Rol) -> int:
    id_perfil = sesion.scalar(
        select(Perfil.id_perfil).where(Perfil.nombre == rol).order_by(Perfil.id_perfil).limit(1)
    )
    if id_perfil is None:
        raise RuntimeError(f"Falta el perfil {rol}. Aplica las migraciones de PostgreSQL.")
    return id_perfil


def _usuario(fila: FilaUsuario, perfil: str) -> Usuario:
    return Usuario(
        id=fila.id_usuario,
        nombre=fila.nombre,
        correo=fila.correo,
        rol=Rol(perfil),
        hash_contrasena=fila.contrasena_hash,
        activo=fila.activo,
    )


class UsuarioRepositorySQL:
    def __init__(self, sesion: Session) -> None:
        self.sesion = sesion

    def _consulta(self):
        return (
            select(FilaUsuario, Perfil.nombre)
            .join(Perfil, FilaUsuario.id_perfil == Perfil.id_perfil)
            .where(Perfil.nombre.in_(list(Rol)))
        )

    def obtener(self, usuario_id: int, *, bloquear: bool = False) -> Usuario | None:
        consulta = self._consulta().where(FilaUsuario.id_usuario == usuario_id)
        if bloquear:
            consulta = consulta.with_for_update(of=FilaUsuario).execution_options(
                populate_existing=True
            )
        fila = self.sesion.execute(consulta).one_or_none()
        return _usuario(*fila) if fila else None

    def obtener_por_correo(self, correo: str) -> Usuario | None:
        fila = self.sesion.execute(
            self._consulta()
            .where(func.lower(FilaUsuario.correo) == correo.strip().lower())
            .order_by(FilaUsuario.id_usuario)
        ).first()
        return _usuario(*fila) if fila else None

    def listar(self, rol: Rol | None = None, activo: bool | None = None) -> list[Usuario]:
        consulta = self._consulta()
        if rol is not None:
            consulta = consulta.where(Perfil.nombre == rol)
        if activo is not None:
            consulta = consulta.where(FilaUsuario.activo == activo)
        return [
            _usuario(*fila)
            for fila in self.sesion.execute(
                consulta.order_by(FilaUsuario.nombre, FilaUsuario.id_usuario)
            )
        ]

    def crear(self, usuario: Usuario) -> Usuario:
        fila = FilaUsuario(
            id_perfil=_id_perfil(self.sesion, usuario.rol),
            nombre=usuario.nombre,
            correo=usuario.correo,
            contrasena_hash=usuario.hash_contrasena,
            activo=usuario.activo,
        )
        self.sesion.add(fila)
        self._flush()
        return _usuario(fila, usuario.rol)

    def _flush(self) -> None:
        try:
            self.sesion.flush()
        except IntegrityError as error:
            if (
                isinstance(error.orig, UniqueViolation)
                and error.orig.diag.constraint_name == "usuario_correo_key"
            ):
                raise Conflicto("Ya existe un usuario con ese correo.") from error
            raise

    def guardar(self, usuario: Usuario) -> Usuario:
        fila = self.sesion.get(FilaUsuario, usuario.id)
        if fila is None:
            raise NoEncontrado("Usuario no encontrado.")
        fila.id_perfil = _id_perfil(self.sesion, usuario.rol)
        fila.nombre = usuario.nombre
        fila.correo = usuario.correo
        fila.contrasena_hash = usuario.hash_contrasena
        fila.activo = usuario.activo
        self._flush()
        return _usuario(fila, usuario.rol)


def _reclamo(fila: FilaReclamo, estado: str, comuna: str | None) -> Reclamo:
    return Reclamo(
        id=fila.id_reclamo,
        folio=fila.folio,
        consumidor_nombre=fila.consumidor_nombre,
        empresa_nombre=fila.empresa_nombre,
        categoria=fila.categoria,
        descripcion=fila.descripcion,
        canal=CanalIngreso(fila.canal),
        estado=EstadoReclamo(estado),
        registrado_por_id=fila.registrado_por_id,
        fecha_ingreso=fila.fecha_ingreso.astimezone(UTC),
        fecha_limite=fila.fecha_limite,
        actualizado_en=fila.actualizado_en.astimezone(UTC),
        consumidor_rut=fila.consumidor_rut,
        consumidor_correo=fila.consumidor_correo,
        consumidor_telefono=fila.consumidor_telefono,
        empresa_rut=fila.empresa_rut,
        funcionario_id=fila.id_responsable,
        fecha_cierre=fila.fecha_cierre.astimezone(UTC) if fila.fecha_cierre else None,
        resultado=fila.resultado,
        origen=OrigenReclamo(fila.origen),
        consumidor_id=fila.id_consumidor,
        asunto=fila.asunto,
        comuna=comuna,
        antecedentes_recibidos=fila.antecedentes_recibidos,
        operacion_portal=fila.operacion_portal,
    )


class ReclamoRepositorySQL:
    def __init__(self, sesion: Session) -> None:
        self.sesion = sesion

    def _consulta(self):
        # Las filas históricas conservan sus campos originales hasta que se homologuen.
        return (
            select(FilaReclamo, Estado.nombre, Comuna.nombre)
            .join(Estado, FilaReclamo.id_estado == Estado.id_estado)
            .outerjoin(Comuna, FilaReclamo.id_comuna == Comuna.id_comuna)
            .where(
                FilaReclamo.origen != OrigenReclamo.HISTORICO,
                FilaReclamo.registrado_por_id.is_not(None),
                FilaReclamo.folio.is_not(None),
            )
        )

    def obtener(self, reclamo_id: int, *, bloquear: bool = False) -> Reclamo | None:
        consulta = self._consulta().where(FilaReclamo.id_reclamo == reclamo_id)
        if bloquear:
            consulta = consulta.with_for_update(of=FilaReclamo).execution_options(
                populate_existing=True
            )
        fila = self.sesion.execute(consulta).one_or_none()
        return _reclamo(*fila) if fila else None

    def buscar(self, filtro: FiltroReclamos) -> tuple[list[Reclamo], int]:
        consulta = self._consulta()
        if filtro.estados:
            consulta = consulta.where(Estado.nombre.in_(filtro.estados))
        if filtro.funcionario_id is not None:
            consulta = consulta.where(FilaReclamo.id_responsable == filtro.funcionario_id)
        if filtro.sin_asignar:
            consulta = consulta.where(FilaReclamo.id_responsable.is_(None))
        if filtro.consumidor_id is not None:
            consulta = consulta.where(FilaReclamo.id_consumidor == filtro.consumidor_id)
        if filtro.antecedentes_recibidos is not None:
            consulta = consulta.where(
                FilaReclamo.antecedentes_recibidos.is_(filtro.antecedentes_recibidos)
            )
        if filtro.operacion_portal is not None:
            consulta = consulta.where(FilaReclamo.operacion_portal == filtro.operacion_portal)
        if filtro.visible_para_usuario_id is not None:
            consulta = consulta.where(
                or_(
                    FilaReclamo.id_responsable == filtro.visible_para_usuario_id,
                    FilaReclamo.registrado_por_id == filtro.visible_para_usuario_id,
                )
            )
        if filtro.fecha_limite_desde is not None:
            consulta = consulta.where(FilaReclamo.fecha_limite >= filtro.fecha_limite_desde)
        if filtro.fecha_limite_hasta is not None:
            consulta = consulta.where(FilaReclamo.fecha_limite <= filtro.fecha_limite_hasta)
        if texto := (filtro.texto or "").strip().lower():
            campos = (
                FilaReclamo.folio,
                FilaReclamo.folio_anterior,
                FilaReclamo.consumidor_nombre,
                FilaReclamo.empresa_nombre,
                FilaReclamo.categoria,
                FilaReclamo.asunto,
            )
            consulta = consulta.where(
                or_(*(func.strpos(func.lower(campo), texto) > 0 for campo in campos))
            )

        total = self.sesion.scalar(select(func.count()).select_from(consulta.subquery())) or 0
        fecha = (
            FilaReclamo.fecha_ingreso
            if filtro.orden.startswith("fecha_ingreso")
            else FilaReclamo.fecha_limite
        )
        columnas = (fecha, FilaReclamo.id_reclamo)
        orden = (
            [columna.desc() for columna in columnas] if filtro.orden.endswith("_desc") else columnas
        )
        pagina = consulta.order_by(*orden).offset(filtro.desplazamiento).limit(filtro.limite)
        return [_reclamo(*fila) for fila in self.sesion.execute(pagina)], total

    def _campos(self, reclamo: Reclamo):
        campos = asdict(reclamo)
        campos.pop("id")
        campos.pop("comuna")
        campos["id_consumidor"] = campos.pop("consumidor_id")
        campos["id_responsable"] = campos.pop("funcionario_id")
        campos["id_estado"] = _id_estado(self.sesion, campos.pop("estado"))
        campos["folio"] = reclamo.folio or None
        return campos

    def crear(self, reclamo: Reclamo) -> Reclamo:
        fila = FilaReclamo(**self._campos(reclamo))
        if reclamo.origen == OrigenReclamo.PORTAL:
            self._vincular_catalogos(fila, reclamo.comuna)
        self.sesion.add(fila)
        self.sesion.flush()
        return replace(reclamo, id=fila.id_reclamo)

    def guardar(self, reclamo: Reclamo) -> Reclamo:
        fila = self.sesion.get(FilaReclamo, reclamo.id)
        if fila is None:
            raise NoEncontrado("Reclamo no encontrado.")
        cambio_catalogo = fila.origen == OrigenReclamo.PORTAL and (
            fila.empresa_nombre != reclamo.empresa_nombre or fila.categoria != reclamo.categoria
        )
        for nombre, valor in self._campos(reclamo).items():
            setattr(fila, nombre, valor)
        if cambio_catalogo:
            self._vincular_catalogos(fila, reclamo.comuna)
        self.sesion.flush()
        return _reclamo(fila, reclamo.estado, reclamo.comuna)

    def _vincular_catalogos(self, fila: FilaReclamo, nombre_comuna: str | None) -> None:
        # Serializa las altas de catálogos del portal sin imponer unicidad a datos históricos.
        self.sesion.execute(select(func.pg_advisory_xact_lock(1152027)))
        empresa = self.sesion.scalars(
            select(Empresa)
            .where(func.lower(Empresa.nombre) == func.lower(fila.empresa_nombre))
            .order_by(Empresa.id_empresa)
        ).first()
        comuna = self.sesion.scalars(
            select(Comuna)
            .where(Comuna.nombre == nombre_comuna, Comuna.region == "Coquimbo")
            .order_by(Comuna.id_comuna)
        ).first()
        clasificacion = self.sesion.scalars(
            select(Clasificacion)
            .where(
                Clasificacion.mercado == fila.categoria,
                Clasificacion.categoria == "General",
                Clasificacion.producto == "Sin especificar",
                Clasificacion.motivo == "Sin clasificar",
            )
            .order_by(Clasificacion.id_clasificacion)
        ).first()
        empresa = empresa or Empresa(nombre=fila.empresa_nombre)
        comuna = comuna or Comuna(nombre=nombre_comuna, region="Coquimbo")
        clasificacion = clasificacion or Clasificacion(
            mercado=fila.categoria,
            categoria="General",
            producto="Sin especificar",
            motivo="Sin clasificar",
        )
        self.sesion.add_all([empresa, comuna, clasificacion])
        self.sesion.flush()
        fila.id_empresa = empresa.id_empresa
        fila.id_comuna = comuna.id_comuna
        fila.id_clasificacion = clasificacion.id_clasificacion

    def contar_activos_por_funcionario(self) -> dict[int, int]:
        consulta = (
            self._consulta()
            .with_only_columns(FilaReclamo.id_responsable, func.count())
            .where(FilaReclamo.id_responsable.is_not(None), Estado.nombre.in_(ESTADOS_ACTIVOS))
            .group_by(FilaReclamo.id_responsable)
        )
        return {responsable: cantidad for responsable, cantidad in self.sesion.execute(consulta)}


class EventoRepositorySQL:
    def __init__(self, sesion: Session) -> None:
        self.sesion = sesion

    def agregar(self, evento: EventoSeguimiento) -> EventoSeguimiento:
        fila = Gestion(
            id_reclamo=evento.reclamo_id,
            id_usuario=evento.usuario_id,
            accion=evento.tipo,
            fecha=evento.fecha,
            detalle=evento.detalle,
            id_estado_anterior=_id_estado(self.sesion, evento.estado_anterior)
            if evento.estado_anterior
            else None,
            id_estado_nuevo=_id_estado(self.sesion, evento.estado_nuevo)
            if evento.estado_nuevo
            else None,
            id_funcionario_anterior=evento.funcionario_anterior_id,
            id_funcionario_nuevo=evento.funcionario_nuevo_id,
            comunicable=evento.comunicable,
        )
        self.sesion.add(fila)
        self.sesion.flush()
        return replace(evento, id=fila.id_gestion)

    def listar_por_reclamo(self, reclamo_id: int) -> list[EventoSeguimiento]:
        anterior, nuevo = aliased(Estado), aliased(Estado)
        consulta = (
            select(Gestion, anterior.nombre, nuevo.nombre)
            .outerjoin(anterior, Gestion.id_estado_anterior == anterior.id_estado)
            .outerjoin(nuevo, Gestion.id_estado_nuevo == nuevo.id_estado)
            .where(Gestion.id_reclamo == reclamo_id)
            .order_by(Gestion.fecha, Gestion.id_gestion)
        )
        return [
            EventoSeguimiento(
                id=fila.id_gestion,
                reclamo_id=fila.id_reclamo,
                usuario_id=fila.id_usuario,
                fecha=fila.fecha.astimezone(UTC),
                tipo=TipoEvento(fila.accion),
                detalle=fila.detalle,
                estado_anterior=EstadoReclamo(estado_anterior) if estado_anterior else None,
                estado_nuevo=EstadoReclamo(estado_nuevo) if estado_nuevo else None,
                funcionario_anterior_id=fila.id_funcionario_anterior,
                funcionario_nuevo_id=fila.id_funcionario_nuevo,
                comunicable=fila.comunicable,
            )
            for fila, estado_anterior, estado_nuevo in self.sesion.execute(consulta)
        ]

    def guardar_antecedente(self, antecedente: AporteAntecedente) -> None:
        self.sesion.add(
            Antecedente(
                id_reclamo=antecedente.reclamo_id,
                id_autor=antecedente.autor_id,
                fecha=antecedente.fecha.astimezone(UTC).replace(tzinfo=None),
                contenido=antecedente.contenido,
            )
        )
        self.sesion.flush()


def repositorios_sql(sesion: Session) -> Repositorios:
    return Repositorios(
        usuarios=UsuarioRepositorySQL(sesion),
        reclamos=ReclamoRepositorySQL(sesion),
        eventos=EventoRepositorySQL(sesion),
    )


def base_sin_usuarios(sesion: Session) -> bool:
    # Serializa la carga demo cuando dos procesos inician sobre una base vacía.
    sesion.execute(select(func.pg_advisory_xact_lock(1152026)))
    return sesion.scalar(select(FilaUsuario.id_usuario).limit(1)) is None

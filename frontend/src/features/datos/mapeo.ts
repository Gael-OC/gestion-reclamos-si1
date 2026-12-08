import type { Usuario } from '@/features/auth/model'
import type { EventoCliente } from '@/features/cliente/model'
import type {
  DetalleReclamo,
  EventoHistorial,
  TipoEvento,
} from '@/features/reclamos/detalle/detalle'
import type { ReclamoListado } from '@/features/reclamos/listado/model'
import { tituloEvento } from '@/features/interno/historialApi'
import type {
  DetalleReclamoApi,
  EventoApi,
  ReclamoApi,
} from '@/services/contratos'

/*
 * Traduce las respuestas de la API a las formas que usan las vistas. Las
 * reglas (estado, plazo, situación) vienen calculadas por el backend; aquí
 * solo se cambian nombres y formatos de fecha.
 */

const diaChile = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Fecha civil de Chile `AAAA-MM-DD` de una marca de tiempo ISO. */
export function fechaChile(iso: string) {
  return diaChile.format(new Date(iso))
}

function sumarDiasIso(iso: string, dias: number) {
  const fecha = new Date(`${iso}T12:00:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

/** `AAAA-MM-DD` → `DD-MM`. */
const diaMes = (iso: string) => iso.slice(8, 10) + '-' + iso.slice(5, 7)
/** `AAAA-MM-DD` → `DD-MM-AAAA`. */
export const fechaVista = (iso: string) => iso.split('-').reverse().join('-')

export function aListado(
  reclamo: ReclamoApi,
  usuario: Usuario | null,
): ReclamoListado {
  const { plazo } = reclamo
  const ingreso = fechaChile(reclamo.fecha_ingreso)
  const terminado = reclamo.estado === 'cerrado' || reclamo.estado === 'anulado'
  return {
    id: reclamo.folio,
    apiId: reclamo.id,
    asunto: reclamo.asunto ?? reclamo.categoria,
    empresa: reclamo.empresa_nombre,
    mercado: reclamo.categoria,
    comuna: '',
    responsableId: reclamo.funcionario ? String(reclamo.funcionario.id) : null,
    responsable: reclamo.funcionario?.nombre,
    antecedentesRecibidos: reclamo.antecedentes_recibidos,
    estado: reclamo.estado,
    fechaIngreso: ingreso,
    fechaLimite: plazo.fecha_limite,
    fechaCierre:
      reclamo.estado === 'cerrado'
        ? sumarDiasIso(ingreso, plazo.dias_transcurridos)
        : undefined,
    diasTranscurridos: plazo.dias_transcurridos,
    diasRestantes: terminado ? null : plazo.dias_restantes,
    atencion:
      plazo.situacion === 'en_plazo' ||
      plazo.situacion === 'por_vencer' ||
      plazo.situacion === 'vencido'
        ? plazo.situacion
        : 'no_aplica',
    cierreEnPlazo:
      reclamo.estado === 'cerrado'
        ? plazo.situacion === 'cerrado_en_plazo'
        : undefined,
    consumidor: reclamo.consumidor_nombre,
    clienteId: usuario?.rol === 'cliente' ? usuario.id : undefined,
  }
}

const TIPOS: Record<EventoApi['tipo'], TipoEvento> = {
  creacion: 'sistema',
  actualizacion: 'gestion',
  asignacion: 'gestion',
  reasignacion: 'gestion',
  cambio_estado: 'gestion',
  gestion: 'nota',
  solicitud_empresa: 'empresa',
  respuesta_empresa: 'empresa',
  sin_respuesta_empresa: 'empresa',
  otra_gestion_empresa: 'empresa',
  otra_gestion_sin_respuesta_empresa: 'empresa',
  antecedentes_recibidos: 'gestion',
  revision: 'gestion',
}

function titulo(evento: EventoApi) {
  if (
    (evento.tipo === 'asignacion' || evento.tipo === 'reasignacion') &&
    evento.funcionario_nuevo
  )
    return `${evento.tipo === 'asignacion' ? 'Asignado' : 'Reasignado'} a ${evento.funcionario_nuevo.nombre}`
  if (evento.tipo === 'gestion' && evento.detalle?.startsWith('Análisis'))
    return 'Análisis registrado'
  return tituloEvento(evento)
}

export function aHistorial(eventos: EventoApi[]): EventoHistorial[] {
  return eventos.map((evento) => ({
    registradoEn: Date.parse(evento.fecha),
    fecha: diaMes(fechaChile(evento.fecha)),
    titulo: titulo(evento),
    detalle: [evento.usuario?.nombre, evento.detalle]
      .filter(Boolean)
      .join(' · '),
    tipo: TIPOS[evento.tipo],
    solicitud:
      evento.tipo === 'cambio_estado' &&
      evento.estado_nuevo === 'pendiente_antecedentes',
    sinRespuestaEmpresa:
      evento.tipo === 'sin_respuesta_empresa' ||
      evento.tipo === 'otra_gestion_sin_respuesta_empresa',
  }))
}

/** Último registro de la empresa: decide el paso que sigue del funcionario. */
export function resultadoEmpresa(eventos: EventoApi[]) {
  const ultimo = [...eventos]
    .reverse()
    .find((evento) =>
      [
        'respuesta_empresa',
        'sin_respuesta_empresa',
        'otra_gestion_empresa',
        'otra_gestion_sin_respuesta_empresa',
        'solicitud_empresa',
      ].includes(evento.tipo),
    )
  return ultimo?.tipo === 'respuesta_empresa'
    ? ('respuesta' as const)
    : ultimo?.tipo === 'sin_respuesta_empresa'
      ? ('sin_respuesta' as const)
      : null
}

export function aDetalle(
  caso: DetalleReclamoApi,
  eventos: EventoApi[],
): DetalleReclamo {
  const terminado = caso.estado === 'cerrado' || caso.estado === 'anulado'
  return {
    id: caso.folio,
    asunto: caso.asunto ?? caso.categoria,
    empresa: caso.empresa_nombre,
    mercado: caso.categoria,
    comuna: caso.comuna ?? 'Sin comuna',
    consumidor: caso.consumidor_nombre,
    relato: caso.descripcion,
    estado: caso.estado,
    responsableId: caso.funcionario ? String(caso.funcionario.id) : null,
    responsable: caso.funcionario?.nombre ?? null,
    dias: terminado ? null : caso.plazo.dias_restantes,
    fechaIngreso: fechaVista(fechaChile(caso.fecha_ingreso)),
    fechaLimite: fechaVista(caso.plazo.fecha_limite),
    adjuntos: [],
    historial: aHistorial(eventos),
    respuestaEmpresa: resultadoEmpresa(eventos) !== null,
  }
}

/** Eventos comunicables tal como los muestra el portal del consumidor. */
export function aEventosCliente(eventos: EventoApi[]): EventoCliente[] {
  return eventos.map((evento) => {
    const tipo: EventoCliente['tipo'] =
      evento.tipo === 'creacion'
        ? 'registro'
        : evento.tipo === 'antecedentes_recibidos'
          ? 'antecedentes'
          : evento.tipo === 'cambio_estado' &&
              evento.estado_nuevo === 'pendiente_antecedentes'
            ? 'solicitud'
            : evento.tipo === 'cambio_estado' &&
                (evento.estado_nuevo === 'cerrado' ||
                  evento.estado_nuevo === 'anulado')
              ? 'resultado'
              : 'gestion'
    const titulos: Record<EventoCliente['tipo'], string> = {
      registro: 'Reclamo registrado',
      antecedentes: 'Antecedentes enviados',
      solicitud: 'Necesitamos más antecedentes',
      resultado:
        evento.estado_nuevo === 'anulado'
          ? 'Reclamo anulado'
          : 'Resultado de tu reclamo',
      gestion: tituloEvento(evento),
    }
    return {
      id: String(evento.id),
      registradoEn: Date.parse(evento.fecha),
      fecha: fechaChile(evento.fecha),
      titulo: titulos[tipo],
      descripcion:
        evento.detalle ??
        (tipo === 'registro'
          ? 'Recibimos los antecedentes de tu reclamo.'
          : 'Tu caso avanzó a una nueva etapa.'),
      tipo,
    }
  })
}

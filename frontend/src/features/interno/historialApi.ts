import { ESTADOS } from '@/features/reclamos/estados'
import type { EventoApi } from '@/services/contratos'

export const fechaCivil = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

export const fechaLocal = new Intl.DateTimeFormat('es-CL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'America/Santiago',
})

const fechaEvento = new Intl.DateTimeFormat('es-CL', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Santiago',
})

const titulos: Record<EventoApi['tipo'], string> = {
  creacion: 'Reclamo ingresado',
  actualizacion: 'Datos actualizados',
  asignacion: 'Reclamo asignado',
  reasignacion: 'Reasignación',
  cambio_estado: 'Cambio de estado',
  gestion: 'Nota interna',
  solicitud_empresa: 'Solicitud a la empresa registrada',
  respuesta_empresa: 'Respuesta registrada',
  sin_respuesta_empresa: 'Ausencia de respuesta registrada',
  otra_gestion_empresa: 'Respuesta registrada · requiere otra gestión',
  otra_gestion_sin_respuesta_empresa:
    'Ausencia de respuesta registrada · requiere otra gestión',
  antecedentes_recibidos: 'Antecedentes recibidos',
  revision: 'Antecedentes revisados',
}

export function eventoHistorial(evento: EventoApi, publico = false) {
  const cambio = evento.tipo === 'cambio_estado' && evento.estado_nuevo
  const titulosCambio = {
    pendiente_antecedentes: 'Solicitud de antecedentes',
    cerrado: 'Caso cerrado',
    anulado: 'Caso anulado',
  }
  const tituloCambio =
    cambio && cambio in titulosCambio
      ? titulosCambio[cambio as keyof typeof titulosCambio]
      : undefined
  return {
    fecha: fechaEvento.format(new Date(evento.fecha)),
    titulo: tituloCambio ?? titulos[evento.tipo],
    tipo:
      evento.tipo === 'creacion' ? ('sistema' as const) : ('gestion' as const),
    detalle: [
      !publico && evento.funcionario_nuevo?.nombre,
      !tituloCambio &&
        evento.estado_nuevo &&
        ESTADOS[evento.estado_nuevo].label,
      evento.detalle,
      !publico && evento.usuario?.nombre,
    ]
      .filter(Boolean)
      .join(' · '),
  }
}

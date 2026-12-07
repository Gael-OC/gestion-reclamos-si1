import { ESTADOS, type Estado } from '@/features/reclamos/estados'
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

const titulosCambio: Partial<Record<Estado, string>> = {
  pendiente_antecedentes: 'Solicitud de antecedentes',
  en_gestion: 'Caso en gestión',
  cerrado: 'Caso cerrado',
  anulado: 'Caso anulado',
}

export function tituloEvento(evento: EventoApi) {
  if (evento.tipo !== 'cambio_estado' || !evento.estado_nuevo)
    return titulos[evento.tipo]
  return (
    titulosCambio[evento.estado_nuevo] ?? ESTADOS[evento.estado_nuevo].label
  )
}

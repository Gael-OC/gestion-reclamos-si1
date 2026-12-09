import type { Estado } from '../estados'

export type TipoEvento = 'sistema' | 'gestion' | 'empresa' | 'nota' | 'hoy'

export type EventoHistorial = {
  registradoEn?: number
  fecha: string
  titulo: string
  detalle: string
  tipo: TipoEvento
  /** Pide antecedentes al consumidor: el portal lo muestra como solicitud. */
  solicitud?: boolean
  sinRespuestaEmpresa?: boolean
}

export type DetalleReclamo = {
  id: string
  asunto: string
  empresa: string
  mercado: string
  comuna: string
  consumidor: string
  relato: string
  estado: Estado
  responsableId: string | null
  responsable: string | null
  dias: number | null
  fechaIngreso: string
  fechaLimite: string
  adjuntos: string[]
  historial: EventoHistorial[]
  respuestaEmpresa: boolean
}

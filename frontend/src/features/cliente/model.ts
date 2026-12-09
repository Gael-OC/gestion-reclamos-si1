import type { ReclamoListado } from '@/features/reclamos/listado/model'

export type AdjuntoCliente = { nombre: string; tamano: number; tipo: string }

export type EventoCliente = {
  registradoEn?: number
  id: string
  fecha: string
  titulo: string
  descripcion: string
  tipo: 'registro' | 'gestion' | 'solicitud' | 'antecedentes' | 'resultado'
  adjuntos?: AdjuntoCliente[]
}

export function estaActivo(reclamo: ReclamoListado) {
  return reclamo.estado !== 'cerrado' && reclamo.estado !== 'anulado'
}

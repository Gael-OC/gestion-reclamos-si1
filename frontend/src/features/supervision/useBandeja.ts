import { useReclamos } from '@/features/datos/context'
import type { ReclamoListado } from '@/features/reclamos/listado/model'

export type IngresoBandeja = {
  id: string
  apiId: number
  asunto: string
  empresa: string
  mercado: string
  consumidor: string
  /** Días hasta la fecha límite (negativo si venció). */
  dias: number
  fechaIngreso: string
  tipo: 'nuevo' | 'antecedentes'
  /** Responsable actual, si el aporte llegó a un caso ya asignado. */
  responsable?: string
}

function aIngreso(
  row: ReclamoListado,
  tipo: IngresoBandeja['tipo'],
): IngresoBandeja {
  return {
    id: row.id,
    apiId: row.apiId,
    asunto: row.asunto,
    empresa: row.empresa,
    mercado: row.mercado,
    consumidor: row.consumidor ?? 'Consumidor',
    dias: row.diasRestantes ?? 0,
    fechaIngreso: row.fechaIngreso,
    tipo,
    responsable: row.responsable,
  }
}

/**
 * Bandeja de revisión del supervisor (actividades 2 a 6 del BPMN): los
 * ingresos sin responsable y los casos con antecedentes recién aportados por
 * el consumidor. Primero los de menor plazo.
 */
export function useBandeja() {
  const { reclamos, equipo } = useReclamos()
  const ingresos: IngresoBandeja[] = [
    ...reclamos
      .filter(
        (row) =>
          row.estado === 'ingresado' &&
          row.responsableId === null &&
          !row.antecedentesRecibidos,
      )
      .map((row) => aIngreso(row, 'nuevo')),
    ...reclamos
      .filter(
        (row) =>
          row.antecedentesRecibidos &&
          row.estado !== 'cerrado' &&
          row.estado !== 'anulado',
      )
      .map((row) => aIngreso(row, 'antecedentes')),
  ].sort((a, b) => a.dias - b.dias || a.id.localeCompare(b.id))

  return {
    ingresos,
    nuevos: ingresos.filter((item) => item.tipo === 'nuevo').length,
    antecedentes: ingresos.filter((item) => item.tipo === 'antecedentes')
      .length,
    equipo,
  }
}

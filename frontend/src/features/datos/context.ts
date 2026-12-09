import { createContext, useContext } from 'react'
import type { ReclamoListado } from '@/features/reclamos/listado/model'
import type { ResumenPlazosApi } from '@/services/contratos'

/** Funcionario con su carga y riesgo al corte (KPI 5, 4 y 6 por persona). */
export type Funcionario = {
  id: string
  nombre: string
  activos: number
  porVencer: number
  vencidos: number
}

export type Etapa = { label: string; value: number }

export type DatosReclamos = {
  /** Ya terminó la primera carga (con o sin error). */
  listo: boolean
  error?: string
  recargar: () => Promise<void>
  /** Reclamos visibles para la sesión, según los permisos de la API. */
  reclamos: ReclamoListado[]
  /** Conteos de `GET /plazos/resumen`, calculados por el backend. */
  resumen: ResumenPlazosApi | null
  /** Funcionarios activos con su carga (solo supervisión y administración). */
  equipo: Funcionario[]
  sinAsignar: {
    total: number
    ingresados: number
    pendientes: number
    vencidos: number
    porVencer: number
  }
  activos: {
    total: number
    sinAsignar: number
    etapas: Etapa[]
    estados: Etapa[]
  }
  porFolio: (folio: string | undefined) => ReclamoListado | undefined
}

export const DatosContext = createContext<DatosReclamos | null>(null)

export function useReclamos() {
  const datos = useContext(DatosContext)
  if (!datos) throw new Error('Las vistas requieren el proveedor de reclamos')
  return datos
}

import { useCallback } from 'react'
import { useAuth } from '@/features/auth/context'
import { useReclamos } from '@/features/datos/context'
import { resultadoEmpresa } from '@/features/datos/mapeo'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import type { Estado } from '@/features/reclamos/estados'
import type { EventoApi } from '@/services/contratos'
import { PASO, proximoPaso } from './pasos'

export type CasoPrioritario = {
  id: string
  apiId: number
  asunto: string
  empresa: string
  mercado: string
  estado: Estado
  dias: number
}

const ETAPAS = [
  { estado: 'asignado', label: 'Asignados', hint: 'Por iniciar' },
  {
    estado: 'en_gestion',
    label: 'En gestión',
    hint: 'Usted está trabajando en ellos',
  },
  {
    estado: 'esperando_empresa',
    label: 'Esperando empresa',
    hint: 'Revise si respondieron',
  },
  {
    estado: 'pendiente_antecedentes',
    label: 'Esperando consumidor',
    hint: 'Pidió antecedentes',
  },
] as const

/**
 * Casos del funcionario de la sesión. La API ya entrega solo los suyos;
 * aquí se ordenan por plazo y se cuentan por etapa y riesgo (KPI 2, 4 y 6
 * de su cartera).
 */
export function useMisCasos() {
  const { usuario } = useAuth()
  const { reclamos } = useReclamos()
  const mios = reclamos.filter((row) => row.responsableId === usuario?.id)
  const activos = mios.filter((row) => row.diasRestantes !== null)

  const prioridad: CasoPrioritario[] = activos
    .map((row) => ({
      id: row.id,
      apiId: row.apiId,
      asunto: row.asunto,
      empresa: row.empresa,
      mercado: row.mercado,
      estado: row.estado,
      dias: row.diasRestantes ?? 0,
    }))
    .sort((a, b) => a.dias - b.dias)

  const etapas = ETAPAS.map((etapa) => ({
    ...etapa,
    value: activos.filter((row) => row.estado === etapa.estado).length,
  })).filter(
    (etapa) => etapa.value > 0 || etapa.estado !== 'pendiente_antecedentes',
  )

  const cerrados = mios
    .filter((row) => row.estado === 'cerrado')
    .map((row) => ({
      id: row.id,
      asunto: row.asunto,
      empresa: row.empresa,
      fechaCierre: row.fechaCierre ?? row.fechaIngreso,
      diasGestion: row.diasTranscurridos ?? 0,
      enPlazo: Boolean(row.cierreEnPlazo),
    }))
    .sort((a, b) => b.fechaCierre.localeCompare(a.fechaCierre))

  return {
    nombre: usuario?.nombre ?? '',
    activos: activos.length,
    vencidos: activos.filter((row) => row.atencion === 'vencido').length,
    porVencer: activos.filter((row) => row.atencion === 'por_vencer').length,
    etapas,
    prioridad,
    porIniciar: activos.filter((row) => row.estado === 'asignado').length,
    cerrados,
  }
}

/**
 * Paso que sigue en cada caso. En gestión depende de lo último que registró
 * la empresa, por eso se consulta el seguimiento solo de esos casos.
 */
export function usePasos(casos: CasoPrioritario[]) {
  const solicitar = useApiInterna()
  const enGestion = casos
    .filter((caso) => caso.estado === 'en_gestion')
    .map((caso) => caso.apiId)
  const clave = enGestion.join(',')
  const consultar = useCallback(
    async (signal: AbortSignal) => {
      const ids = clave ? clave.split(',').map(Number) : []
      const eventos = await Promise.all(
        ids.map((id) =>
          solicitar<EventoApi[]>(`/reclamos/${id}/seguimiento`, { signal }),
        ),
      )
      return new Map(ids.map((id, i) => [id, resultadoEmpresa(eventos[i])]))
    },
    [clave, solicitar],
  )
  const { datos } = useConsulta(consultar)
  return (caso: CasoPrioritario) => {
    if (caso.estado === 'en_gestion' && !datos) return '…'
    const accion = proximoPaso(
      caso.estado,
      datos?.get(caso.apiId) ?? null,
      caso.empresa,
    ).accion
    return accion ? PASO[accion] : ''
  }
}

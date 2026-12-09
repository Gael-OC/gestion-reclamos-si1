import { useCallback, useMemo } from 'react'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import type { NuevoReclamoDatos } from '@/features/reclamos/listado/model'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'
import { useReclamos } from './context'
import { aDetalle } from './mapeo'

/** Cuerpo de `POST /reclamos/{id}/gestiones` (actividades 7 a 9 del BPMN). */
export type Gestion =
  | { accion: 'nota' | 'analizar'; descripcion: string }
  | {
      accion: 'solicitar_empresa'
      descripcion: string
      /** `AAAA-MM-DD`. */
      responder_antes_de: string
    }
  | {
      accion: 'registrar_respuesta'
      descripcion: string
      respondio: boolean
      otra_gestion: boolean
    }

/**
 * Operaciones del proceso. Cada una llama a la API, que valida permisos y
 * transiciones, y luego vuelve a cargar los reclamos. Si la API rechaza la
 * operación, la promesa falla con el mensaje para mostrar.
 */
export function useAcciones() {
  const solicitar = useApiInterna()
  const { recargar } = useReclamos()

  const enviar = useCallback(
    async <T = unknown>(ruta: string, cuerpo: object) => {
      const respuesta = await solicitar<T>(ruta, { cuerpo })
      await recargar()
      return respuesta
    },
    [solicitar, recargar],
  )

  return {
    asignar: (id: number, funcionarioId: string, motivo?: string) =>
      enviar(`/reclamos/${id}/asignacion`, {
        funcionario_id: Number(funcionarioId),
        motivo,
      }),
    /** Reasigna varios casos uno a uno y recarga una sola vez al final. */
    reasignar: async (ids: number[], funcionarioId: string, motivo: string) => {
      try {
        for (const id of ids)
          await solicitar(`/reclamos/${id}/asignacion`, {
            cuerpo: { funcionario_id: Number(funcionarioId), motivo },
          })
      } finally {
        await recargar()
      }
    },
    pedirAntecedentes: (id: number, mensaje: string) =>
      enviar(`/reclamos/${id}/estado`, {
        estado: 'pendiente_antecedentes',
        comentario: mensaje,
      }),
    anular: (id: number, motivo: string) =>
      enviar(`/reclamos/${id}/estado`, {
        estado: 'anulado',
        comentario: motivo,
      }),
    confirmarRevision: (id: number) => enviar(`/reclamos/${id}/revision`, {}),
    gestionar: (id: number, gestion: Gestion) =>
      enviar(`/reclamos/${id}/gestiones`, gestion),
    cerrar: (id: number, resultado: string) =>
      enviar(`/reclamos/${id}/estado`, {
        estado: 'cerrado',
        comentario: resultado,
      }),
    aportar: (id: number, contenido: string) =>
      enviar(`/reclamos/${id}/antecedentes`, { contenido }),
    registrarPortal: (datos: NuevoReclamoDatos, operacion: string) =>
      enviar<DetalleReclamoApi>('/reclamos/portal', { ...datos, operacion }),
  }
}

/** Ficha y seguimiento de un reclamo por su identificador de la API. */
export function useExpediente(id: number | undefined) {
  const solicitar = useApiInterna()
  const consultar = useCallback(
    async (signal: AbortSignal) => {
      if (id === undefined) throw new Error('sin-reclamo')
      const [caso, eventos] = await Promise.all([
        solicitar<DetalleReclamoApi>(`/reclamos/${id}`, { signal }),
        solicitar<EventoApi[]>(`/reclamos/${id}/seguimiento`, { signal }),
      ])
      return { caso, eventos }
    },
    [id, solicitar],
  )
  return useConsulta(consultar)
}

/**
 * Expediente de un reclamo a partir de su folio: fila del listado, ficha
 * para las vistas de detalle y eventos crudos para decidir el paso siguiente.
 */
export function useDetalle(folio: string | undefined) {
  const { porFolio, listo } = useReclamos()
  const fila = porFolio(folio)
  const ficha = useExpediente(fila?.apiId)
  const detalle = useMemo(
    () =>
      ficha.datos ? aDetalle(ficha.datos.caso, ficha.datos.eventos) : null,
    [ficha.datos],
  )
  return {
    fila,
    detalle,
    caso: ficha.datos?.caso,
    eventos: ficha.datos?.eventos ?? [],
    /** No existe o la sesión no puede verlo. */
    noEncontrado: listo && !fila,
    error: ficha.error,
    /** Hay una recarga en curso tras una acción: los datos visibles son los anteriores. */
    actualizando: ficha.cargando && ficha.datos !== undefined,
    recargar: ficha.recargar,
  }
}

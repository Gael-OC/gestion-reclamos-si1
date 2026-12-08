import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/context'
import { ErrorApi, solicitar } from '@/services/api'

export function useApiInterna() {
  const { token, cerrarSesion } = useAuth()
  return useCallback(
    async <T>(
      ruta: string,
      opciones?: { signal?: AbortSignal; cuerpo?: object; metodo?: 'PATCH' },
    ) => {
      try {
        return await solicitar<T>(ruta, { ...opciones, token })
      } catch (error) {
        if (
          error instanceof ErrorApi &&
          error.estado === 401 &&
          !opciones?.signal?.aborted
        )
          cerrarSesion()
        throw error
      }
    },
    [token, cerrarSesion],
  )
}

type Respuesta<T> =
  { datos: T; error?: never } | { datos?: never; error: string }
type Consulta<T> = (signal: AbortSignal) => Promise<T>

export function useConsulta<T>(consultar: Consulta<T>) {
  const [revision, setRevision] = useState(0)
  const [resultado, setResultado] = useState<{
    consulta: Consulta<T>
    revision: number
    respuesta: Respuesta<T>
  }>()

  useEffect(() => {
    const carga = new AbortController()
    consultar(carga.signal)
      .then((datos) => {
        if (!carga.signal.aborted)
          setResultado({ consulta: consultar, revision, respuesta: { datos } })
      })
      .catch((error: unknown) => {
        if (!carga.signal.aborted)
          setResultado({
            consulta: consultar,
            revision,
            respuesta: { error: mensajeApi(error) },
          })
      })
    return () => carga.abort()
  }, [consultar, revision])

  // Al recargar la misma consulta se conservan los datos anteriores hasta
  // que llega la respuesta nueva, para no vaciar la vista.
  const actual =
    resultado?.consulta === consultar ? resultado.respuesta : undefined
  return {
    datos: actual?.datos,
    error: actual?.error,
    cargando:
      resultado?.consulta !== consultar || resultado.revision !== revision,
    recargar: () => setRevision((n) => n + 1),
  }
}

export function mensajeApi(error: unknown) {
  return error instanceof ErrorApi
    ? error.message
    : 'No se pudo completar la solicitud.'
}

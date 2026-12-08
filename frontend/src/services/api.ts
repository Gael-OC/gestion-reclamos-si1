// Sin VITE_API_URL se usa el proxy de Vite hacia la API local.
const base =
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || '/api/v1'

export class ErrorApi extends Error {
  constructor(
    message: string,
    readonly estado: number,
  ) {
    super(message)
  }
}

export async function solicitar<T>(
  ruta: string,
  {
    token,
    cuerpo,
    signal,
    metodo,
  }: {
    token?: string
    cuerpo?: object
    signal?: AbortSignal
    metodo?: 'PATCH'
  } = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (cuerpo) headers.set('Content-Type', 'application/json')

  let respuesta: Response
  try {
    respuesta = await fetch(`${base}${ruta}`, {
      method: metodo ?? (cuerpo ? 'POST' : 'GET'),
      headers,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal,
      redirect: 'error',
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ErrorApi(
      'No se pudo conectar con el servicio. Intente nuevamente.',
      0,
    )
  }
  const contenido: unknown = await respuesta.json().catch(() => undefined)
  if (!respuesta.ok) {
    const detalle =
      contenido && typeof contenido === 'object' && 'detail' in contenido
        ? contenido.detail
        : undefined
    throw new ErrorApi(
      respuesta.status >= 500
        ? 'El servicio no pudo completar la solicitud. Intente nuevamente.'
        : typeof detalle === 'string'
          ? detalle
          : 'Revise los datos e intente nuevamente.',
      respuesta.status,
    )
  }
  if (contenido === undefined)
    throw new ErrorApi(
      'El servicio devolvió una respuesta inesperada.',
      respuesta.status,
    )
  return contenido as T
}

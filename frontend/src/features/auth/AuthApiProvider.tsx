import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ErrorApi, solicitar } from '@/services/api'
import type { AccesoApi, UsuarioApi } from '@/services/contratos'
import { AuthContext } from './context'
import type { Rol, Usuario } from './model'

const SESION_API = 'reclamos.sesion.api.v1'

type Credencial = { token: string; expira: number }
type Sesion = Credencial & { usuario: Usuario }

function guardarCredencial(credencial: Credencial | null) {
  try {
    if (credencial)
      sessionStorage.setItem(SESION_API, JSON.stringify(credencial))
    else sessionStorage.removeItem(SESION_API)
  } catch {
    // Si el navegador bloquea el almacenamiento, la sesión dura hasta recargar.
  }
}

function leerCredencial(): Credencial | null {
  try {
    const credencial: Credencial | null = JSON.parse(
      sessionStorage.getItem(SESION_API) ?? 'null',
    )
    if (
      credencial &&
      typeof credencial.token === 'string' &&
      credencial.token &&
      Number.isFinite(credencial.expira) &&
      credencial.expira > Date.now()
    )
      return credencial
  } catch {
    return null
  }
  return null
}

function usuarioWeb(usuario: UsuarioApi): Usuario {
  return {
    id: String(usuario.id),
    nombre: usuario.nombre,
    email: usuario.correo,
    rol: usuario.rol,
    responsableId:
      usuario.rol === 'funcionario' ? String(usuario.id) : undefined,
  }
}

async function solicitarAccesoDemo(rol: Rol): Promise<AccesoApi> {
  const respuesta = await fetch(`/_demo/acceso/${rol}`, { method: 'POST' })
  if (!respuesta.ok)
    throw new ErrorApi(
      'No se pudo abrir el perfil de demostración. Puedes ingresar con correo y contraseña.',
      respuesta.status,
    )
  return respuesta.json()
}

export function AuthApiProvider({ children }: { children: ReactNode }) {
  const [credencialInicial] = useState(leerCredencial)
  const [restaurando, setRestaurando] = useState(Boolean(credencialInicial))
  const [sesion, setSesion] = useState<Sesion | null>(null)

  const cerrarSesion = useCallback(() => {
    guardarCredencial(null)
    setSesion(null)
  }, [])

  useEffect(() => {
    if (!credencialInicial) return
    const carga = new AbortController()
    solicitar<UsuarioApi>('/auth/me', {
      token: credencialInicial.token,
      signal: carga.signal,
    })
      .then((usuario) => {
        if (!carga.signal.aborted)
          setSesion({ ...credencialInicial, usuario: usuarioWeb(usuario) })
      })
      .catch(() => {
        if (!carga.signal.aborted) guardarCredencial(null)
      })
      .finally(() => {
        if (!carga.signal.aborted) setRestaurando(false)
      })
    return () => carga.abort()
  }, [credencialInicial])

  useEffect(() => {
    if (!sesion) return
    let expiracion: number
    function programar(vence: number) {
      expiracion = window.setTimeout(
        () => {
          if (vence > Date.now()) programar(vence)
          else cerrarSesion()
        },
        Math.max(0, Math.min(vence - Date.now(), 2_147_483_647)),
      )
    }
    programar(sesion.expira)
    return () => window.clearTimeout(expiracion)
  }, [sesion, cerrarSesion])

  async function autenticar(solicitud: () => Promise<AccesoApi>) {
    try {
      const acceso = await solicitud()
      const nueva = {
        token: acceso.access_token,
        expira: Date.parse(acceso.expira_en),
        usuario: usuarioWeb(acceso.usuario),
      }
      if (
        !nueva.token ||
        !Number.isFinite(nueva.expira) ||
        nueva.expira <= Date.now()
      )
        throw new ErrorApi('El servicio devolvió una sesión inválida.', 0)
      guardarCredencial({ token: nueva.token, expira: nueva.expira })
      setSesion(nueva)
      return { ok: true as const, usuario: nueva.usuario }
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof ErrorApi
            ? error.message
            : 'No se pudo completar el acceso. Inténtalo nuevamente.',
      }
    }
  }

  function iniciarSesion(email: string, password: string) {
    return autenticar(() =>
      solicitar('/auth/login', {
        cuerpo: { correo: email.trim().toLowerCase(), contrasena: password },
      }),
    )
  }

  if (restaurando)
    return (
      <div role="status" className="grid min-h-dvh place-items-center">
        Verificando sesión…
      </div>
    )

  return (
    <AuthContext.Provider
      value={{
        usuario: sesion?.usuario ?? null,
        token: sesion?.token,
        iniciarSesion,
        iniciarSesionDemo:
          import.meta.env.DEV && import.meta.env.VITE_PERFILES_DEMO === 'true'
            ? (rol) => autenticar(() => solicitarAccesoDemo(rol))
            : undefined,
        cerrarSesion,
        registrarCliente: (nombre, email, password) =>
          autenticar(() =>
            solicitar('/auth/registro', {
              cuerpo: {
                correo: email.trim().toLowerCase(),
                contrasena: password,
                nombre,
              },
            }),
          ),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

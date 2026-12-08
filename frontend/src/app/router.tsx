import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { AppShell } from '@/components/layout/AppShell'
import { AuthApiProvider } from '@/features/auth/AuthApiProvider'
import { useAuth } from '@/features/auth/context'
import { InicioPorSesion, RequireRole } from '@/features/auth/RequireRole'
import { ClienteLayout } from '@/features/cliente/ClienteLayout'
import { ReclamosProvider } from '@/features/datos/ReclamosProvider'
import { LoginPage } from '@/pages/LoginPage'
import { PlaceholderPage } from '@/pages/PlaceholderPage'
import { RegistroClientePage } from '@/pages/RegistroClientePage'

const vista = <T extends Record<string, unknown>>(
  cargar: () => Promise<T>,
  nombre: keyof T,
) =>
  lazy(() =>
    cargar().then((m) => ({
      default: m[nombre] as ComponentType,
    })),
  )

const InicioPage = vista(
  () => import('@/pages/supervisor/InicioPage'),
  'InicioPage',
)
const BandejaPage = vista(
  () => import('@/pages/supervisor/BandejaPage'),
  'BandejaPage',
)
const EquipoPage = vista(
  () => import('@/pages/supervisor/EquipoPage'),
  'EquipoPage',
)
const UsuariosPage = vista(
  () => import('@/pages/supervisor/UsuariosPage'),
  'UsuariosPage',
)
const ReclamoDetallePage = vista(
  () => import('@/pages/supervisor/ReclamoDetallePage'),
  'ReclamoDetallePage',
)
const ReclamosPage = vista(() => import('@/pages/ReclamosPage'), 'ReclamosPage')
const MisCasosPage = vista(
  () => import('@/pages/funcionario/MisCasosPage'),
  'MisCasosPage',
)
const CasoPage = vista(() => import('@/pages/funcionario/CasoPage'), 'CasoPage')
const CerradosPage = vista(
  () => import('@/pages/funcionario/CerradosPage'),
  'CerradosPage',
)
const ClienteInicioPage = vista(
  () => import('@/pages/ClienteInicioPage'),
  'ClienteInicioPage',
)
const ClienteReclamosPage = vista(
  () => import('@/pages/ClienteReclamosPage'),
  'ClienteReclamosPage',
)
const ClienteNuevoReclamoPage = vista(
  () => import('@/pages/ClienteNuevoReclamoPage'),
  'ClienteNuevoReclamoPage',
)
const ClienteDetallePage = vista(
  () => import('@/pages/ClienteDetallePage'),
  'ClienteDetallePage',
)
const ClienteCuentaPage = vista(
  () => import('@/pages/ClienteCuentaPage'),
  'ClienteCuentaPage',
)

/** Los datos de una sesión no se mezclan con los de la siguiente. */
function DatosDeSesion({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  return (
    <ReclamosProvider key={usuario?.id ?? 'sin-sesion'}>
      {children}
    </ReclamosProvider>
  )
}

const cargando = (
  <div
    role="status"
    className="grid min-h-dvh place-items-center text-body text-ink-muted"
  >
    Cargando vista…
  </div>
)

/**
 * Rutas por perfil. Toda la información proviene de la API REST; el
 * frontend no guarda datos de negocio propios.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <AuthApiProvider>
        <DatosDeSesion>
          <Suspense fallback={cargando}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<InicioPorSesion />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/registro" element={<RegistroClientePage />} />

                <Route element={<RequireRole roles={['cliente']} />}>
                  <Route path="/portal" element={<ClienteLayout />}>
                    <Route index element={<ClienteInicioPage />} />
                    <Route path="reclamos" element={<ClienteReclamosPage />} />
                    <Route
                      path="reclamos/nuevo"
                      element={<ClienteNuevoReclamoPage />}
                    />
                    <Route
                      path="reclamos/:reclamoId"
                      element={<ClienteDetallePage />}
                    />
                    <Route path="perfil" element={<ClienteCuentaPage />} />
                    <Route
                      path="*"
                      element={<PlaceholderPage title="Página no encontrada" />}
                    />
                  </Route>
                </Route>

                <Route
                  element={
                    <RequireRole
                      roles={['administrador', 'supervisor', 'funcionario']}
                    />
                  }
                >
                  <Route element={<AppLayout />}>
                    <Route
                      element={
                        <RequireRole roles={['administrador', 'supervisor']} />
                      }
                    >
                      <Route path="/supervisor" element={<InicioPage />} />
                      <Route
                        path="/supervisor/bandeja"
                        element={<BandejaPage />}
                      />
                      <Route
                        path="/supervisor/equipo"
                        element={<EquipoPage />}
                      />
                      <Route
                        path="/reclamos/:reclamoId"
                        element={<ReclamoDetallePage />}
                      />
                    </Route>
                    <Route element={<RequireRole roles={['administrador']} />}>
                      <Route
                        path="/supervisor/usuarios"
                        element={<UsuariosPage />}
                      />
                    </Route>
                    <Route element={<RequireRole roles={['funcionario']} />}>
                      <Route path="/funcionario" element={<MisCasosPage />} />
                      <Route
                        path="/funcionario/casos/:reclamoId"
                        element={<CasoPage />}
                      />
                      <Route
                        path="/funcionario/cerrados"
                        element={<CerradosPage />}
                      />
                    </Route>
                    <Route path="/reclamos" element={<ReclamosPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </DatosDeSesion>
      </AuthApiProvider>
    </BrowserRouter>
  )
}

import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { AppLayoutApi } from '@/components/layout/AppLayout'
import { AuthApiProvider } from '@/features/auth/AuthApiProvider'
import { InicioPorSesion, RequireRole } from '@/features/auth/RequireRole'
import { ClienteLayout } from '@/features/cliente/ClienteLayout'
import { ClienteCuentaPage } from '@/pages/ClienteCuentaPage'
import { ClienteNuevoReclamoPage } from '@/pages/ClienteNuevoReclamoPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegistroClientePage } from '@/pages/RegistroClientePage'
import { DetalleReclamoApiPage } from '@/pages/interno/DetalleReclamoApiPage'
import { ReclamosApiPage } from '@/pages/interno/ReclamosApiPage'
import { UsuariosApiPage } from '@/pages/interno/UsuariosApiPage'
import { DetallePortalApiPage } from '@/pages/portal/DetallePortalApiPage'
import { MisReclamosApiPage } from '@/pages/portal/MisReclamosApiPage'

export function RouterInterno() {
  return (
    <BrowserRouter>
      <AuthApiProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroClientePage />} />
            <Route element={<RequireRole roles={['cliente']} />}>
              <Route path="/portal" element={<ClienteLayout conectado />}>
                <Route index element={<Navigate to="reclamos" replace />} />
                <Route path="reclamos" element={<MisReclamosApiPage />} />
                <Route
                  path="reclamos/nuevo"
                  element={<ClienteNuevoReclamoPage />}
                />
                <Route
                  path="reclamos/:reclamoId"
                  element={<DetallePortalApiPage />}
                />
                <Route
                  path="perfil"
                  element={<ClienteCuentaPage conectado />}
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
              <Route element={<AppLayoutApi />}>
                <Route
                  element={
                    <RequireRole roles={['administrador', 'supervisor']} />
                  }
                >
                  <Route
                    path="/supervisor"
                    element={<Navigate to="/supervisor/bandeja" replace />}
                  />
                  <Route
                    path="/supervisor/bandeja"
                    element={<ReclamosApiPage bandeja />}
                  />
                </Route>
                <Route element={<RequireRole roles={['funcionario']} />}>
                  <Route path="/funcionario" element={<ReclamosApiPage />} />
                </Route>
                <Route element={<RequireRole roles={['administrador']} />}>
                  <Route
                    path="/supervisor/usuarios"
                    element={<UsuariosApiPage />}
                  />
                </Route>
                <Route path="/reclamos" element={<ReclamosApiPage />} />
                <Route
                  path="/reclamos/:reclamoId"
                  element={<DetalleReclamoApiPage />}
                />
              </Route>
            </Route>
            <Route path="*" element={<InicioPorSesion />} />
          </Route>
        </Routes>
      </AuthApiProvider>
    </BrowserRouter>
  )
}

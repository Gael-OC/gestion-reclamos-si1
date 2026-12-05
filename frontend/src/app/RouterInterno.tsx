import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { AppLayoutApi } from '@/components/layout/AppLayout'
import { AuthApiProvider } from '@/features/auth/AuthApiProvider'
import { InicioPorSesion, RequireRole } from '@/features/auth/RequireRole'
import { LoginPage } from '@/pages/LoginPage'
import { DetalleReclamoApiPage } from '@/pages/interno/DetalleReclamoApiPage'
import { ReclamosApiPage } from '@/pages/interno/ReclamosApiPage'

export function RouterInterno() {
  return (
    <BrowserRouter>
      <AuthApiProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/login" element={<LoginPage />} />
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

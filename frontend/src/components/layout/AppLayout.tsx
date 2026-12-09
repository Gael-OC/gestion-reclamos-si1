import { Outlet, useNavigate } from 'react-router'
import { SideRail } from '@/components/layout/SideRail'
import { TopBar } from '@/components/layout/TopBar'
import { useAuth } from '@/features/auth/context'
import { useReclamos } from '@/features/datos/context'
import { useMisCasos } from '@/features/funcionario/useMisCasos'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { NAV } from '@/features/perfiles/perfiles'
import { useBandeja } from '@/features/supervision/useBandeja'

/** Marco del equipo interno: riel lateral, barra superior y la vista. */
export function AppLayout() {
  const navigate = useNavigate()
  const { usuario, cerrarSesion } = useAuth()
  const { listo, error, recargar, reclamos } = useReclamos()
  const { nuevos, antecedentes } = useBandeja()
  const { porIniciar } = useMisCasos()
  const rol =
    usuario?.rol === 'cliente' || !usuario ? 'supervisor' : usuario.rol
  // Lo que espera una acción: ingresos por revisar y casos por iniciar.
  const pendientes: Record<string, number> = {
    '/supervisor/bandeja': nuevos + antecedentes,
    '/funcionario': porIniciar,
  }
  const items = NAV[rol].map((item) =>
    pendientes[item.to] ? { ...item, badge: pendientes[item.to] } : item,
  )

  function buscar(texto: string) {
    const params = new URLSearchParams()
    if (texto) params.set('buscar', texto)
    if (rol === 'funcionario') params.set('alcance', 'mios')
    const query = params.toString()
    navigate(query ? `/reclamos?${query}` : '/reclamos')
  }

  return (
    <div className="flex min-h-dvh gap-6 px-4 pt-4 pb-28 sm:px-6 sm:pt-6 lg:px-10 lg:py-8 xl:px-16 tall:h-dvh tall:py-10 compact:gap-5 compact:py-5">
      <SideRail
        items={items}
        usuario={usuario?.nombre ?? ''}
        onSalir={cerrarSesion}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-6 compact:gap-5">
        <TopBar onBuscar={buscar} />
        <main id="contenido" className="flex min-h-0 flex-1 flex-col">
          {!listo || (error && reclamos.length === 0) ? (
            <EstadoConsulta error={error} recargar={() => void recargar()} />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  )
}

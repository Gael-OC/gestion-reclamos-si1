import { Outlet, useNavigate } from 'react-router'
import { SideRail, type NavItem } from '@/components/layout/SideRail'
import { TopBar } from '@/components/layout/TopBar'
import { NAV, type Perfil } from '@/features/perfiles/perfiles'
import type { PerfilContext } from '@/features/perfiles/usePerfil'
import { useAuth } from '@/features/auth/context'
import { useBandeja } from '@/features/supervision/useBandeja'
import { useMisCasos } from '@/features/funcionario/useMisCasos'

export function AppLayout() {
  const { usuario } = useAuth()
  const perfil: Perfil =
    usuario?.rol === 'funcionario' ? 'funcionario' : 'supervisor'
  const { nuevos, antecedentes } = useBandeja()
  const { porIniciar } = useMisCasos()
  // Lo que espera una acción: ingresos por revisar y casos por iniciar.
  const pendientes: Record<string, number> = {
    '/supervisor/bandeja': nuevos + antecedentes,
    '/funcionario': porIniciar,
  }
  const items = NAV[perfil].map((item) =>
    pendientes[item.to] ? { ...item, badge: pendientes[item.to] } : item,
  )

  return <MarcoInterno items={items} perfil={perfil} />
}

export function AppLayoutApi() {
  const { usuario } = useAuth()
  const perfil = usuario?.rol === 'funcionario' ? 'funcionario' : 'supervisor'
  const items = NAV[perfil].filter(
    ({ to }) =>
      ['/funcionario', '/supervisor/bandeja', '/reclamos'].includes(to) ||
      (usuario?.rol === 'administrador' && to === '/supervisor/usuarios'),
  )
  return <MarcoInterno items={items} perfil={perfil} conectado />
}

function MarcoInterno({
  items,
  perfil,
  conectado = false,
}: {
  items: NavItem[]
  perfil: Perfil
  conectado?: boolean
}) {
  const navigate = useNavigate()
  const { usuario, cerrarSesion } = useAuth()

  function buscar(texto: string) {
    const params = new URLSearchParams()
    if (texto) params.set('buscar', texto)
    if (perfil === 'funcionario' && !conectado) params.set('alcance', 'mios')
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
        <TopBar onBuscar={buscar} busquedaInterna={conectado} />
        <main className="flex min-h-0 flex-1 flex-col">
          <Outlet context={{ perfil } satisfies PerfilContext} />
        </main>
      </div>
    </div>
  )
}

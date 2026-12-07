import {
  BriefcaseBusiness,
  FileSearch,
  House,
  Inbox,
  Users,
} from 'lucide-react'
import { Outlet, useNavigate } from 'react-router'
import { SideRail, type NavItem } from '@/components/layout/SideRail'
import { MarcoOperativo } from '@/components/layout/MarcoOperativo'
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
  const items: NavItem[] =
    perfil === 'funcionario'
      ? [
          { to: '/funcionario', label: 'Inicio', icon: House, end: true },
          {
            to: '/funcionario/casos',
            label: 'Mis casos',
            icon: BriefcaseBusiness,
          },
        ]
      : [
          { to: '/supervisor', label: 'Inicio', icon: House, end: true },
          {
            to: '/supervisor/bandeja',
            label: 'Bandeja de trabajo',
            icon: Inbox,
          },
          { to: '/reclamos', label: 'Todos los reclamos', icon: FileSearch },
        ]
  if (usuario?.rol === 'administrador') {
    items.push({ to: '/supervisor/usuarios', label: 'Usuarios', icon: Users })
  }
  return <MarcoOperativo items={items} />
}

function MarcoInterno({ items, perfil }: { items: NavItem[]; perfil: Perfil }) {
  const navigate = useNavigate()
  const { usuario, cerrarSesion } = useAuth()

  function buscar(texto: string) {
    const params = new URLSearchParams()
    if (texto) params.set('buscar', texto)
    if (perfil === 'funcionario') params.set('alcance', 'mios')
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
        <main className="flex min-h-0 flex-1 flex-col">
          <Outlet context={{ perfil } satisfies PerfilContext} />
        </main>
      </div>
    </div>
  )
}

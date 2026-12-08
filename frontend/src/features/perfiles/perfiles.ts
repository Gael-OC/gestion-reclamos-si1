import {
  BriefcaseBusiness,
  ChartPie,
  CircleCheck,
  FileSearch,
  Inbox,
  ListChecks,
  UserPlus,
  Users,
} from 'lucide-react'
import type { NavItem } from '@/components/layout/SideRail'
import type { Rol } from '@/features/auth/model'

export type Perfil = 'supervisor' | 'funcionario'

export const INICIO: Record<Rol, string> = {
  administrador: '/supervisor',
  supervisor: '/supervisor',
  funcionario: '/funcionario',
  cliente: '/portal',
}

const SUPERVISION: NavItem[] = [
  { to: '/supervisor', label: 'Inicio', icon: ChartPie, end: true },
  { to: '/supervisor/bandeja', label: 'Bandeja', icon: Inbox },
  { to: '/reclamos', label: 'Reclamos', icon: FileSearch },
  { to: '/supervisor/equipo', label: 'Equipo', icon: Users },
]

/** Opciones de cada perfil interno (diagrama modular del Entregable 2). */
export const NAV: Record<Exclude<Rol, 'cliente'>, NavItem[]> = {
  supervisor: SUPERVISION,
  administrador: [
    ...SUPERVISION,
    { to: '/supervisor/usuarios', label: 'Usuarios', icon: UserPlus },
  ],
  funcionario: [
    {
      to: '/funcionario',
      label: 'Mis casos',
      icon: BriefcaseBusiness,
      end: true,
    },
    {
      to: '/reclamos?alcance=mios',
      label: 'Todos mis casos',
      icon: ListChecks,
    },
    { to: '/funcionario/cerrados', label: 'Cerrados', icon: CircleCheck },
  ],
}

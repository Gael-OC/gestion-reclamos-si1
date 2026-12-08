import { INICIO } from '@/features/perfiles/perfiles'

export type Rol = 'cliente' | 'supervisor' | 'funcionario'

export type Usuario = {
  /** Identificador de la API como texto. */
  id: string
  nombre: string
  email: string
  rol: Rol
  /** El funcionario es responsable de los casos con su mismo id. */
  responsableId?: string
}

export const ROLES: Record<Rol, { nombre: string; descripcion: string }> = {
  cliente: {
    nombre: 'Consumidor',
    descripcion: 'Ingresa y consulta sus reclamos',
  },
  supervisor: {
    nombre: 'Supervisor',
    descripcion: 'Supervisa los casos y administra las cuentas',
  },
  funcionario: {
    nombre: 'Funcionario',
    descripcion: 'Gestiona sus casos asignados',
  },
}

export function inicioPorRol(rol: Rol) {
  return INICIO[rol]
}

export function emailValido(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

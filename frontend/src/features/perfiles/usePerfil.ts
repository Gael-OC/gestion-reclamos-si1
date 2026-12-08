import { useAuth } from '@/features/auth/context'

export function usePerfil() {
  const { usuario } = useAuth()
  return usuario?.rol === 'funcionario' ? 'funcionario' : 'supervisor'
}

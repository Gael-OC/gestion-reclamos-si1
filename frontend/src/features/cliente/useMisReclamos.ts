import { useReclamos } from '@/features/datos/context'
import { estaActivo } from './model'

/**
 * Reclamos del consumidor de la sesión. La API solo entrega los propios;
 * aquí se ordenan y se separan por situación.
 */
export function useMisReclamos() {
  const { reclamos } = useReclamos()
  const propios = [...reclamos].sort(
    (a, b) =>
      b.fechaIngreso.localeCompare(a.fechaIngreso) || b.id.localeCompare(a.id),
  )
  return {
    reclamos: propios,
    activos: propios.filter(estaActivo),
    cerrados: propios.filter((row) => row.estado === 'cerrado'),
    // Tras aportar, la API cambia el estado: no queda pendiente.
    pendientes: propios.filter(
      (row) => row.estado === 'pendiente_antecedentes',
    ),
  }
}

import { Link } from 'react-router'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { PageHeading } from '@/components/layout/PageHeading'
import { fechaVisible } from '@/features/reclamos/listado/model'
import { useMisCasos } from '@/features/funcionario/useMisCasos'

/**
 * Registro de los casos que cerró el funcionario: tiempo de gestión y si
 * quedaron dentro del plazo. Los indicadores (KPI 1 y 3) se evalúan en Power BI.
 */
export function CerradosPage() {
  const { cerrados } = useMisCasos()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 compact:gap-3">
      <PageHeading
        title="Mis cerrados"
        subtitle={`${cerrados.length} ${cerrados.length === 1 ? 'caso' : 'casos'} cerrados`}
      />
      <div className="grid flex-1 gap-6 *:min-w-0 lg:grid-cols-3 tall:min-h-0 compact:gap-5">
        <Glass
          title="Historial de cierres"
          subtitle="Los más recientes primero"
          className="flex flex-col lg:col-span-3 tall:min-h-0 compact:p-4 [&>header]:mb-1"
        >
          <ul className="flex flex-col tall:min-h-0 tall:overflow-y-auto">
            {cerrados.map((caso) => (
              <li key={caso.id}>
                <Link
                  to={`/funcionario/casos/${caso.id}`}
                  className="grid grid-cols-[8rem_minmax(0,1fr)_6rem_5rem_9rem] items-center gap-4 rounded-md px-3 py-2.5 hover:bg-glass-tile"
                >
                  <span className="text-id font-mono text-ink-muted">
                    {caso.id}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {caso.asunto}
                    </span>
                    <span className="block truncate text-caption text-ink-muted">
                      {caso.empresa}
                    </span>
                  </span>
                  <span className="text-caption text-ink-muted">
                    {fechaVisible(caso.fechaCierre)}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {caso.diasGestion} días
                  </span>
                  <span
                    className={
                      caso.enPlazo
                        ? 'pill pill-success justify-self-start'
                        : 'pill pill-danger justify-self-start'
                    }
                  >
                    {caso.enPlazo ? (
                      <CircleCheck size={13} strokeWidth={1.8} aria-hidden />
                    ) : (
                      <TriangleAlert size={13} strokeWidth={1.8} aria-hidden />
                    )}
                    {caso.enPlazo ? 'En plazo' : 'Fuera de plazo'}
                  </span>
                </Link>
              </li>
            ))}
            {cerrados.length === 0 && (
              <li className="p-4 text-caption text-ink-muted">
                Aún no ha cerrado casos.
              </li>
            )}
          </ul>
        </Glass>
      </div>
    </div>
  )
}

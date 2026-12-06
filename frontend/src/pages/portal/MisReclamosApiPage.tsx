import { useCallback } from 'react'
import { ArrowDownRight, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { fechaLocal } from '@/features/interno/historialApi'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import type { PaginaReclamosApi } from '@/services/contratos'

export function MisReclamosApiPage() {
  const solicitar = useApiInterna()
  const [params, setParams] = useSearchParams()
  const pagina = Math.max(1, Number(params.get('pagina')) || 1)
  const pendientes = params.get('pendientes') === 'true'
  const consultar = useCallback(
    (signal: AbortSignal) => {
      const query = new URLSearchParams({ pagina: String(pagina) })
      if (pendientes) query.set('estado', 'pendiente_antecedentes')
      return solicitar<PaginaReclamosApi>('/reclamos?' + query, { signal })
    },
    [solicitar, pagina, pendientes],
  )
  const { datos, error, recargar } = useConsulta(consultar)
  function ir(numero: number) {
    const consulta = new URLSearchParams(params)
    consulta.set('pagina', String(numero))
    setParams(consulta)
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeading
        title="Mis reclamos"
        subtitle="Consulta el estado y las novedades de tus casos"
        action={
          <Link
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-label text-on-ink shadow-ink hover:bg-ink-soft"
            to="nuevo"
          >
            <Plus size={16} aria-hidden /> Nuevo reclamo
          </Link>
        }
      />
      <Glass>
        <div className="mb-4 flex flex-wrap gap-2" aria-label="Reclamos">
          <Button
            aria-pressed={!pendientes}
            variant={pendientes ? 'glass' : 'ink'}
            onClick={() => setParams({})}
          >
            Todos
          </Button>
          <Button
            aria-pressed={pendientes}
            variant={pendientes ? 'ink' : 'glass'}
            onClick={() => setParams({ pendientes: 'true' })}
          >
            Requieren antecedentes
          </Button>
        </div>
        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : datos.items.length ? (
          <ul className="divide-y divide-glass-shade">
            {datos.items.map((caso) => (
              <li key={caso.id}>
                <Link
                  to={String(caso.id)}
                  className="grid items-center gap-2 rounded-md px-4 py-3 hover:bg-glass-strong sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-id text-brand">{caso.folio}</p>
                    <p className="break-words font-medium">
                      {caso.asunto ?? caso.empresa_nombre}
                    </p>
                    <p className="text-caption text-ink-muted">
                      {caso.empresa_nombre} ·{' '}
                      {fechaLocal.format(new Date(caso.fecha_ingreso))}
                    </p>
                  </div>
                  <EstadoBadge estado={caso.estado} />
                  <ArrowDownRight
                    size={17}
                    className="hidden sm:block"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="py-4 text-body text-ink-muted">
            {pendientes
              ? 'Ningún reclamo requiere antecedentes por ahora.'
              : datos.total
                ? 'No hay reclamos en esta página.'
                : 'Todavía no has ingresado reclamos.'}
          </p>
        )}
        {datos && (pagina > 1 || datos.paginas > 1) && (
          <nav
            className="mt-4 flex items-center gap-3 border-t border-glass-rim pt-3"
            aria-label="Paginación"
          >
            <Button
              disabled={pagina === 1}
              onClick={() => ir(Math.min(pagina - 1, datos.paginas || 1))}
            >
              Anterior
            </Button>
            <span className="text-caption">Página {pagina}</span>
            <Button
              disabled={pagina >= datos.paginas}
              onClick={() => ir(pagina + 1)}
            >
              Siguiente
            </Button>
          </nav>
        )}
      </Glass>
    </div>
  )
}

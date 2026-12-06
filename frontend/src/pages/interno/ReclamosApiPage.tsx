import { useCallback, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowUpRight, Search } from 'lucide-react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { useAuth } from '@/features/auth/context'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { fechaCivil } from '@/features/interno/historialApi'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import type { PaginaReclamosApi } from '@/services/contratos'

export function ReclamosApiPage({ bandeja = false }: { bandeja?: boolean }) {
  const solicitar = useApiInterna()
  const { usuario } = useAuth()
  const [params, setParams] = useSearchParams()
  const busqueda = params.get('buscar')?.trim() ?? ''
  const cola = params.get('cola')
  const paginaSolicitada = params.get('pagina') ?? ''
  const pagina = /^[1-9]\d{0,8}$/.test(paginaSolicitada)
    ? Number(paginaSolicitada)
    : 1
  const titulo = bandeja
    ? 'Bandeja'
    : usuario?.rol === 'funcionario'
      ? 'Mis casos'
      : 'Reclamos'

  const consultar = useCallback(
    (signal: AbortSignal) => {
      const query = new URLSearchParams({ pagina: String(pagina) })
      if (bandeja) {
        if (cola === 'antecedentes') {
          query.set('antecedentes_recibidos', 'true')
        } else if (cola === 'vencido' || cola === 'por_vencer') {
          query.set('situacion_plazo', cola)
        } else {
          query.set('estado', 'ingresado')
          query.set('sin_asignar', 'true')
          query.set('antecedentes_recibidos', 'false')
        }
        query.set('orden', 'fecha_limite_asc')
      } else if (usuario?.rol === 'funcionario') {
        if (cola === 'cerrados') {
          query.append('estado', 'cerrado')
          query.append('estado', 'anulado')
        } else {
          for (const estado of [
            'asignado',
            'en_gestion',
            'esperando_empresa',
            'pendiente_antecedentes',
          ]) {
            query.append('estado', estado)
          }
          query.set('orden', 'fecha_limite_asc')
        }
        query.set('funcionario_id', usuario.id)
      }
      if (busqueda) query.set('q', busqueda)
      return solicitar<PaginaReclamosApi>(`/reclamos?${query}`, { signal })
    },
    [solicitar, pagina, bandeja, busqueda, cola, usuario],
  )
  const { datos, error, recargar } = useConsulta(consultar)

  function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const texto = String(
      new FormData(event.currentTarget).get('buscar') ?? '',
    ).trim()
    const query = new URLSearchParams()
    if (cola) query.set('cola', cola)
    if (texto) query.set('buscar', texto)
    setParams(query)
  }

  function cambiarCola(valor: string) {
    const query = new URLSearchParams()
    if (valor) query.set('cola', valor)
    if (busqueda) query.set('buscar', busqueda)
    setParams(query)
  }

  function irAPagina(numero: number) {
    const query = new URLSearchParams(params)
    if (numero > 1) query.set('pagina', String(numero))
    else query.delete('pagina')
    setParams(query)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <PageHeading
        title={titulo}
        subtitle={
          bandeja
            ? 'Revisa ingresos, antecedentes recibidos y plazos'
            : undefined
        }
      />
      <Glass className="flex min-h-0 flex-1 flex-col gap-4">
        {(bandeja || usuario?.rol === 'funcionario') && (
          <div className="flex flex-wrap gap-2">
            {(bandeja
              ? [
                  ['', 'Por revisar'],
                  ['antecedentes', 'Antecedentes recibidos'],
                  ['vencido', 'Vencidos'],
                  ['por_vencer', 'Por vencer'],
                ]
              : [
                  ['', 'Activos'],
                  ['cerrados', 'Cerrados'],
                ]
            ).map(([valor, etiqueta]) => (
              <Button
                key={valor}
                size="sm"
                aria-pressed={(cola ?? '') === valor}
                variant={(cola ?? '') === valor ? 'ink' : 'glass'}
                onClick={() => cambiarCola(valor)}
              >
                {etiqueta}
              </Button>
            ))}
          </div>
        )}
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={buscar}
          role="search"
        >
          <label htmlFor="buscar-casos" className="sr-only">
            Folio, empresa o consumidor
          </label>
          <input
            key={busqueda}
            id="buscar-casos"
            name="buscar"
            type="search"
            defaultValue={busqueda}
            placeholder="Folio, empresa o consumidor"
            className="h-11 w-full max-w-sm rounded-full border border-glass-rim bg-glass-strong px-4 text-body"
          />
          <Button type="submit" icon={Search}>
            Buscar
          </Button>
          {busqueda && (
            <Button onClick={() => setParams(cola ? { cola } : {})}>
              Limpiar búsqueda
            </Button>
          )}
        </form>

        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : (
          <>
            {datos.items.length > 0 ? (
              <ul className="flex flex-col gap-2 tall:min-h-0 tall:overflow-y-auto tall:pr-1">
                {datos.items.map((reclamo) => (
                  <li key={reclamo.id}>
                    <Link
                      to={`/reclamos/${reclamo.id}`}
                      state={{ desdeBandeja: bandeja }}
                      className="glass-tile grid items-center gap-3 p-4 hover:bg-glass-strong sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                    >
                      <div className="min-w-0">
                        <p className="text-id font-mono text-brand">
                          {reclamo.folio}
                        </p>
                        <p className="break-words font-medium">
                          {reclamo.asunto ?? reclamo.empresa_nombre}
                        </p>
                        <p className="text-caption text-ink-muted">
                          {reclamo.consumidor_nombre} · {reclamo.categoria} ·{' '}
                          {reclamo.funcionario?.nombre ?? 'Sin asignar'}
                        </p>
                        <p className="mt-1 text-caption text-ink-muted">
                          Fecha límite:{' '}
                          {fechaCivil.format(
                            new Date(reclamo.plazo.fecha_limite),
                          )}
                          {reclamo.antecedentes_recibidos &&
                            ' · Antecedentes recibidos'}
                        </p>
                      </div>
                      <EstadoBadge estado={reclamo.estado} />
                      <ArrowUpRight size={16} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-ink-muted">
                {datos.total > 0
                  ? 'No hay reclamos en esta página.'
                  : 'No se encontraron reclamos.'}
              </p>
            )}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-glass-shade pt-3">
              <p role="status" className="text-caption text-ink-muted">
                {datos.total} {datos.total === 1 ? 'reclamo' : 'reclamos'}
              </p>
              {(datos.paginas > 1 || pagina > 1) && (
                <nav
                  aria-label="Paginación"
                  className="flex items-center gap-2"
                >
                  <Button
                    size="sm"
                    disabled={pagina <= 1}
                    onClick={() =>
                      irAPagina(
                        Math.min(pagina - 1, Math.max(1, datos.paginas)),
                      )
                    }
                  >
                    Anterior
                  </Button>
                  <span className="text-caption">Página {pagina}</span>
                  <Button
                    size="sm"
                    disabled={pagina >= datos.paginas}
                    onClick={() => irAPagina(pagina + 1)}
                  >
                    Siguiente
                  </Button>
                </nav>
              )}
            </div>
          </>
        )}
      </Glass>
    </div>
  )
}

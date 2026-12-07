import { useCallback } from 'react'
import { Inbox, Plus } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { PaginacionOperativa } from '@/features/reclamos/listado/PaginacionOperativa'
import { RECLAMOS_POR_PAGINA } from '@/features/reclamos/listado/paginacion'
import { TablaOperativa } from '@/features/reclamos/listado/TablaOperativa'
import type { PaginaReclamosApi } from '@/services/contratos'

export function MisReclamosApiPage() {
  const solicitar = useApiInterna()
  const { pathname, search } = useLocation()
  const [params, setParams] = useSearchParams()
  const solicitada = params.get('pagina') ?? ''
  const pagina = /^[1-9]\d{0,8}$/.test(solicitada) ? Number(solicitada) : 1
  const pendientes = params.get('pendientes') === 'true'
  const consultar = useCallback(
    (signal: AbortSignal) => {
      const query = new URLSearchParams({
        pagina: String(pagina),
        por_pagina: RECLAMOS_POR_PAGINA,
      })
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
    <div className="operativo-pagina">
      <PageHeading
        title="Mis reclamos"
        subtitle="Consulta el estado y las novedades de tus casos"
        action={
          <Link
            className="operativo-primario"
            to="nuevo"
            state={{ volver: pathname + search }}
          >
            <Plus size={16} aria-hidden /> Nuevo reclamo
          </Link>
        }
      />
      <section className="operativo-panel" aria-label="Mis reclamos">
        <div className="tabla-controles">
          <div
            className="tabla-filtros"
            role="group"
            aria-label="Filtrar reclamos"
          >
            <Button
              aria-pressed={!pendientes}
              variant="ghost"
              className="tabla-filtro"
              onClick={() => setParams({})}
            >
              Todos
            </Button>
            <Button
              aria-pressed={pendientes}
              variant="ghost"
              className="tabla-filtro"
              onClick={() => setParams({ pendientes: 'true' })}
            >
              Requieren antecedentes
            </Button>
          </div>
        </div>
        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : datos.items.length ? (
          <TablaOperativa
            casos={datos.items}
            titulo="Mis reclamos"
            portal
            destino={(caso) => String(caso.id)}
            volver={'/portal/reclamos' + (params.size ? '?' + params : '')}
          />
        ) : (
          <div role="status" className="operativo-vacio">
            <Inbox size={22} aria-hidden />
            <p>
              {pendientes
                ? 'Ningún reclamo requiere antecedentes por ahora.'
                : datos.total
                  ? 'No hay reclamos en esta página.'
                  : 'Todavía no has ingresado reclamos.'}
            </p>
          </div>
        )}
        {datos && <PaginacionOperativa datos={datos} pagina={pagina} ir={ir} />}
      </section>
    </div>
  )
}

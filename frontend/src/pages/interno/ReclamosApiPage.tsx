import { useCallback, type FormEvent } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { Inbox, Search } from 'lucide-react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/context'
import { rutaListadoInterno } from '@/features/interno/listadoApi'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { PaginacionOperativa } from '@/features/reclamos/listado/PaginacionOperativa'
import { RECLAMOS_POR_PAGINA } from '@/features/reclamos/listado/paginacion'
import { TablaOperativa } from '@/features/reclamos/listado/TablaOperativa'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import type { PaginaReclamosApi } from '@/services/contratos'

export function ReclamosApiPage({ bandeja = false }: { bandeja?: boolean }) {
  const solicitar = useApiInterna()
  const { usuario } = useAuth()
  const { pathname, search } = useLocation()
  const [params, setParams] = useSearchParams()
  const busqueda = params.get('buscar')?.trim() ?? ''
  const cola = params.get('cola')
  const paginaSolicitada = params.get('pagina') ?? ''
  const pagina = /^[1-9]\d{0,8}$/.test(paginaSolicitada)
    ? Number(paginaSolicitada)
    : 1
  const titulo = bandeja
    ? 'Bandeja de trabajo'
    : usuario?.rol === 'funcionario'
      ? 'Mis casos'
      : 'Todos los reclamos'

  const funcionarioId = usuario?.rol === 'funcionario' ? usuario.id : undefined
  const consultar = useCallback(
    (signal: AbortSignal) =>
      solicitar<PaginaReclamosApi>(
        rutaListadoInterno({
          bandeja,
          funcionarioId,
          cola,
          busqueda,
          pagina,
          porPagina: RECLAMOS_POR_PAGINA,
        }),
        { signal },
      ),
    [solicitar, pagina, bandeja, busqueda, cola, funcionarioId],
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
    <div className="operativo-pagina">
      <PageHeading
        title={titulo}
        subtitle={
          bandeja
            ? 'Priorice ingresos sin asignar, antecedentes recibidos y casos con alertas de plazo.'
            : usuario?.rol === 'funcionario'
              ? 'Gestione sus reclamos por orden de vencimiento.'
              : 'Busque expedientes en cualquier estado, incluidos los cerrados y anulados.'
        }
      />
      <section className="operativo-panel" aria-label={titulo}>
        <div className="tabla-controles">
          {(bandeja || usuario?.rol === 'funcionario') && (
            <div
              className="tabla-filtros"
              role="group"
              aria-label="Filtrar por cola"
            >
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
                  className="tabla-filtro"
                  aria-pressed={(cola ?? '') === valor}
                  variant="ghost"
                  onClick={() => cambiarCola(valor)}
                >
                  {etiqueta}
                </Button>
              ))}
            </div>
          )}
          <form
            className="tabla-busqueda"
            onSubmit={buscar}
            role="search"
            aria-label={`Buscar en ${titulo.toLowerCase()}`}
          >
            <label htmlFor="buscar-casos" className="sr-only">
              Folio, asunto, empresa o consumidor
            </label>
            <input
              key={busqueda}
              id="buscar-casos"
              name="buscar"
              type="search"
              defaultValue={busqueda}
              placeholder="Folio, asunto o empresa"
              className="tabla-campo"
            />
            <Button type="submit" icon={Search} variant="ink">
              Buscar
            </Button>
            {busqueda && (
              <Button
                variant="ghost"
                onClick={() => setParams(cola ? { cola } : {})}
              >
                Limpiar
              </Button>
            )}
          </form>
        </div>

        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : (
          <>
            {datos.items.length > 0 ? (
              <TablaOperativa
                casos={datos.items}
                titulo={titulo}
                destino={(caso) => `/reclamos/${caso.id}`}
                volver={pathname + search}
              />
            ) : (
              <div className="operativo-vacio" role="status">
                <Inbox size={22} aria-hidden />
                <p>
                  {datos.total
                    ? 'No hay reclamos en esta página.'
                    : 'No se encontraron reclamos.'}
                </p>
                {busqueda && <p>Pruebe con otro texto o limpie la búsqueda.</p>}
              </div>
            )}
            <PaginacionOperativa datos={datos} pagina={pagina} ir={irAPagina} />
          </>
        )}
      </section>
    </div>
  )
}

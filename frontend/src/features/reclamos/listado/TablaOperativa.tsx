import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { PlazoOperativo } from '@/features/reclamos/PlazoOperativo'
import type { ReclamoApi } from '@/services/contratos'

export function TablaOperativa({
  casos,
  titulo,
  portal = false,
  destino,
  volver,
}: {
  casos: ReclamoApi[]
  titulo: string
  portal?: boolean
  destino: (caso: ReclamoApi) => string
  volver?: string
}) {
  return (
    <table className="tabla-operativa" aria-label={titulo} role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            Folio
          </th>
          <th scope="col" role="columnheader">
            Asunto
          </th>
          <th scope="col" role="columnheader">
            Estado
          </th>
          <th scope="col" role="columnheader">
            Vencimiento
          </th>
          <th scope="col" role="columnheader" className="tabla-flecha">
            <span className="sr-only">Expediente</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {casos.map((caso) => (
          <tr key={caso.id} role="row">
            <td role="cell" className="tabla-folio">
              {caso.folio}
            </td>
            <td role="cell" className="tabla-asunto">
              <Link
                to={destino(caso)}
                state={volver ? { volver } : undefined}
                aria-label={`${caso.asunto ?? caso.empresa_nombre} · ${caso.folio}`}
              >
                {caso.asunto ?? caso.empresa_nombre}
              </Link>
              <div className="tabla-contexto">
                {portal
                  ? caso.empresa_nombre
                  : [
                      caso.empresa_nombre,
                      caso.consumidor_nombre,
                      caso.funcionario?.nombre ?? 'Sin asignar',
                    ].join(' · ')}
              </div>
              {!portal && caso.antecedentes_recibidos && (
                <span className="tabla-antecedentes">
                  Antecedentes recibidos
                </span>
              )}
            </td>
            <td role="cell" className="tabla-estado">
              <EstadoBadge estado={caso.estado} short />
            </td>
            <td role="cell" className="tabla-plazo">
              <PlazoOperativo plazo={caso.plazo} breve />
            </td>
            <td role="cell" className="tabla-flecha">
              <ChevronRight size={18} aria-hidden />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

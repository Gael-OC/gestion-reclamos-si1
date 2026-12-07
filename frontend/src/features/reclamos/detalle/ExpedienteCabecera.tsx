import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { PlazoOperativo } from '@/features/reclamos/PlazoOperativo'
import type { DetalleReclamoApi } from '@/services/contratos'

export function ExpedienteCabecera({
  caso,
  portal = false,
}: {
  caso: DetalleReclamoApi
  portal?: boolean
}) {
  return (
    <header className="expediente-cabecera">
      <div className="expediente-titulo">
        <h1>{caso.asunto ?? caso.empresa_nombre}</h1>
        <p>
          {caso.asunto ? caso.empresa_nombre + ' · ' : ''}
          {caso.categoria}
        </p>
      </div>
      <dl className="expediente-ficha">
        <div>
          <dt>Folio</dt>
          <dd className="expediente-folio">{caso.folio}</dd>
        </div>
        <div>
          <dt>Estado actual</dt>
          <dd>
            <EstadoBadge estado={caso.estado} />
          </dd>
        </div>
        <div>
          <dt>Fecha límite</dt>
          <dd>
            <PlazoOperativo plazo={caso.plazo} />
          </dd>
        </div>
        {!portal && (
          <div>
            <dt>Responsable</dt>
            <dd>{caso.funcionario?.nombre ?? 'Sin asignar'}</dd>
          </div>
        )}
      </dl>
    </header>
  )
}

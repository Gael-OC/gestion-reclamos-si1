import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { useAuth } from '@/features/auth/context'
import { AsignarReclamoDialog } from '@/features/interno/AsignarReclamoDialog'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { ESTADOS } from '@/features/reclamos/estados'
import { Historial } from '@/features/reclamos/detalle/Historial'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'

const fechaEvento = new Intl.DateTimeFormat('es-CL', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Santiago',
})
const fechaLimite = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'long',
  timeZone: 'UTC',
})
const EVENTOS: Record<EventoApi['tipo'], string> = {
  creacion: 'Reclamo ingresado',
  actualizacion: 'Datos actualizados',
  asignacion: 'Asignación',
  reasignacion: 'Reasignación',
  cambio_estado: 'Cambio de estado',
  gestion: 'Gestión registrada',
}
const CANALES: Record<DetalleReclamoApi['canal'], string> = {
  web: 'Web',
  presencial: 'Presencial',
  telefono: 'Teléfono',
  correo: 'Correo',
}

export function DetalleReclamoApiPage() {
  const { reclamoId = '' } = useParams()
  const { state } = useLocation()
  const volver = state?.desdeBandeja ? '/supervisor/bandeja' : '/reclamos'
  if (!/^[1-9]\d*$/.test(reclamoId))
    return (
      <Glass title="Reclamo no disponible">
        <Link className="text-brand underline" to={volver}>
          Volver a los reclamos
        </Link>
      </Glass>
    )
  return <Ficha key={reclamoId} id={reclamoId} volver={volver} />
}

function Ficha({ id, volver }: { id: string; volver: string }) {
  const solicitar = useApiInterna()
  const { usuario } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const [aviso, setAviso] = useState('')
  const consultar = useCallback(
    async (signal: AbortSignal) => {
      const [reclamo, historial] = await Promise.all([
        solicitar<DetalleReclamoApi>(`/reclamos/${id}`, { signal }),
        solicitar<EventoApi[]>(`/reclamos/${id}/seguimiento`, { signal }),
      ])
      return { reclamo, historial }
    },
    [solicitar, id],
  )
  const { datos, error, recargar } = useConsulta(consultar)
  const reclamo = datos?.reclamo
  const asignable =
    (usuario?.rol === 'supervisor' || usuario?.rol === 'administrador') &&
    reclamo &&
    reclamo.estado !== 'cerrado' &&
    reclamo.estado !== 'anulado'

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <Link
        to={volver}
        className="inline-flex items-center gap-2 self-start text-label text-brand"
      >
        <ArrowLeft size={15} aria-hidden />
        {volver === '/supervisor/bandeja'
          ? 'Volver a la bandeja'
          : 'Volver a los reclamos'}
      </Link>
      <PageHeading
        title={reclamo?.folio ?? 'Detalle del reclamo'}
        action={
          asignable ? (
            <Button
              icon={UserPlus}
              variant="ink"
              onClick={() => setAbierto(true)}
            >
              {reclamo?.funcionario ? 'Reasignar' : 'Asignar'}
            </Button>
          ) : undefined
        }
      />
      {aviso && (
        <p role="status" className="text-body text-success">
          {aviso}
        </p>
      )}
      {!datos ? (
        <Glass>
          <EstadoConsulta error={error} recargar={recargar} />
        </Glass>
      ) : (
        <div className="grid min-h-0 flex-1 items-start gap-5 lg:grid-cols-2 tall:overflow-y-auto">
          <Glass
            title={datos.reclamo.empresa_nombre}
            subtitle={datos.reclamo.categoria}
          >
            <EstadoBadge estado={datos.reclamo.estado} />
            <dl className="my-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-caption text-ink-muted">Consumidor</dt>
                <dd>{datos.reclamo.consumidor_nombre}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Responsable</dt>
                <dd>{datos.reclamo.funcionario?.nombre ?? 'Sin asignar'}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Fecha límite</dt>
                <dd>
                  {fechaLimite.format(
                    new Date(datos.reclamo.plazo.fecha_limite),
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Canal</dt>
                <dd>{CANALES[datos.reclamo.canal]}</dd>
              </div>
            </dl>
            <p className="whitespace-pre-wrap break-words text-body">
              {datos.reclamo.descripcion}
            </p>
            {datos.reclamo.resultado && (
              <section className="mt-4 border-t border-glass-shade pt-3">
                <h3 className="text-label font-medium">Resultado</h3>
                <p className="whitespace-pre-wrap break-words text-body">
                  {datos.reclamo.resultado}
                </p>
              </section>
            )}
          </Glass>
          <Glass title="Seguimiento">
            {datos.historial.length ? (
              <Historial
                eventos={datos.historial.map((evento) => ({
                  fecha: fechaEvento.format(new Date(evento.fecha)),
                  titulo: EVENTOS[evento.tipo],
                  tipo: evento.tipo === 'creacion' ? 'sistema' : 'gestion',
                  detalle: [
                    evento.funcionario_nuevo?.nombre,
                    evento.estado_nuevo && ESTADOS[evento.estado_nuevo].label,
                    evento.detalle,
                    evento.usuario?.nombre,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                }))}
              />
            ) : (
              <p className="text-body text-ink-muted">
                Aún no hay eventos registrados.
              </p>
            )}
          </Glass>
        </div>
      )}
      {abierto && reclamo && (
        <AsignarReclamoDialog
          reclamo={reclamo}
          onClose={() => setAbierto(false)}
          onAsignado={(actualizado) => {
            setAbierto(false)
            setAviso(
              `${actualizado.folio} se asignó a ${actualizado.funcionario?.nombre}.`,
            )
            recargar()
          }}
        />
      )}
    </div>
  )
}

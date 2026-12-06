import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { useAuth } from '@/features/auth/context'
import { AccionesExpediente } from '@/features/interno/AccionesExpediente'
import { AsignarReclamoDialog } from '@/features/interno/AsignarReclamoDialog'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { eventoHistorial, fechaCivil } from '@/features/interno/historialApi'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { Historial } from '@/features/reclamos/detalle/Historial'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'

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
    reclamo.estado !== 'anulado' &&
    (reclamo.estado !== 'pendiente_antecedentes' || reclamo.origen !== 'portal')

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
        title={reclamo?.asunto ?? reclamo?.folio ?? 'Detalle del reclamo'}
        subtitle={reclamo?.asunto ? reclamo.folio : undefined}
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
        <>
          <AccionesExpediente
            caso={datos.reclamo}
            historial={datos.historial}
            onActualizado={(mensaje) => {
              setAviso(mensaje)
              recargar()
            }}
          />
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
                    {fechaCivil.format(
                      new Date(datos.reclamo.plazo.fecha_limite),
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Canal</dt>
                  <dd>{CANALES[datos.reclamo.canal]}</dd>
                </div>
                {datos.reclamo.comuna && (
                  <div>
                    <dt className="text-caption text-ink-muted">Comuna</dt>
                    <dd>{datos.reclamo.comuna}</dd>
                  </div>
                )}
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
                  eventos={datos.historial.map((evento) =>
                    eventoHistorial(evento),
                  )}
                />
              ) : (
                <p className="text-body text-ink-muted">
                  Aún no hay eventos registrados.
                </p>
              )}
            </Glass>
          </div>
        </>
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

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
import { fechaLocal } from '@/features/interno/historialApi'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { ExpedienteCabecera } from '@/features/reclamos/detalle/ExpedienteCabecera'
import { SeguimientoExpediente } from '@/features/reclamos/detalle/SeguimientoExpediente'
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
  const { usuario } = useAuth()
  const destino = state?.volver
  const volver =
    typeof destino === 'string' &&
    /^\/(?:supervisor(?:\/bandeja)?|reclamos|funcionario(?:\/casos)?)(?:\?|$)/.test(
      destino,
    )
      ? destino
      : usuario?.rol === 'funcionario'
        ? '/funcionario/casos'
        : '/reclamos'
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
    <div className="operativo-pagina">
      <Link to={volver} className="expediente-volver">
        <ArrowLeft size={15} aria-hidden />
        {volver === '/supervisor' || volver === '/funcionario'
          ? 'Volver al inicio'
          : volver.startsWith('/supervisor/bandeja')
            ? 'Volver a la bandeja'
            : usuario?.rol === 'funcionario'
              ? 'Volver a mis casos'
              : 'Volver a los reclamos'}
      </Link>
      {reclamo ? (
        <ExpedienteCabecera caso={reclamo} />
      ) : (
        <PageHeading title="Detalle del reclamo" />
      )}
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
        <div className="expediente-cuerpo">
          <AccionesExpediente
            caso={datos.reclamo}
            historial={datos.historial}
            asignacion={
              asignable && (
                <Button
                  icon={UserPlus}
                  variant={reclamo?.funcionario ? 'glass' : 'ink'}
                  onClick={() => setAbierto(true)}
                >
                  {reclamo?.funcionario ? 'Reasignar' : 'Asignar'}
                </Button>
              )
            }
            onActualizado={(mensaje) => {
              setAviso(mensaje)
              recargar()
            }}
          />
          <SeguimientoExpediente eventos={datos.historial} />
          <section
            className="operativo-panel expediente-datos"
            aria-labelledby="datos-internos"
          >
            <h2 id="datos-internos">Datos del reclamo</h2>
            {datos.reclamo.resultado && (
              <div className="expediente-resultado">
                <h3>
                  {datos.reclamo.estado === 'anulado'
                    ? 'Motivo de anulación'
                    : 'Resultado comunicado'}
                </h3>
                <p>{datos.reclamo.resultado}</p>
              </div>
            )}
            <p className="expediente-descripcion">
              {datos.reclamo.descripcion}
            </p>
            <dl className="expediente-datos-grid">
              <div>
                <dt>Consumidor</dt>
                <dd>{datos.reclamo.consumidor_nombre}</dd>
              </div>
              <div>
                <dt>Ingreso</dt>
                <dd>
                  <time dateTime={datos.reclamo.fecha_ingreso}>
                    {fechaLocal.format(new Date(datos.reclamo.fecha_ingreso))}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Canal</dt>
                <dd>{CANALES[datos.reclamo.canal]}</dd>
              </div>
              {datos.reclamo.comuna && (
                <div>
                  <dt>Comuna</dt>
                  <dd>{datos.reclamo.comuna}</dd>
                </div>
              )}
            </dl>
          </section>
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

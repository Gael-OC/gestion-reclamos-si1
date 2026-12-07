import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import {
  FormularioReclamo,
  ReclamoForm,
} from '@/features/reclamos/registro/ReclamoForm'
import { useApiInterna } from '@/features/interno/useApiInterna'
import { fechaLarga } from '@/lib/fechas'
import { apiConfigurada } from '@/services/api'
import type { DetalleReclamoApi } from '@/services/contratos'

export function ClienteNuevoReclamoPage() {
  const { state } = useLocation()
  const volver =
    typeof state?.volver === 'string' &&
    /^\/portal(?:\/reclamos(?:\?.*)?)?$/.test(state.volver)
      ? state.volver
      : '/portal'
  if (apiConfigurada)
    return (
      <div className="operativo-pagina recorrido-registro-pagina">
        <Link to={volver} className="expediente-volver">
          <ArrowLeft size={16} aria-hidden />
          {volver === '/portal' ? 'Volver al inicio' : 'Volver a mis reclamos'}
        </Link>
        <RegistroConectado volver={volver} />
      </div>
    )
  return (
    <div className="flex flex-1 flex-col gap-6 compact:gap-5">
      <PageHeading
        title="Nuevo reclamo"
        subtitle="Cuéntanos qué ocurrió y qué solución solicitas"
      />
      <ReclamoForm />
    </div>
  )
}

function RegistroConectado({ volver }: { volver: string }) {
  const solicitar = useApiInterna()
  return (
    <FormularioReclamo
      conectado
      volver={volver}
      registrar={async (datos, operacion) => {
        const reclamo = await solicitar<DetalleReclamoApi>('/reclamos/portal', {
          cuerpo: { ...datos, operacion },
        })
        return {
          id: String(reclamo.id),
          folio: reclamo.folio,
          asunto: reclamo.asunto ?? datos.asunto,
          limite: fechaLarga(
            new Date(reclamo.plazo.fecha_limite + 'T12:00:00'),
          ),
        }
      }}
    />
  )
}

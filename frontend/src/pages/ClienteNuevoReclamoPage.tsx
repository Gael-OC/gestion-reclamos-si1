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
  return (
    <div className="flex flex-1 flex-col gap-6 compact:gap-5">
      <PageHeading
        title="Nuevo reclamo"
        subtitle="Cuéntanos qué ocurrió y qué solución solicitas"
      />
      {apiConfigurada ? <RegistroConectado /> : <ReclamoForm />}
    </div>
  )
}

function RegistroConectado() {
  const solicitar = useApiInterna()
  return (
    <FormularioReclamo
      conectado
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

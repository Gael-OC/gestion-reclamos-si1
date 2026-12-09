import { useLocation } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { ReclamoForm } from '@/features/reclamos/registro/ReclamoForm'

export function ClienteNuevoReclamoPage() {
  const { state } = useLocation()
  const volver =
    typeof state?.volver === 'string' &&
    /^\/portal(?:\/reclamos(?:\?.*)?)?$/.test(state.volver)
      ? state.volver
      : '/portal'
  return (
    <div className="flex flex-1 flex-col gap-6 compact:gap-5">
      <PageHeading
        title="Nuevo reclamo"
        subtitle="Cuéntanos qué ocurrió y qué solución solicitas"
      />
      <ReclamoForm volver={volver} />
    </div>
  )
}

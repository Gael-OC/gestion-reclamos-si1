import { CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function EstadoConsulta({
  error,
  recargar,
}: {
  error?: string
  recargar: () => void
}) {
  if (!error)
    return (
      <div className="consulta-estado" role="status">
        <p>Cargando…</p>
        <div className="consulta-esqueleto" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      </div>
    )

  return (
    <div className="consulta-estado">
      <p role="alert" className="consulta-error">
        <CircleAlert size={19} aria-hidden /> {error}
      </p>
      <Button onClick={recargar}>Reintentar</Button>
    </div>
  )
}

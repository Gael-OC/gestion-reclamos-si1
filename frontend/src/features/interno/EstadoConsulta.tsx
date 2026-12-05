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
      <p role="status" className="text-body text-ink-muted">
        Cargando…
      </p>
    )

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-body text-danger">
        {error}
      </p>
      <Button onClick={recargar}>Reintentar</Button>
    </div>
  )
}

import { CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'

/** Carga o error de una consulta a la API, con opción de reintentar. */
export function EstadoConsulta({
  error,
  recargar,
}: {
  error?: string
  recargar: () => void
}) {
  if (!error)
    return (
      <div role="status" className="flex flex-col gap-2 p-5 text-ink-muted">
        <p>Cargando…</p>
        <div aria-hidden className="grid gap-2">
          <i className="h-2.5 w-[min(75%,26rem)] animate-pulse rounded-sm bg-brand-mist" />
          <i className="h-2.5 w-[min(55%,20rem)] animate-pulse rounded-sm bg-brand-mist" />
          <i className="h-2.5 w-[min(75%,26rem)] animate-pulse rounded-sm bg-brand-mist" />
        </div>
      </div>
    )

  return (
    <div className="flex flex-col items-start gap-3 p-5">
      <p role="alert" className="flex items-center gap-2 text-danger">
        <CircleAlert size={19} className="shrink-0" aria-hidden /> {error}
      </p>
      <Button onClick={recargar}>Reintentar</Button>
    </div>
  )
}

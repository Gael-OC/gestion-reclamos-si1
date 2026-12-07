import { Button } from '@/components/ui/Button'
import type { PaginaReclamosApi } from '@/services/contratos'

export function PaginacionOperativa({
  datos,
  pagina,
  ir,
}: {
  datos: PaginaReclamosApi
  pagina: number
  ir: (pagina: number) => void
}) {
  return (
    <div className="tabla-pie">
      <p role="status" className="text-caption text-ink-muted">
        {datos.total} {datos.total === 1 ? 'reclamo' : 'reclamos'}
      </p>
      {(datos.paginas > 1 || pagina > 1) && (
        <nav
          aria-label="Paginación"
          className="flex flex-wrap items-center gap-2"
        >
          <Button
            size="sm"
            disabled={pagina <= 1}
            onClick={() => ir(Math.min(pagina - 1, Math.max(1, datos.paginas)))}
          >
            Anterior
          </Button>
          <span className="text-caption">
            Página {pagina}
            {datos.paginas > 0 && ' de ' + datos.paginas}
          </span>
          <Button
            size="sm"
            disabled={pagina >= datos.paginas}
            onClick={() => ir(pagina + 1)}
          >
            Siguiente
          </Button>
        </nav>
      )}
    </div>
  )
}

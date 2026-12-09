import { Glass } from '@/components/ui/Glass'

/** Página que se muestra cuando la dirección no existe. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="grid flex-1 place-items-center">
      <Glass className="w-full max-w-xl">
        <h1 className="text-display">{title}</h1>
        <p className="mt-2 text-ink-muted">
          Revisa la dirección e inténtalo otra vez.
        </p>
      </Glass>
    </div>
  )
}

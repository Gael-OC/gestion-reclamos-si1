import { Link } from 'react-router'
import { ArrowRight, Mail, UserRound } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Glass } from '@/components/ui/Glass'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/context'

/** Datos de acceso del consumidor. */
export function ClienteCuentaPage() {
  const { usuario, cerrarSesion } = useAuth()
  if (!usuario) return null
  return (
    <div className="flex flex-1 flex-col gap-6 compact:gap-5">
      <PageHeading
        title="Mi cuenta"
        subtitle="Información de tu acceso al portal"
      />
      <div className="grid flex-1 content-start gap-6 lg:max-w-3xl compact:gap-5">
        <Glass className="flex flex-col justify-between gap-8 p-6 sm:p-8">
          <div className="flex items-center gap-5">
            <Avatar name={usuario.nombre} size={72} />
            <h2 className="text-display break-words">{usuario.nombre}</h2>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="glass-tile p-4">
              <dt className="flex items-center gap-2 text-caption text-ink-muted">
                <UserRound size={15} aria-hidden />
                Nombre y apellido
              </dt>
              <dd className="mt-2 text-title break-words">{usuario.nombre}</dd>
            </div>
            <div className="glass-tile p-4">
              <dt className="flex items-center gap-2 text-caption text-ink-muted">
                <Mail size={15} aria-hidden />
                Correo electrónico
              </dt>
              <dd className="mt-2 text-title break-all">{usuario.email}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 border-t border-glass-shade pt-6">
            <Link
              to="/portal/reclamos"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-label text-on-ink shadow-ink hover:bg-ink-soft"
            >
              Ir a mis reclamos
              <ArrowRight size={16} aria-hidden />
            </Link>
            <Button variant="glass" onClick={cerrarSesion}>
              Cerrar sesión
            </Button>
          </div>
        </Glass>
      </div>
    </div>
  )
}

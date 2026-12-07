import { useEffect, useRef } from 'react'
import { Layers3 } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { SessionControl } from '@/features/auth/SessionControl'
import { useAuth } from '@/features/auth/context'
import { inicioPorRol, ROLES } from '@/features/auth/model'
import type { NavItem } from './SideRail'

export function MarcoOperativo({ items }: { items: NavItem[] }) {
  const { usuario } = useAuth()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pathname])
  if (!usuario) return null

  return (
    <>
      <header className="operativo-barra">
        <div className="operativo-ancho operativo-barra-interior glass-panel">
          <Link className="operativo-marca" to={inicioPorRol(usuario.rol)}>
            <span className="operativo-marca-icono">
              <Layers3
                size={20}
                strokeWidth={1.75}
                absoluteStrokeWidth
                aria-hidden
              />
            </span>
            Gestión de Reclamos
          </Link>
          <div className="operativo-sesion">
            <span>{ROLES[usuario.rol].nombre}</span>
            <SessionControl compacto />
          </div>
          <nav aria-label="Navegación principal" className="operativo-nav">
            {items.map(({ to, label, end, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={end ?? to === '/reclamos'}
                className="operativo-nav-link"
              >
                <Icon
                  size={17}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="shrink-0"
                  aria-hidden
                />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main
        className="operativo-ancho operativo-main"
        id="contenido"
        ref={main}
        tabIndex={-1}
      >
        <Outlet />
      </main>
      <footer className="operativo-ancho operativo-pie">
        Proyecto académico UCN · Sin vinculación institucional con SERNAC
      </footer>
    </>
  )
}

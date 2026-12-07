import { useCallback } from 'react'
import {
  ArrowRight,
  BriefcaseBusiness,
  CircleCheck,
  ClipboardList,
  FileText,
  Inbox,
  Plus,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { Glass } from '@/components/ui/Glass'
import { Orb } from '@/components/ui/Orb'
import { useAuth } from '@/features/auth/context'
import { inicioPorRol, type Rol } from '@/features/auth/model'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { rutaListadoInterno } from '@/features/interno/listadoApi'
import { useApiInterna, useConsulta } from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { PlazoOperativo } from '@/features/reclamos/PlazoOperativo'
import type { PaginaReclamosApi, ReclamoApi } from '@/services/contratos'

type Acceso = { to: string; label: string; icon: LucideIcon }

const revisar = {
  to: '/supervisor/bandeja',
  label: 'Abrir bandeja de trabajo',
  icon: Inbox,
}
const reclamos = {
  to: '/reclamos',
  label: 'Ver todos los reclamos',
  icon: FileText,
}
const casos = {
  to: '/funcionario/casos',
  label: 'Abrir mis casos',
  icon: BriefcaseBusiness,
}

const contenido: Record<
  Rol,
  {
    titulo: string
    texto: string
    principal: Acceso
    secundario: Acceso
    icono: LucideIcon
    vacio: string
  }
> = {
  cliente: {
    titulo: 'Portal de reclamos',
    texto:
      'Registra un reclamo o consulta las novedades de un caso que ya ingresaste.',
    principal: {
      to: '/portal/reclamos/nuevo',
      label: 'Registrar un reclamo',
      icon: Plus,
    },
    secundario: {
      to: '/portal/reclamos',
      label: 'Ver mis reclamos',
      icon: FileText,
    },
    icono: FileText,
    vacio:
      'Cuando registres un reclamo, podrás volver aquí para consultar su estado.',
  },
  supervisor: {
    titulo: 'Revisión de reclamos',
    texto:
      'Revise los ingresos, retome los casos con antecedentes nuevos y asigne a un responsable.',
    principal: revisar,
    secundario: reclamos,
    icono: ClipboardList,
    vacio: 'La bandeja no tiene ingresos por revisar ni antecedentes nuevos.',
  },
  administrador: {
    titulo: 'Administración de reclamos',
    texto:
      'Revise los ingresos y gestione las cuentas del equipo desde su espacio de trabajo.',
    principal: revisar,
    secundario: {
      to: '/supervisor/usuarios',
      label: 'Administrar usuarios',
      icon: Users,
    },
    icono: Users,
    vacio: 'La bandeja no tiene ingresos por revisar ni antecedentes nuevos.',
  },
  funcionario: {
    titulo: 'Gestión de casos',
    texto:
      'Retome un reclamo asignado o consulte el resultado de un caso que ya cerró.',
    principal: casos,
    secundario: {
      to: '/funcionario/casos?cola=cerrados',
      label: 'Consultar cierres',
      icon: CircleCheck,
    },
    icono: BriefcaseBusiness,
    vacio:
      'No hay un reclamo listo para gestionar. Puede consultar sus casos y cierres.',
  },
}

export function InicioOperativoPage() {
  const { usuario } = useAuth()
  const solicitar = useApiInterna()
  const rol = usuario?.rol ?? 'cliente'
  const id = usuario?.id
  const portal = rol === 'cliente'
  const interno = rol === 'supervisor' || rol === 'administrador'
  const consultar = useCallback(
    async (signal: AbortSignal) => {
      const primera = async (ruta: string) =>
        (await solicitar<PaginaReclamosApi>(ruta, { signal })).items[0]

      if (portal) {
        const pendiente = await primera(
          '/reclamos?por_pagina=1&estado=pendiente_antecedentes',
        )
        return pendiente
          ? {
              caso: pendiente,
              titulo: 'Requiere tus antecedentes',
              accion: 'Aportar antecedentes',
            }
          : {
              caso: await primera('/reclamos?por_pagina=1'),
              titulo: 'Tu último reclamo',
              accion: 'Ver seguimiento',
            }
      }
      if (interno) {
        const recibido = await primera(
          rutaListadoInterno({
            bandeja: true,
            cola: 'antecedentes',
            porPagina: '1',
          }),
        )
        return recibido
          ? {
              caso: recibido,
              titulo: 'Antecedentes recibidos',
              accion: 'Revisar antecedentes',
            }
          : {
              caso: await primera(
                rutaListadoInterno({ bandeja: true, porPagina: '1' }),
              ),
              titulo: 'Ingreso por revisar',
              accion: 'Abrir expediente',
            }
      }
      return {
        caso: await primera(
          rutaListadoInterno({
            funcionarioId: id,
            porPagina: '1',
            porGestionar: true,
          }),
        ),
        titulo: 'Primero por vencimiento',
        accion: 'Abrir expediente',
      }
    },
    [id, interno, portal, solicitar],
  )
  const { datos, error, recargar } = useConsulta(consultar)
  const {
    titulo,
    texto,
    principal,
    secundario,
    icono: Icono,
    vacio,
  } = contenido[rol]
  const nombre = usuario?.nombre.trim().split(/\s+/)[0]

  return (
    <div className="operativo-pagina recorrido-inicio">
      <Glass
        padding="none"
        className="recorrido-portada"
        aria-labelledby="titulo-inicio"
      >
        <div className="recorrido-introduccion">
          <h1 id="titulo-inicio">
            {portal && nombre ? `Hola, ${nombre}` : titulo}
          </h1>
          <p>{texto}</p>
          <div className="recorrido-acciones">
            <Link
              to={principal.to}
              state={portal ? { volver: '/portal' } : undefined}
              className="operativo-primario"
            >
              <principal.icon
                size={17}
                strokeWidth={2}
                absoluteStrokeWidth
                className="shrink-0"
                aria-hidden
              />
              {principal.label}
            </Link>
            <Link to={secundario.to} className="recorrido-secundario">
              {secundario.label}
              <ArrowRight
                size={16}
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden
              />
            </Link>
          </div>
        </div>
        <div className="recorrido-ilustracion" aria-hidden="true">
          <Orb size={portal ? 12.5 : 10} className="recorrido-esfera">
            {!portal && (
              <Icono
                className="recorrido-icono"
                size={54}
                strokeWidth={2.5}
                absoluteStrokeWidth
              />
            )}
          </Orb>
          <Orb size={2.5} className="recorrido-esfera-menor" />
          {portal && <span className="recorrido-costa" />}
        </div>
      </Glass>
      <section
        className="operativo-panel recorrido-continuidad"
        aria-labelledby="titulo-continuidad"
      >
        <header>
          <h2 id="titulo-continuidad">
            {portal ? 'Seguimiento' : 'Siguiente caso'}
          </h2>
          <p>
            {datos?.caso
              ? datos.titulo
              : portal
                ? 'Tus reclamos ingresados'
                : 'Reclamos para atender'}
          </p>
        </header>
        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : datos.caso ? (
          <VistaPrevia
            caso={datos.caso}
            portal={portal}
            accion={datos.accion}
            volver={inicioPorRol(rol)}
          />
        ) : (
          <p className="recorrido-sin-casos">{vacio}</p>
        )}
      </section>
    </div>
  )
}

function VistaPrevia({
  caso,
  portal,
  accion,
  volver,
}: {
  caso: ReclamoApi
  portal: boolean
  accion: string
  volver: string
}) {
  const ruta = portal ? '/portal/reclamos/' : '/reclamos/'
  return (
    <div className="recorrido-vista-previa">
      <div className="recorrido-asunto">
        <p className="font-mono text-id text-brand">{caso.folio}</p>
        <h3>{caso.asunto ?? caso.empresa_nombre}</h3>
        {caso.asunto && (
          <p className="text-caption text-ink-muted">{caso.empresa_nombre}</p>
        )}
      </div>
      <EstadoBadge estado={caso.estado} short />
      {!portal && <PlazoOperativo plazo={caso.plazo} breve />}
      <Link
        className="recorrido-secundario"
        to={ruta + caso.id}
        state={{ volver }}
      >
        {accion}
        <ArrowRight size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      </Link>
    </div>
  )
}

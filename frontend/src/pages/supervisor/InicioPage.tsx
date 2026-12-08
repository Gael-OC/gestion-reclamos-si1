import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  ChartColumn,
  Inbox,
  TriangleAlert,
} from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { Avatar } from '@/components/ui/Avatar'
import { PageHeading } from '@/components/layout/PageHeading'
import { useAuth } from '@/features/auth/context'
import { useReclamos } from '@/features/datos/context'
import { fechaVista } from '@/features/datos/mapeo'
import { LiquidOrbs } from '@/features/dashboard/LiquidOrbs'
import { PlazosEnRiesgo } from '@/features/supervision/PlazosEnRiesgo'
import { DESTINOS_ETAPAS } from '@/features/supervision/destinos'
import { useBandeja } from '@/features/supervision/useBandeja'
import { cn } from '@/lib/cn'
import { fechaISO, hoy, saludo } from '@/lib/fechas'

const iniciales = (nombre: string) =>
  nombre
    .split(' ')
    .map((parte) => parte[0])
    .join('')

/** «Diego Muñoz» → «Diego M.», para rótulos cortos que se lean completos. */
const nombreCorto = (nombre: string) => {
  const [nombrePila, apellido] = nombre.split(' ')
  return apellido ? `${nombrePila} ${apellido[0]}.` : nombrePila
}

function Tarea({
  to,
  icono,
  titulo,
  cifra,
  detalle,
  children,
}: {
  to: string
  icono: ReactNode
  titulo: string
  cifra: string
  detalle: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="glass-tile group flex min-h-0 flex-col gap-3 p-4 hover:bg-glass-strong"
    >
      <span className="flex items-center gap-3">
        {icono}
        <span className="min-w-0 flex-1 font-medium">{titulo}</span>
        <ArrowRight
          size={16}
          strokeWidth={1.8}
          aria-hidden
          className="shrink-0 text-ink-muted transition-transform duration-300 ease-spring group-hover:translate-x-0.5 group-hover:text-ink"
        />
      </span>
      <span
        aria-hidden
        className="flex min-h-14 flex-1 items-center justify-center pt-3"
      >
        {children}
      </span>
      <span className="flex min-w-0 items-baseline gap-2.5">
        <span className="text-metric">{cifra}</span>
        <span className="min-w-0 text-caption text-ink-muted">{detalle}</span>
      </span>
    </Link>
  )
}

/**
 * Inicio de la supervisión: situación operativa al corte (KPI 2, 4, 5 y 6)
 * calculada por la API y lo que necesita una decisión hoy. Los KPI mensuales
 * (1 y 3) se analizan en el informe de Power BI.
 */
export function InicioPage() {
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const { activos, resumen, equipo, sinAsignar } = useReclamos()
  const { nuevos, antecedentes } = useBandeja()
  const [etapa1, etapa2, etapa3] = activos.etapas
  const porCarga = [...equipo].sort((a, b) => b.activos - a.activos)
  const masCarga = porCarga[0]
  const porVencidos = [
    ...equipo.map((persona) => ({
      id: persona.id,
      nombre: nombreCorto(persona.nombre),
      n: persona.vencidos,
    })),
    { id: 'sin-asignar', nombre: 'Sin asignar', n: sinAsignar.vencidos },
  ].sort((a, b) => b.n - a.n)
  const masVencidos = porVencidos.slice(0, 3)
  const restoVencidos = porVencidos
    .slice(3)
    .reduce((total, fila) => total + fila.n, 0)
  const porRevisar = nuevos + antecedentes
  const corte = fechaVista(resumen?.fecha_corte ?? fechaISO(hoy()))

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 compact:gap-3">
      <PageHeading
        title={`${saludo()}, ${usuario?.nombre.split(' ')[0] ?? ''}`}
        subtitle={`Situación operativa al corte del ${corte}`}
        action={
          <Link
            to="/supervisor/bandeja"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-label text-on-ink shadow-ink hover:bg-ink-soft"
          >
            Revisar bandeja <ArrowRight size={16} aria-hidden />
          </Link>
        }
      />
      <div className="grid flex-1 gap-6 *:min-w-0 md:grid-cols-2 lg:grid-cols-3 tall:min-h-0 tall:grid-rows-2 compact:gap-5">
        <Glass className="grid min-h-[230px] gap-4 md:col-span-2 md:grid-cols-[minmax(11rem,0.7fr)_1.6fr] tall:min-h-0 compact:p-4">
          <div className="flex flex-col justify-between gap-3">
            <div>
              <h2 className="text-title">Reclamos pendientes</h2>
              <p className="text-caption text-ink-muted">
                Activos al corte · toque una burbuja para ver sus casos
              </p>
              <p className="mt-2">
                <span className="text-hero-number">{activos.total}</span>
                <span className="ml-2 text-caption text-ink-muted">
                  activos
                </span>
              </p>
            </div>
            <Link
              to="/reclamos"
              className="pill pill-neutral self-start hover:bg-glass-strong"
            >
              Ver reclamos <ArrowUpRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="relative min-h-[130px]">
            <LiquidOrbs
              items={[etapa1, etapa2, etapa3]}
              onSelect={(index) => navigate(DESTINOS_ETAPAS[index])}
              className="absolute inset-0"
            />
          </div>
        </Glass>

        <Glass
          title="Sin responsable"
          subtitle="Activos que esperan asignación"
          className="flex min-h-[260px] flex-col tall:min-h-0 compact:p-4 [&>header]:mb-2"
        >
          <Link
            to="/reclamos?atencion=sin_asignar"
            aria-label={`${activos.sinAsignar} reclamos activos sin responsable. Ver y asignar`}
            className="group flex flex-1 flex-col items-center justify-center gap-1 text-center"
          >
            <span className="text-hero-number">{activos.sinAsignar}</span>
            <span className="text-caption text-ink-muted">
              de {activos.total} activos
            </span>
            <span className="mt-2 inline-flex items-center gap-1.5 text-label font-medium text-brand">
              Ver y asignar
              <ArrowRight
                size={14}
                aria-hidden
                className="transition-transform duration-300 ease-spring group-hover:translate-x-0.5"
              />
            </span>
          </Link>
          <p className="glass-tile mt-3 flex items-center justify-between gap-2 px-3.5 py-2.5 text-caption">
            <span className="text-ink-muted">Indicadores del proceso</span>
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <ChartColumn size={14} aria-hidden /> en Power BI
            </span>
          </p>
        </Glass>

        <Glass
          title="Plazos en riesgo"
          subtitle="Vencidos y por vencer · al corte"
          className="flex min-h-[260px] flex-col tall:min-h-0 compact:p-4 [&>header]:mb-2"
        >
          <PlazosEnRiesgo className="flex-1" />
        </Glass>

        <Glass
          title="Para hoy"
          subtitle="En orden de prioridad"
          className="flex min-h-[260px] flex-col md:col-span-2 tall:min-h-0 compact:p-4 [&>header]:mb-3"
        >
          <div className="grid flex-1 gap-4 sm:grid-cols-3 tall:min-h-0">
            <Tarea
              to="/supervisor/bandeja"
              icono={
                <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-linear-to-b from-brand-glow from-[-40%] to-brand to-70% text-on-ink">
                  <Inbox size={18} strokeWidth={1.6} aria-hidden />
                </span>
              }
              titulo="Revisar ingresos"
              cifra={String(porRevisar)}
              detalle="esperan su decisión"
            >
              <span className="flex w-full flex-col gap-2.5 text-caption">
                {[
                  { label: 'Nuevos', value: nuevos },
                  { label: 'Antecedentes recibidos', value: antecedentes },
                ].map((fila) => (
                  <span key={fila.label} className="flex flex-col gap-1">
                    <span className="flex justify-between">
                      <span className="text-ink-muted">{fila.label}</span>
                      <span className="font-medium">{fila.value}</span>
                    </span>
                    <span className="h-2.5 rounded-full bg-glass-shade">
                      <span
                        className="block h-full rounded-full bg-linear-to-r from-brand-glow to-brand"
                        style={{
                          width: `${Math.max(4, (fila.value / Math.max(1, nuevos, antecedentes)) * 100)}%`,
                        }}
                      />
                    </span>
                  </span>
                ))}
              </span>
            </Tarea>

            <Tarea
              to="/reclamos?atencion=vencidos"
              icono={
                <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-glass-strong text-danger shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-danger)_10%,transparent)]">
                  <TriangleAlert size={18} strokeWidth={1.6} aria-hidden />
                </span>
              }
              titulo="Seguir vencidos"
              cifra={String(resumen?.vencidos ?? 0)}
              detalle="casos vencidos"
            >
              <span className="flex w-full flex-col gap-2 text-caption">
                {masVencidos.map((fila) => (
                  <span
                    key={fila.id}
                    className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-2"
                  >
                    <span className="truncate text-ink-muted">
                      {fila.nombre}
                    </span>
                    <span className="flex flex-wrap gap-[3px]">
                      {Array.from(
                        { length: Math.min(fila.n, 12) },
                        (_, index) => (
                          <span
                            key={index}
                            className="size-2.5 rounded-full bg-radial-[at_35%_30%] from-[color-mix(in_srgb,var(--color-danger)_45%,white)] to-danger"
                          />
                        ),
                      )}
                    </span>
                    <span className="font-medium tabular-nums">{fila.n}</span>
                  </span>
                ))}
                {restoVencidos > 0 && (
                  <span className="text-ink-muted">
                    y {restoVencidos} más en el resto del equipo
                  </span>
                )}
              </span>
            </Tarea>

            {masCarga ? (
              <Tarea
                to="/supervisor/equipo"
                icono={<Avatar name={masCarga.nombre} size={40} />}
                titulo="Equilibrar carga"
                cifra={String(masCarga.activos)}
                detalle={`casos de ${masCarga.nombre}`}
              >
                <span className="flex h-full max-h-28 w-full items-end gap-2">
                  {porCarga.map((persona, index) => (
                    <span
                      key={persona.id}
                      title={`${persona.nombre} · ${persona.activos} casos`}
                      className="group/barra relative flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full rounded-[10px] bg-ink px-2.5 py-1 text-caption whitespace-nowrap text-on-ink shadow-ink group-hover/barra:block">
                        {persona.nombre} · {persona.activos}
                      </span>
                      <span
                        className={cn(
                          'w-full max-w-8 rounded-[10px]',
                          index === 0
                            ? 'bg-linear-to-b from-brand-glow to-brand'
                            : 'bg-glass-strong shadow-[inset_0_0_0_1px_var(--color-sky-acero)]',
                        )}
                        style={{
                          height: `${(persona.activos / Math.max(1, masCarga.activos)) * 100}%`,
                        }}
                      />
                      <span
                        className={cn(
                          'text-caption font-medium',
                          index === 0 ? 'text-ink' : 'text-ink-muted',
                        )}
                      >
                        {iniciales(persona.nombre)}
                      </span>
                    </span>
                  ))}
                </span>
              </Tarea>
            ) : (
              <p className="glass-tile grid place-items-center p-4 text-caption text-ink-muted">
                No hay funcionarios activos.
              </p>
            )}
          </div>
        </Glass>
      </div>
    </div>
  )
}

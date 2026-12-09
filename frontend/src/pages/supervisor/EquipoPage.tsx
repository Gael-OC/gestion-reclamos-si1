import { useState } from 'react'
import { Link } from 'react-router'
import { CircleCheck } from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Orb } from '@/components/ui/Orb'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PageHeading } from '@/components/layout/PageHeading'
import { AsignarDialog } from '@/features/supervision/AsignarDialog'
import { useAcciones } from '@/features/datos/acciones'
import { useReclamos, type Funcionario } from '@/features/datos/context'
import { mensajeApi } from '@/features/interno/useApiInterna'

type Orden = 'carga' | 'vencidos'
type Reasignacion = { desde: Funcionario; cantidad: number }

/**
 * Equipo para decidir a quién asignar o reasignar: solo conteos del corte.
 * La carga por funcionario con meta y semáforo (KPI 5) se analiza en Power BI.
 */
export function EquipoPage() {
  const { equipo, sinAsignar: SIN_ASIGNAR, reclamos } = useReclamos()
  const acciones = useAcciones()
  const [orden, setOrden] = useState<Orden>('carga')
  const [reasignar, setReasignar] = useState<Reasignacion | null>(null)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState('')

  if (equipo.length === 0)
    return (
      <div className="flex flex-1 flex-col gap-5">
        <PageHeading title="Equipo" subtitle="Sin funcionarios activos" />
        <Glass className="grid flex-1 place-items-center text-center">
          <p className="text-ink-muted">
            Cree un funcionario en Usuarios para empezar a asignar reclamos.
          </p>
        </Glass>
      </div>
    )

  const total = equipo.reduce((suma, persona) => suma + persona.activos, 0)
  const filas = [...equipo].sort((a, b) =>
    orden === 'carga' ? b.activos - a.activos : b.vencidos - a.vencidos,
  )

  // Casos que se pueden mover: activos del funcionario, sin esperar
  // antecedentes del consumidor (la API no los reasigna en ese estado).
  const movibles = (persona: Funcionario) =>
    reclamos
      .filter(
        (row) =>
          row.responsableId === persona.id &&
          row.diasRestantes !== null &&
          row.estado !== 'pendiente_antecedentes',
      )
      .sort((a, b) => (b.diasRestantes ?? 0) - (a.diasRestantes ?? 0))

  async function confirmar(destino: Funcionario, cantidad: number) {
    if (!reasignar || enviando) return
    const ids = movibles(reasignar.desde)
      .slice(0, cantidad)
      .map((row) => row.apiId)
    setEnviando(true)
    setFallo('')
    try {
      await acciones.reasignar(
        ids,
        destino.id,
        `Reasignación de casos: de ${reasignar.desde.nombre} a ${destino.nombre}.`,
      )
      setAviso(
        `Se movieron ${ids.length} casos de ${reasignar.desde.nombre} a ${destino.nombre}.`,
      )
      setReasignar(null)
    } catch (error) {
      setFallo(mensajeApi(error))
    } finally {
      setEnviando(false)
    }
  }

  function abrir(desde: Funcionario) {
    setFallo('')
    setReasignar({ desde, cantidad: 1 })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 compact:gap-3">
      <PageHeading
        title="Equipo"
        subtitle={`${equipo.length} funcionarios · ${total} casos asignados`}
        action={
          <SegmentedControl
            label="Ordenar"
            value={orden}
            onChange={setOrden}
            options={[
              { value: 'carga', label: 'Más casos' },
              { value: 'vencidos', label: 'Más vencidos' },
            ]}
          />
        }
      />
      <p role="status" aria-live="polite" className="sr-only">
        {aviso}
      </p>
      {aviso && (
        <div className="glass-strong flex items-center gap-2.5 self-start rounded-full px-4 py-2 text-caption font-medium text-success">
          <CircleCheck size={16} aria-hidden /> {aviso}
        </div>
      )}

      <div className="grid flex-1 gap-6 *:min-w-0 md:grid-cols-2 lg:grid-cols-3 tall:min-h-0 tall:grid-rows-[minmax(0,1fr)] compact:gap-4">
        <Glass
          title="Casos por funcionario"
          subtitle="Casos activos al corte, para decidir a quién asignar o reasignar"
          className="flex flex-col md:col-span-2 tall:min-h-0 compact:p-4 [&>header]:mb-2"
        >
          <ul className="flex min-h-0 flex-1 flex-col justify-around overflow-y-auto">
            {filas.map((persona) => {
              const margen =
                persona.activos - persona.porVencer - persona.vencidos
              return (
                <li
                  key={persona.id}
                  className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-md px-1.5 py-2 hover:bg-glass-tile compact:py-1"
                >
                  <Avatar name={persona.nombre} size={34} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {persona.nombre}
                    </span>
                    <span className="text-caption text-ink-muted">
                      {persona.activos} activos · {margen} con margen
                    </span>
                  </span>
                  <span className="flex flex-wrap justify-end gap-1.5">
                    <span className="pill pill-danger">
                      {persona.vencidos} vencidos
                    </span>
                    <span className="pill pill-warning">
                      {persona.porVencer} por vencer
                    </span>
                  </span>
                  <Button
                    size="sm"
                    disabled={
                      equipo.length < 2 || movibles(persona).length === 0
                    }
                    onClick={() => abrir(persona)}
                  >
                    Reasignar
                  </Button>
                </li>
              )
            })}
          </ul>
        </Glass>

        <Glass className="flex flex-col items-center justify-center gap-3 text-center tall:min-h-0 compact:p-4">
          <Orb tone="vacio" size={8.5}>
            <span className="text-hero-number">{SIN_ASIGNAR.total}</span>
          </Orb>
          <div>
            <h2 className="text-title">Sin responsable</h2>
            <p className="text-caption text-ink-muted">
              {SIN_ASIGNAR.ingresados} ingresados · {SIN_ASIGNAR.pendientes}{' '}
              esperan antecedentes · se cuentan aparte de los casos asignados
            </p>
          </div>
          <Link
            to="/supervisor/bandeja"
            className="glass-tile inline-flex h-10 items-center rounded-full px-4 text-caption font-medium hover:bg-glass-strong"
          >
            Ir a la bandeja
          </Link>
          <p className="text-caption text-ink-muted">
            Carga por funcionario con meta y semáforo: en Power BI
          </p>
        </Glass>
      </div>

      {reasignar && (
        <AsignarDialog
          open
          onClose={() => setReasignar(null)}
          title={`Reasignar casos de ${reasignar.desde.nombre}`}
          description="Se mueven primero los que tienen más plazo; no se mueven los que esperan antecedentes"
          desdeId={reasignar.desde.id}
          cantidad={{
            max: movibles(reasignar.desde).length,
            inicial: Math.min(
              reasignar.cantidad,
              movibles(reasignar.desde).length,
            ),
          }}
          equipo={equipo}
          enviando={enviando}
          error={fallo}
          onConfirm={(destino, cantidad) => void confirmar(destino, cantidad)}
        />
      )}
    </div>
  )
}

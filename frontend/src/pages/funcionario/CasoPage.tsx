import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Check, CircleCheck, Send } from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { Button } from '@/components/ui/Button'
import {
  useAcciones,
  useDetalle,
  type Gestion,
} from '@/features/datos/acciones'
import { resultadoEmpresa } from '@/features/datos/mapeo'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { mensajeApi } from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { PlazoChip } from '@/features/reclamos/PlazoChip'
import { PLAZO_DIAS } from '@/features/reclamos/estados'
import { COLOR_PLAZO, tonoPlazo } from '@/features/reclamos/plazo'
import { Historial } from '@/features/reclamos/detalle/Historial'
import {
  PASOS,
  RESULTADOS,
  proximoPaso,
  type Accion,
} from '@/features/funcionario/pasos'
import {
  GestionDialog,
  RespuestaDialog,
  ResultadoDialog,
  SolicitudDialog,
} from '@/features/funcionario/dialogos'
import { cn } from '@/lib/cn'

type Abierto = Accion | 'nota' | 'otra' | null

export function CasoPage() {
  const { reclamoId = '' } = useParams()
  return <CasoGestion key={reclamoId} reclamoId={reclamoId} />
}

function CasoGestion({ reclamoId }: { reclamoId: string }) {
  const {
    detalle: base,
    caso,
    eventos,
    noEncontrado,
    error,
    recargar,
    actualizando,
  } = useDetalle(reclamoId)
  const acciones = useAcciones()
  const [abierto, setAbierto] = useState<Abierto>(null)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState('')

  if (!noEncontrado && (!base || !caso))
    return <EstadoConsulta error={error} recargar={recargar} />

  if (!base || !caso) {
    return (
      <div className="grid flex-1 place-items-center">
        <Glass className="max-w-md text-center">
          <h1 className="text-display">No encontramos ese caso</h1>
          <p className="mt-2 text-ink-muted">
            Revise el folio {reclamoId} o vuelva a sus casos.
          </p>
          <Link
            to="/funcionario"
            className="mt-4 inline-block font-medium text-brand"
          >
            Ir a Mis casos
          </Link>
        </Glass>
      </div>
    )
  }

  const estadoActual = base.estado
  const dias = base.dias ?? 0
  const activo = base.dias !== null
  const historial = base.historial
  const empresa = resultadoEmpresa(eventos)
  // Con antecedentes por revisar o esperando al consumidor, el caso espera
  // a la supervisión (actividades 4 a 6 del BPMN).
  const bloqueado =
    estadoActual === 'pendiente_antecedentes' || caso.antecedentes_recibidos
  const pasoBase = proximoPaso(estadoActual, empresa, base.empresa)
  const paso =
    activo && bloqueado
      ? {
          ...pasoBase,
          titulo:
            estadoActual === 'pendiente_antecedentes'
              ? 'Esperando antecedentes del consumidor'
              : 'Antecedentes en revisión',
          texto:
            'El caso continuará cuando la supervisión revise la información del consumidor.',
          accion: null,
          boton: '',
        }
      : pasoBase
  const ultimoEmpresa = [...eventos]
    .reverse()
    .find((evento) =>
      [
        'solicitud_empresa',
        'respuesta_empresa',
        'sin_respuesta_empresa',
      ].includes(evento.tipo),
    )
  const aporte = [...eventos]
    .reverse()
    .find((evento) => evento.tipo === 'antecedentes_recibidos')
  const segundo = !activo
    ? {
        titulo: 'Resultado publicado',
        texto: caso.resultado ?? historial.at(-1)?.detalle ?? '',
      }
    : paso.accion === 'resultado' || paso.accion === 'respuesta'
      ? {
          titulo:
            paso.accion === 'resultado'
              ? 'Resultado del contacto'
              : 'Qué se le pidió a la empresa',
          texto: ultimoEmpresa?.detalle ?? 'Sin registro todavía.',
        }
      : {
          titulo: 'Antecedentes del consumidor',
          texto: aporte?.detalle ?? 'Sin antecedentes adicionales.',
        }
  const contexto = [
    { titulo: 'Qué pide el consumidor', texto: base.relato },
    segundo,
  ]

  function abrir(operacion: Abierto) {
    setFallo('')
    setAbierto(operacion)
  }

  async function registrar(operacion: () => Promise<unknown>, texto: string) {
    if (enviando) return
    setEnviando(true)
    setFallo('')
    try {
      await operacion()
      recargar()
      setAviso(texto)
      setAbierto(null)
    } catch (error) {
      setFallo(mensajeApi(error))
    } finally {
      setEnviando(false)
    }
  }
  const gestionar = (gestion: Gestion, texto: string) =>
    void registrar(() => acciones.gestionar(caso.id, gestion), texto)
  const dialogo = {
    folio: base.id,
    onClose: () => {
      if (!enviando) setAbierto(null)
    },
    envio: { enviando, error: fallo },
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 compact:gap-3">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <Link
            to="/funcionario"
            className="inline-flex items-center gap-1 text-caption font-medium text-brand"
          >
            <ArrowLeft size={14} aria-hidden /> Mis casos
          </Link>
          <div className="flex flex-wrap items-baseline gap-x-4">
            <h1 className="text-display">{base.asunto}</h1>
            <span className="text-id font-mono text-ink-muted">{base.id}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <EstadoBadge estado={estadoActual} short />
          {activo && <PlazoChip dias={dias} />}
        </div>
      </header>
      <p role="status" aria-live="polite" className="sr-only">
        {actualizando ? '' : aviso}
      </p>

      <div className="grid flex-1 gap-6 *:min-w-0 md:grid-cols-2 lg:grid-cols-3 tall:min-h-0 tall:grid-rows-[minmax(0,1.7fr)_minmax(0,1fr)] compact:grid-rows-[minmax(0,2fr)_minmax(0,1fr)] compact:gap-4">
        <Glass
          aria-labelledby="proximo"
          className="flex flex-col gap-4 px-7 py-6 md:col-span-2 tall:min-h-0 compact:gap-3 compact:p-5"
        >
          <span className="text-axis text-ink-muted uppercase">
            {paso.accion ? 'Próximo paso' : 'Listo'}
          </span>
          <div className="flex items-start gap-4">
            <span
              aria-hidden
              className={cn(
                'grid size-16 shrink-0 place-items-center rounded-full text-on-ink shadow-[0_20px_36px_-16px_#1e2b4a99]',
                paso.accion
                  ? 'bg-radial-[at_35%_28%] from-orb-acero via-orb-marino to-orb-marino-deep'
                  : 'bg-success',
              )}
            >
              {paso.accion ? (
                <Send size={26} strokeWidth={1.6} />
              ) : (
                <Check size={28} strokeWidth={2} />
              )}
            </span>
            <div>
              <h2 id="proximo" className="text-[1.5rem] leading-8 font-medium">
                {paso.titulo}
              </h2>
              <p className="max-w-[60ch] text-ink-muted">{paso.texto}</p>
            </div>
          </div>
          {aviso &&
            (actualizando ? (
              <p className="text-caption font-medium text-ink-muted">
                Actualizando el caso…
              </p>
            ) : (
              <p className="flex items-center gap-2 text-caption font-medium text-success">
                <CircleCheck size={16} aria-hidden /> {aviso}
              </p>
            ))}
          <div className="flex flex-wrap items-center gap-2.5">
            {paso.accion && (
              <Button
                variant="ink"
                disabled={actualizando}
                onClick={() => abrir(paso.accion)}
              >
                {paso.boton}
              </Button>
            )}
            {paso.accion === 'resultado' && (
              <Button disabled={actualizando} onClick={() => abrir('otra')}>
                Pedir otra gestión a la empresa
              </Button>
            )}
            {activo && !bloqueado && (
              <Button disabled={actualizando} onClick={() => abrir('nota')}>
                Agregar nota interna
              </Button>
            )}
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-2 tall:min-h-0">
            {contexto.map((item) => (
              <div
                key={item.titulo}
                className="glass-tile flex min-h-16 flex-col gap-1 overflow-y-auto px-4 py-3 compact:py-2"
              >
                <span className="text-caption text-ink-muted">
                  {item.titulo}
                </span>
                <p className="text-label font-normal">{item.texto}</p>
              </div>
            ))}
          </div>
          <ol
            aria-label="Avance del caso"
            className="flex border-t border-glass-shade pt-4"
          >
            {PASOS.map((nombre, index) => {
              const hecho = index < paso.indice
              const actual = index === paso.indice
              return (
                <li
                  key={nombre}
                  aria-current={actual ? 'step' : undefined}
                  className="relative flex flex-1 flex-col items-center gap-1.5 text-center"
                >
                  {index > 0 && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute top-3.5 right-1/2 left-[-50%] -z-10 h-0.5',
                        index <= paso.indice ? 'bg-brand' : 'bg-glass-shade',
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'grid size-7 place-items-center rounded-full text-caption font-semibold shadow-[0_0_0_3px_var(--color-glass-strong)]',
                      hecho && 'bg-brand text-on-ink',
                      actual &&
                        'bg-ink text-on-ink shadow-[0_0_0_3px_var(--color-glass-strong),0_0_0_7px_color-mix(in_srgb,var(--color-ink)_15%,transparent)]',
                      !hecho &&
                        !actual &&
                        'bg-glass-strong text-ink-muted ring-[1.5px] ring-orb-pizarra ring-inset',
                    )}
                  >
                    {hecho ? (
                      <Check size={14} strokeWidth={2.4} aria-hidden />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-caption',
                      actual ? 'font-semibold text-ink' : 'text-ink-muted',
                    )}
                  >
                    {nombre}
                  </span>
                </li>
              )
            })}
          </ol>
        </Glass>

        <Glass
          title="Plazo"
          subtitle={`${PLAZO_DIAS} días corridos desde el ingreso`}
          className="flex flex-col gap-4 tall:min-h-0 compact:p-4 [&>header]:mb-0"
        >
          <div className="grid min-h-36 flex-1 place-items-center [container-type:size]">
            <div
              role="img"
              aria-label={
                activo
                  ? `Día ${Math.min(PLAZO_DIAS, PLAZO_DIAS - dias)} de ${PLAZO_DIAS}`
                  : 'Caso cerrado'
              }
              className="relative size-[min(100cqw,100cqh)] max-h-60 max-w-60"
            >
              <svg
                viewBox="0 0 120 120"
                aria-hidden
                className="size-full -rotate-90"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  strokeWidth="8"
                  style={{ stroke: 'var(--color-glass-shade)' }}
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray={`${activo ? Math.min(100, Math.max(3, ((PLAZO_DIAS - dias) / PLAZO_DIAS) * 100)) : 100} 100`}
                  style={{
                    stroke: activo
                      ? COLOR_PLAZO[tonoPlazo(dias)]
                      : 'var(--color-success)',
                  }}
                />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-center">
                <span className="flex flex-col items-center gap-1">
                  <span
                    className="text-hero-number"
                    style={{
                      color: activo
                        ? COLOR_PLAZO[tonoPlazo(dias)]
                        : 'var(--color-success)',
                    }}
                  >
                    {!activo
                      ? 'Listo'
                      : dias === 0
                        ? 'Hoy'
                        : dias < 0
                          ? `+${-dias}`
                          : dias}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {!activo
                      ? 'caso cerrado'
                      : dias === 0
                        ? 'vence el plazo'
                        : dias < 0
                          ? 'días de atraso'
                          : 'días restantes'}
                  </span>
                </span>
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div className="glass-tile px-3.5 py-2.5">
              <dt className="text-caption text-ink-muted">Ingreso</dt>
              <dd className="font-medium">{base.fechaIngreso}</dd>
            </div>
            <div className="glass-tile px-3.5 py-2.5">
              <dt className="text-caption text-ink-muted">Fecha límite</dt>
              <dd className="font-medium">{base.fechaLimite}</dd>
            </div>
          </dl>
        </Glass>

        <Glass
          title="Lo último"
          className="flex flex-col md:col-span-2 tall:min-h-0 tall:overflow-y-auto compact:p-4 [&>header]:mb-2"
        >
          <Historial eventos={historial.slice(-4)} />
        </Glass>

        <Glass
          title="Datos"
          className="flex flex-col gap-3 tall:min-h-0 tall:overflow-y-auto compact:p-4 [&>header]:mb-0"
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            {[
              ['Consumidor', base.consumidor],
              ['Empresa', base.empresa],
              ['Comuna', base.comuna],
              ['Mercado', base.mercado],
            ].map(([dt, dd]) => (
              <div key={dt}>
                <dt className="text-caption text-ink-muted">{dt}</dt>
                <dd className="font-medium">{dd}</dd>
              </div>
            ))}
          </dl>
          <p className="text-caption text-ink-muted">{base.relato}</p>
        </Glass>
      </div>

      {(abierto === 'analizar' || abierto === 'nota') && (
        <GestionDialog
          {...dialogo}
          modo={abierto === 'analizar' ? 'analisis' : 'nota'}
          onSave={({ texto, tipo }) =>
            gestionar(
              {
                accion: abierto === 'analizar' ? 'analizar' : 'nota',
                descripcion: `${tipo}: ${texto}`,
              },
              abierto === 'analizar'
                ? 'Análisis guardado. El caso pasó a En gestión.'
                : 'Nota interna guardada.',
            )
          }
        />
      )}
      {(abierto === 'solicitar' || abierto === 'otra') && (
        <SolicitudDialog
          {...dialogo}
          empresa={base.empresa}
          onSave={({ hasta, texto }) =>
            gestionar(
              {
                accion: 'solicitar_empresa',
                descripcion: texto,
                // El diálogo usa DD-MM-AAAA; la API espera AAAA-MM-DD.
                responder_antes_de: hasta.split('-').reverse().join('-'),
              },
              'Solicitud registrada. El caso pasó a Esperando respuesta de empresa.',
            )
          }
        />
      )}
      {abierto === 'respuesta' && (
        <RespuestaDialog
          {...dialogo}
          empresa={base.empresa}
          onSave={({ respondio, texto, otraGestion }) =>
            gestionar(
              {
                accion: 'registrar_respuesta',
                respondio,
                descripcion: respondio
                  ? texto
                  : 'La empresa no respondió a tiempo.',
                otra_gestion: otraGestion,
              },
              otraGestion
                ? 'Respuesta guardada. Pida una nueva gestión a la empresa.'
                : 'Respuesta guardada. Ya puede informar el resultado.',
            )
          }
        />
      )}
      {abierto === 'resultado' && (
        <ResultadoDialog
          {...dialogo}
          dias={dias}
          sugerirSinRespuesta={empresa === 'sin_respuesta'}
          onSave={({ resultado, mensaje }) =>
            void registrar(
              () =>
                acciones.cerrar(
                  caso.id,
                  `${RESULTADOS[resultado]}: ${mensaje}`,
                ),
              `Resultado publicado en el portal. Caso cerrado ${dias >= 0 ? 'dentro' : 'fuera'} de plazo.`,
            )
          }
        />
      )}
    </div>
  )
}

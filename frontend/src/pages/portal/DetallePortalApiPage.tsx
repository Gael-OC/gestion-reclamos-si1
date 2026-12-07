import { useCallback, useState, type FormEvent } from 'react'
import { ArrowLeft, Send } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { TextField } from '@/components/ui/TextField'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import { fechaLocal } from '@/features/interno/historialApi'
import {
  mensajeApi,
  useApiInterna,
  useConsulta,
} from '@/features/interno/useApiInterna'
import { ExpedienteCabecera } from '@/features/reclamos/detalle/ExpedienteCabecera'
import { SeguimientoExpediente } from '@/features/reclamos/detalle/SeguimientoExpediente'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'

export function DetallePortalApiPage() {
  const { reclamoId = '' } = useParams()
  const { state } = useLocation()
  const volver =
    typeof state?.volver === 'string' &&
    /^\/portal(?:\/reclamos)?(?:\?|$)/.test(state.volver)
      ? state.volver
      : '/portal/reclamos'
  const solicitar = useApiInterna()
  const [aviso, setAviso] = useState('')
  const ruta = '/reclamos/' + reclamoId
  const consultar = useCallback(
    async (signal: AbortSignal) => {
      const [caso, historial] = await Promise.all([
        solicitar<DetalleReclamoApi>(ruta, { signal }),
        solicitar<EventoApi[]>(ruta + '/seguimiento', { signal }),
      ])
      return { caso, historial }
    },
    [solicitar, ruta],
  )
  const { datos, error, recargar } = useConsulta(consultar)
  const caso = datos?.caso
  const solicitud =
    datos &&
    [...datos.historial]
      .reverse()
      .find((evento) => evento.estado_nuevo === 'pendiente_antecedentes')
  return (
    <div className="operativo-pagina">
      <Link to={volver} className="expediente-volver">
        <ArrowLeft size={16} aria-hidden />
        {volver === '/portal' ? 'Volver al inicio' : 'Volver a mis reclamos'}
      </Link>
      {caso ? (
        <ExpedienteCabecera caso={caso} portal />
      ) : (
        <PageHeading title="Detalle del reclamo" />
      )}
      {aviso && (
        <p role="status" className="text-body text-success">
          {aviso}
        </p>
      )}
      {!datos ? (
        <Glass>
          <EstadoConsulta error={error} recargar={recargar} />
        </Glass>
      ) : (
        <div className="expediente-cuerpo">
          {datos.caso.estado === 'pendiente_antecedentes' ? (
            <AporteFormulario
              key={reclamoId}
              solicitud={
                solicitud?.detalle ??
                'Agrega la información solicitada para que revisemos el caso.'
              }
              enviar={(contenido) =>
                solicitar(ruta + '/antecedentes', { cuerpo: { contenido } })
              }
              enviado={() => {
                setAviso(
                  'Recibimos tus antecedentes. Supervisión revisará el caso.',
                )
                recargar()
              }}
            />
          ) : (
            datos.caso.resultado && (
              <section
                className="operativo-panel expediente-accion expediente-resultado"
                aria-labelledby="resultado-portal"
              >
                <h2 id="resultado-portal">
                  {datos.caso.estado === 'anulado'
                    ? 'Motivo de anulación'
                    : 'Resultado del reclamo'}
                </h2>
                <p>{datos.caso.resultado}</p>
              </section>
            )
          )}
          <SeguimientoExpediente eventos={datos.historial} portal />
          <section
            className="operativo-panel expediente-datos"
            aria-labelledby="datos-portal"
          >
            <h2 id="datos-portal">Datos del reclamo</h2>
            <p className="expediente-descripcion">{datos.caso.descripcion}</p>
            <dl className="expediente-datos-grid">
              <div>
                <dt>Ingreso</dt>
                <dd>
                  <time dateTime={datos.caso.fecha_ingreso}>
                    {fechaLocal.format(new Date(datos.caso.fecha_ingreso))}
                  </time>
                </dd>
              </div>
              {datos.caso.comuna && (
                <div>
                  <dt>Comuna</dt>
                  <dd>{datos.caso.comuna}</dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}

function AporteFormulario({
  solicitud,
  enviar,
  enviado,
}: {
  solicitud: string
  enviar: (contenido: string) => Promise<unknown>
  enviado: () => void
}) {
  const [contenido, setContenido] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  async function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (enviando) return
    if (contenido.trim().length < 10) {
      setError('Describe los antecedentes con al menos 10 caracteres.')
      document.getElementById('aporte-contenido')?.focus()
      return
    }
    setEnviando(true)
    setError('')
    try {
      await enviar(contenido.trim())
      enviado()
    } catch (fallo) {
      setError(mensajeApi(fallo))
      setEnviando(false)
    }
  }
  return (
    <section
      className="operativo-panel expediente-accion"
      aria-labelledby="titulo-aporte"
    >
      <h2 id="titulo-aporte">Tu caso necesita más antecedentes</h2>
      <form className="space-y-4" noValidate onSubmit={confirmar}>
        <p className="whitespace-pre-wrap break-words text-body">{solicitud}</p>
        <TextField
          id="aporte-contenido"
          label="Información adicional"
          required
          multiline
          maxLength={2000}
          value={contenido}
          onValueChange={(valor) => {
            setContenido(valor)
            setError('')
          }}
          error={error}
        />
        {error && (
          <span className="sr-only" role="alert">
            {error}
          </span>
        )}
        <Button type="submit" variant="ink" icon={Send} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar antecedentes'}
        </Button>
      </form>
    </section>
  )
}

import { useCallback, useState, type FormEvent } from 'react'
import { ArrowLeft, Send } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { TextField } from '@/components/ui/TextField'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import {
  eventoHistorial,
  fechaCivil,
  fechaLocal,
} from '@/features/interno/historialApi'
import {
  mensajeApi,
  useApiInterna,
  useConsulta,
} from '@/features/interno/useApiInterna'
import { EstadoBadge } from '@/features/reclamos/EstadoBadge'
import { Historial } from '@/features/reclamos/detalle/Historial'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'

export function DetallePortalApiPage() {
  const { reclamoId = '' } = useParams()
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
    <div className="flex flex-1 flex-col gap-4">
      <Link
        to="/portal/reclamos"
        className="inline-flex items-center gap-2 self-start text-label text-brand underline-offset-4 hover:underline"
      >
        <ArrowLeft size={16} aria-hidden /> Volver a mis reclamos
      </Link>
      <PageHeading
        title={caso?.asunto ?? caso?.folio ?? 'Detalle del reclamo'}
        subtitle={caso && caso.folio + ' · ' + caso.empresa_nombre}
        action={caso && <EstadoBadge estado={caso.estado} />}
      />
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
        <>
          {datos.caso.estado === 'pendiente_antecedentes' && (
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
          )}
          {datos.caso.resultado && (
            <Glass
              title={
                datos.caso.estado === 'anulado'
                  ? 'Motivo de anulación'
                  : 'Resultado del reclamo'
              }
            >
              <p className="whitespace-pre-wrap break-words text-body">
                {datos.caso.resultado}
              </p>
            </Glass>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Glass title="Datos del reclamo">
              <p className="whitespace-pre-wrap break-words text-body">
                {datos.caso.descripcion}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-glass-rim pt-3">
                <div>
                  <dt className="text-caption text-ink-muted">Ingreso</dt>
                  <dd>
                    {fechaLocal.format(new Date(datos.caso.fecha_ingreso))}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">
                    Fecha límite de gestión
                  </dt>
                  <dd>
                    {fechaCivil.format(new Date(datos.caso.plazo.fecha_limite))}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Mercado</dt>
                  <dd>{datos.caso.categoria}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Comuna</dt>
                  <dd>{datos.caso.comuna}</dd>
                </div>
              </dl>
            </Glass>
            <Glass title="Seguimiento" subtitle="Novedades compartidas contigo">
              <Historial
                eventos={datos.historial.map((evento) =>
                  eventoHistorial(evento, true),
                )}
              />
            </Glass>
          </div>
        </>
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
    <Glass title="Tu caso necesita más antecedentes">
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
    </Glass>
  )
}

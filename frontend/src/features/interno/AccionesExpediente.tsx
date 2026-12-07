import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { TextField } from '@/components/ui/TextField'
import { useAuth } from '@/features/auth/context'
import {
  GestionDialog,
  RespuestaDialog,
  ResultadoDialog,
  SolicitudDialog,
} from '@/features/funcionario/dialogos'
import { RESULTADOS } from '@/features/funcionario/escenario'
import {
  proximoPaso,
  type Accion,
  type ResultadoEmpresa,
} from '@/features/funcionario/pasos'
import type { DetalleReclamoApi, EventoApi } from '@/services/contratos'
import { mensajeApi, useApiInterna } from './useApiInterna'

type Operacion = Accion | 'pedir' | 'anular' | 'nota' | 'revisar'

export function AccionesExpediente({
  caso,
  historial,
  onActualizado,
  asignacion,
}: {
  caso: DetalleReclamoApi
  historial: EventoApi[]
  onActualizado: (aviso: string) => void
  asignacion?: ReactNode
}) {
  const { usuario } = useAuth()
  const solicitar = useApiInterna()
  const [abierto, setAbierto] = useState<Operacion | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  if (!usuario || caso.estado === 'cerrado' || caso.estado === 'anulado')
    return null
  const supervisor =
    usuario.rol === 'supervisor' || usuario.rol === 'administrador'
  if (!supervisor && caso.funcionario?.id !== Number(usuario.id)) return null
  const decisionEmpresa = [...historial]
    .reverse()
    .find((evento) =>
      [
        'respuesta_empresa',
        'sin_respuesta_empresa',
        'otra_gestion_empresa',
        'otra_gestion_sin_respuesta_empresa',
        'solicitud_empresa',
      ].includes(evento.tipo),
    )
  const resultadoEmpresa: ResultadoEmpresa =
    decisionEmpresa?.tipo === 'respuesta_empresa'
      ? 'respuesta'
      : decisionEmpresa?.tipo === 'sin_respuesta_empresa'
        ? 'sin_respuesta'
        : null
  const paso = proximoPaso(caso.estado, resultadoEmpresa, caso.empresa_nombre)
  const pendiente = caso.estado === 'pendiente_antecedentes'
  const puedePedir =
    !pendiente &&
    caso.estado !== 'esperando_empresa' &&
    caso.origen === 'portal'
  const bloqueado = pendiente || caso.antecedentes_recibidos

  function abrir(operacion: Operacion) {
    setError('')
    setMensaje('')
    setAbierto(operacion)
  }

  function cerrar() {
    if (!enviando) setAbierto(null)
  }

  async function guardar(sufijo: string, cuerpo: object, aviso: string) {
    if (enviando) return
    setEnviando(true)
    setError('')
    try {
      await solicitar('/reclamos/' + caso.id + sufijo, { cuerpo })
      setAbierto(null)
      onActualizado(aviso)
    } catch (fallo) {
      setError(mensajeApi(fallo))
    } finally {
      setEnviando(false)
    }
  }

  const dialogo = {
    folio: caso.folio,
    onClose: cerrar,
    envio: { enviando, error },
  }
  const empresa = caso.empresa_nombre
  const avisoRevision = caso.antecedentes_recibidos
    ? 'Revise la información entregada en el seguimiento.'
    : pendiente
      ? 'El expediente está a la espera de antecedentes del consumidor.'
      : 'Revise el expediente antes de asignar o decidir si necesita más información.'
  return (
    <section
      className="operativo-panel expediente-accion"
      aria-labelledby="titulo-accion"
    >
      <h2 id="titulo-accion">
        {supervisor
          ? 'Próxima acción'
          : bloqueado
            ? 'Antecedentes del caso'
            : paso.titulo}
      </h2>
      <p>
        {supervisor
          ? avisoRevision
          : bloqueado
            ? 'El caso podrá continuar cuando supervisión revise los antecedentes.'
            : paso.texto}
      </p>
      {supervisor ? (
        <div className="expediente-botones">
          {asignacion}
          {caso.antecedentes_recibidos && caso.funcionario && (
            <Button variant="ink" onClick={() => abrir('revisar')}>
              Confirmar revisión
            </Button>
          )}
          {puedePedir && (
            <Button onClick={() => abrir('pedir')}>Pedir antecedentes</Button>
          )}
          <Button variant="ghost" onClick={() => abrir('anular')}>
            Anular reclamo
          </Button>
        </div>
      ) : (
        !bloqueado && (
          <div className="expediente-botones">
            {paso.accion && (
              <Button
                variant="ink"
                onClick={() => {
                  if (paso.accion) abrir(paso.accion)
                }}
              >
                {paso.boton}
              </Button>
            )}
            {paso.accion === 'resultado' && (
              <Button onClick={() => abrir('solicitar')}>
                Pedir otra gestión a la empresa
              </Button>
            )}
            <Button variant="ghost" onClick={() => abrir('nota')}>
              Agregar nota interna
            </Button>
          </div>
        )
      )}

      {(abierto === 'analizar' || abierto === 'nota') && (
        <GestionDialog
          {...dialogo}
          modo={abierto === 'analizar' ? 'analisis' : 'nota'}
          onSave={({ texto, tipo }) =>
            void guardar(
              '/gestiones',
              { accion: abierto, descripcion: tipo + ': ' + texto },
              'Gestión registrada.',
            )
          }
        />
      )}
      {abierto === 'solicitar' && (
        <SolicitudDialog
          {...dialogo}
          empresa={empresa}
          onSave={({ hasta, texto }) =>
            void guardar(
              '/gestiones',
              {
                accion: 'solicitar_empresa',
                descripcion: texto,
                responder_antes_de: hasta.split('-').reverse().join('-'),
              },
              'Solicitud registrada. El caso queda esperando respuesta.',
            )
          }
        />
      )}
      {abierto === 'respuesta' && (
        <RespuestaDialog
          {...dialogo}
          empresa={empresa}
          onSave={({ respondio, texto, otraGestion }) =>
            void guardar(
              '/gestiones',
              {
                accion: 'registrar_respuesta',
                respondio,
                descripcion: respondio
                  ? texto
                  : 'La empresa no respondió a tiempo.',
                otra_gestion: otraGestion,
              },
              'Registro de la empresa guardado.',
            )
          }
        />
      )}
      {abierto === 'resultado' && (
        <ResultadoDialog
          {...dialogo}
          dias={caso.plazo.dias_restantes ?? 0}
          sugerirSinRespuesta={resultadoEmpresa === 'sin_respuesta'}
          onSave={({ resultado, mensaje: publicado }) =>
            void guardar(
              '/estado',
              {
                estado: 'cerrado',
                comentario: RESULTADOS[resultado] + ': ' + publicado,
              },
              'Resultado publicado y reclamo cerrado.',
            )
          }
        />
      )}
      {(abierto === 'pedir' ||
        abierto === 'anular' ||
        abierto === 'revisar') && (
        <Dialog
          open
          onClose={cerrar}
          title={
            abierto === 'anular'
              ? 'Anular reclamo'
              : abierto === 'revisar'
                ? 'Confirmar revisión'
                : 'Pedir antecedentes'
          }
          description={caso.folio}
          onSubmit={() => {
            if (abierto === 'revisar') {
              void guardar(
                '/revision',
                {},
                'Antecedentes revisados. El responsable ya puede continuar.',
              )
            } else if (mensaje.trim().length >= 10) {
              const anulacion = abierto === 'anular'
              void guardar(
                '/estado',
                {
                  estado: anulacion ? 'anulado' : 'pendiente_antecedentes',
                  comentario: mensaje.trim(),
                },
                anulacion
                  ? 'Reclamo anulado.'
                  : 'Solicitud disponible en el portal del consumidor.',
              )
            } else setError('Escribe al menos 10 caracteres.')
          }}
          footer={
            <>
              <Button onClick={cerrar} disabled={enviando}>
                Cancelar
              </Button>
              <Button variant="ink" type="submit" disabled={enviando}>
                {enviando
                  ? 'Guardando…'
                  : abierto === 'anular'
                    ? 'Confirmar anulación'
                    : abierto === 'revisar'
                      ? 'Confirmar revisión'
                      : 'Enviar solicitud'}
              </Button>
            </>
          }
        >
          {abierto === 'revisar' ? (
            <p className="text-body">
              El funcionario podrá continuar con la gestión del reclamo.
            </p>
          ) : (
            <TextField
              id="mensaje-supervision"
              label={
                abierto === 'anular'
                  ? 'Motivo de anulación'
                  : 'Mensaje para el consumidor'
              }
              multiline
              required
              maxLength={2000}
              value={mensaje}
              disabled={enviando}
              error={
                error === 'Escribe al menos 10 caracteres.' ? error : undefined
              }
              onValueChange={(valor) => {
                setMensaje(valor)
                setError('')
              }}
            />
          )}
          {error && (
            <p role="alert" className="text-body text-danger">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </section>
  )
}

import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { TextField } from '@/components/ui/TextField'
import { EstadoConsulta } from './EstadoConsulta'
import { mensajeApi, useApiInterna, useConsulta } from './useApiInterna'
import type { CargaApi, DetalleReclamoApi } from '@/services/contratos'

export function AsignarReclamoDialog({
  reclamo,
  onClose,
  onAsignado,
}: {
  reclamo: DetalleReclamoApi
  onClose: () => void
  onAsignado: (reclamo: DetalleReclamoApi) => void
}) {
  const solicitar = useApiInterna()
  const [destino, setDestino] = useState<number>()
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  const consultar = useCallback(
    (signal: AbortSignal) =>
      solicitar<CargaApi[]>('/asignaciones/carga', { signal }),
    [solicitar],
  )
  const { datos, error, recargar } = useConsulta(consultar)
  const opciones = datos
    ?.filter(({ funcionario }) => funcionario.id !== reclamo.funcionario?.id)
    .sort((a, b) => a.reclamos_activos - b.reclamos_activos)
  const seleccion = opciones?.find(
    ({ funcionario }) => funcionario.id === destino,
  )

  async function confirmar() {
    if (!seleccion || enviando) return
    setEnviando(true)
    setErrorEnvio('')
    try {
      const actualizado = await solicitar<DetalleReclamoApi>(
        `/reclamos/${reclamo.id}/asignacion`,
        {
          cuerpo: {
            funcionario_id: seleccion.funcionario.id,
            motivo: motivo.trim() || null,
          },
        },
      )
      onAsignado(actualizado)
    } catch (error) {
      setErrorEnvio(mensajeApi(error))
      setEnviando(false)
    }
  }

  return (
    <Dialog
      open
      title={reclamo.funcionario ? 'Reasignar reclamo' : 'Asignar reclamo'}
      description={reclamo.folio}
      onClose={() => {
        if (!enviando) onClose()
      }}
      onSubmit={confirmar}
      footer={
        <>
          <Button onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variant="ink" disabled={!seleccion || enviando}>
            {enviando ? 'Asignando…' : 'Confirmar asignación'}
          </Button>
        </>
      }
    >
      {!opciones ? (
        <EstadoConsulta error={error} recargar={recargar} />
      ) : opciones.length === 0 ? (
        <p className="text-body text-ink-muted">
          No hay funcionarios disponibles para este reclamo.
        </p>
      ) : (
        <>
          <fieldset disabled={enviando} className="flex flex-col gap-2">
            <legend className="mb-2 text-label">Funcionario responsable</legend>
            {opciones.map(({ funcionario, reclamos_activos }) => (
              <label
                key={funcionario.id}
                className="glass-tile flex cursor-pointer items-center gap-3 p-3"
              >
                <input
                  type="radio"
                  name="funcionario"
                  value={funcionario.id}
                  checked={destino === funcionario.id}
                  onChange={() => setDestino(funcionario.id)}
                  className="size-4 accent-brand"
                />
                <span className="flex-1">{funcionario.nombre}</span>
                <span className="text-caption text-ink-muted">
                  {reclamos_activos}{' '}
                  {reclamos_activos === 1 ? 'activo' : 'activos'}
                </span>
              </label>
            ))}
          </fieldset>
          <TextField
            label="Motivo (opcional)"
            value={motivo}
            onValueChange={setMotivo}
            maxLength={2000}
          />
        </>
      )}
      {errorEnvio && (
        <p role="alert" className="text-body text-danger">
          {errorEnvio}
        </p>
      )}
    </Dialog>
  )
}

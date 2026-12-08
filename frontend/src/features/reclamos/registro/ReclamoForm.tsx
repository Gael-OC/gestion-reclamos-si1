import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CircleCheck,
  FileText,
  MapPin,
  Plus,
} from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { EstadoBadge } from '../EstadoBadge'
import { useAcciones } from '@/features/datos/acciones'
import { fechaLarga, hoy, sumarDias } from '@/lib/fechas'
import { PLAZO_DIAS } from '../estados'
import type { NuevoReclamoDatos } from '../listado/model'
import { validarNuevoReclamo } from './validacion'

const comunas = [
  'Andacollo',
  'Canela',
  'Combarbalá',
  'Coquimbo',
  'Illapel',
  'La Higuera',
  'La Serena',
  'Los Vilos',
  'Monte Patria',
  'Ovalle',
  'Paiguano',
  'Punitaqui',
  'Río Hurtado',
  'Salamanca',
  'Vicuña',
]
/** Mercados del catálogo de clasificación cargado en PostgreSQL. */
const MERCADOS = [
  'Educación',
  'Mercado financiero',
  'Retail',
  'Salud',
  'Seguros',
  'Servicios básicos',
  'Telecomunicaciones',
  'Transporte',
  'Turismo',
  'Vivienda',
]
const vacio: NuevoReclamoDatos = {
  asunto: '',
  empresa: '',
  mercado: '',
  comuna: '',
  descripcion: '',
}
type ReclamoRegistrado = {
  id: string
  folio: string
  asunto: string
  limite: string
}
type Registrar = (
  datos: NuevoReclamoDatos,
  operacion: string,
) => Promise<ReclamoRegistrado>

/**
 * Registro de un reclamo desde el portal (actividad 1 del BPMN). La API
 * valida los datos, asigna el folio y calcula la fecha límite.
 */
export function ReclamoForm({ volver }: { volver?: string }) {
  const { registrarPortal } = useAcciones()
  return (
    <FormularioReclamo
      volver={volver}
      registrar={async (datos, operacion) => {
        const reclamo = await registrarPortal(datos, operacion)
        return {
          id: reclamo.folio,
          folio: reclamo.folio,
          asunto: reclamo.asunto ?? datos.asunto,
          limite: fechaLarga(
            new Date(`${reclamo.plazo.fecha_limite}T12:00:00`),
          ),
        }
      }}
    />
  )
}

/** Recibe el registro y el plazo desde el proveedor del entorno. */
function FormularioReclamo({
  registrar,
  volver = '/portal/reclamos',
}: {
  registrar: Registrar
  volver?: string
}) {
  const navigate = useNavigate()
  const [datos, setDatos] = useState<NuevoReclamoDatos>(vacio)
  const [errores, setErrores] = useState<
    Partial<Record<keyof NuevoReclamoDatos, string>>
  >({})
  const [registrado, setRegistrado] = useState<ReclamoRegistrado | null>(null)
  const [operacion, setOperacion] = useState(() => crypto.randomUUID())
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  const completos = Object.values(datos).filter((value) => value.trim()).length

  function cambiar(campo: keyof NuevoReclamoDatos, value: string) {
    setDatos((prev) => ({ ...prev, [campo]: value }))
    setErrores((prev) => ({ ...prev, [campo]: undefined }))
    setErrorEnvio('')
  }

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (enviando) return
    const nuevosErrores = validarNuevoReclamo(datos)
    setErrores(nuevosErrores)
    const primero = Object.keys(nuevosErrores)[0]
    if (primero) {
      document.getElementById(`nuevo-${primero}`)?.focus()
      return
    }
    const limpios = {
      ...datos,
      asunto: datos.asunto.trim(),
      empresa: datos.empresa.trim(),
      descripcion: datos.descripcion.trim(),
    }
    setEnviando(true)
    setErrorEnvio('')
    try {
      setRegistrado(await registrar(limpios, operacion))
    } catch (error) {
      setErrorEnvio(
        error instanceof Error
          ? error.message
          : 'No pudimos registrar el reclamo.',
      )
    } finally {
      setEnviando(false)
    }
  }

  if (registrado) {
    return (
      <div className="grid flex-1 place-items-center">
        <Glass className="w-full max-w-xl p-6 sm:p-8">
          <span className="glass-tile grid size-14 place-items-center rounded-full text-success">
            <CircleCheck size={28} strokeWidth={1.5} aria-hidden />
          </span>
          <h2 className="mt-5 text-display" role="status">
            Reclamo registrado
          </h2>
          <p className="mt-3 font-mono text-title">{registrado.folio}</p>
          <p className="mt-2 break-words text-body text-ink-muted">
            {registrado.asunto}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <EstadoBadge estado="ingresado" />
            <span className="pill pill-neutral">
              Fecha límite {registrado.limite}
            </span>
          </div>
          <p className="mt-6 text-caption text-ink-muted">
            La supervisión revisará los antecedentes. Verás cada novedad en Mis
            reclamos.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="ink"
              iconRight={ArrowRight}
              onClick={() => navigate(`/portal/reclamos/${registrado.id}`)}
            >
              Ver reclamo
            </Button>
            <Button
              icon={Plus}
              onClick={() => {
                setDatos(vacio)
                setErrores({})
                setRegistrado(null)
                setOperacion(crypto.randomUUID())
              }}
            >
              Registrar otro
            </Button>
          </div>
        </Glass>
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={enviar}
      className="grid min-h-0 flex-1 gap-6 lg:grid-cols-3 compact:gap-5"
    >
      <Glass
        title="Antecedentes del reclamo"
        subtitle="Completa los campos marcados con *"
        className="flex min-h-0 flex-col lg:col-span-2 compact:p-4"
      >
        <div className="min-h-0 flex-1 tall:overflow-y-auto tall:pr-1">
          {errorEnvio && (
            <p role="alert" className="mb-4 text-body text-danger">
              {errorEnvio}
            </p>
          )}
          {Object.values(errores).some(Boolean) && (
            <p role="alert" className="mb-4 text-caption text-danger">
              Revisa los campos marcados para continuar.
            </p>
          )}
          <fieldset
            disabled={enviando}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <TextField
              id="nuevo-asunto"
              label="Asunto"
              value={datos.asunto}
              onValueChange={(value) => cambiar('asunto', value)}
              placeholder="Por ejemplo, cobro duplicado en una compra"
              maxLength={120}
              required
              error={errores.asunto}
              className="sm:col-span-full"
            />
            <TextField
              id="nuevo-empresa"
              label="Empresa"
              value={datos.empresa}
              onValueChange={(value) => cambiar('empresa', value)}
              placeholder="Nombre de la empresa"
              maxLength={100}
              required
              error={errores.empresa}
            />
            <SelectField
              id="nuevo-comuna"
              label="Comuna"
              value={datos.comuna}
              onValueChange={(value) => cambiar('comuna', value)}
              options={[
                { value: '', label: 'Selecciona una comuna' },
                ...comunas.map((value) => ({ value, label: value })),
              ]}
              required
              error={errores.comuna}
            />
            <SelectField
              id="nuevo-mercado"
              label="Mercado"
              value={datos.mercado}
              onValueChange={(value) => cambiar('mercado', value)}
              options={[
                { value: '', label: 'Selecciona un mercado' },
                ...MERCADOS.map((value) => ({ value, label: value })),
              ]}
              required
              error={errores.mercado}
              className="sm:col-span-2"
            />
            <TextField
              id="nuevo-descripcion"
              label="Descripción"
              value={datos.descripcion}
              onValueChange={(value) => cambiar('descripcion', value)}
              placeholder="Describe lo ocurrido y qué solución solicitas."
              multiline
              maxLength={2000}
              required
              error={errores.descripcion}
              hint={`${datos.descripcion.length.toLocaleString('es-CL')} / 2.000 caracteres`}
              className="sm:col-span-full"
            />
          </fieldset>
        </div>
        <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-glass-shade pt-4">
          <Button
            variant="ghost"
            icon={ArrowLeft}
            onClick={() => navigate(volver)}
            disabled={enviando}
          >
            Cancelar
          </Button>
          <Button variant="ink" icon={Plus} type="submit" disabled={enviando}>
            {enviando ? 'Registrando…' : 'Registrar reclamo'}
          </Button>
        </div>
      </Glass>

      <Glass className="flex min-w-0 flex-col gap-5 lg:min-h-0 compact:p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-title">Resumen del registro</h2>
          <span className="pill pill-neutral">{completos} / 5</span>
        </div>
        <div className="min-h-0 flex-1 space-y-5 tall:overflow-y-auto tall:pr-1">
          <div className="glass-tile rounded-md p-4">
            <span className="mb-3 inline-flex size-9 items-center justify-center rounded-full bg-glass-strong shadow-tile">
              <FileText size={18} strokeWidth={1.6} aria-hidden />
            </span>
            <p className="break-words text-title">
              {datos.asunto.trim() || 'Tu nuevo reclamo'}
            </p>
            <p className="mt-2 flex items-start gap-2 break-words text-caption text-ink-muted">
              <Building2
                size={14}
                strokeWidth={1.6}
                className="mt-0.5 shrink-0"
                aria-hidden
              />
              <span className="min-w-0 break-words">
                {datos.empresa.trim() || 'Empresa por completar'}
              </span>
            </p>
            <p className="mt-2 flex items-start gap-2 text-caption text-ink-muted">
              <MapPin
                size={14}
                strokeWidth={1.6}
                className="mt-0.5 shrink-0"
                aria-hidden
              />
              {datos.comuna || 'Comuna por seleccionar'}
            </p>
            <p className="mt-2 text-caption text-ink-muted">
              {datos.mercado || 'Mercado por seleccionar'}
            </p>
          </div>
          <dl className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-caption text-ink-muted">Estado inicial</dt>
              <dd>
                <EstadoBadge estado="ingresado" />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-caption text-ink-muted">Fecha límite</dt>
              <dd className="text-label">
                {fechaLarga(sumarDias(hoy(), PLAZO_DIAS))}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-caption text-ink-muted">Fecha de ingreso</dt>
              <dd className="flex items-center gap-1.5 text-label">
                <CalendarDays size={14} strokeWidth={1.6} aria-hidden />
                {fechaLarga(hoy())}
              </dd>
            </div>
          </dl>
        </div>
      </Glass>
    </form>
  )
}

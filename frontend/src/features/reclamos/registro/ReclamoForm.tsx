import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CircleCheck,
  FileText,
  ClipboardCheck,
  MessagesSquare,
  Search,
  MapPin,
  Plus,
} from 'lucide-react'
import { Orb } from '@/components/ui/Orb'
import { Glass } from '@/components/ui/Glass'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { EstadoBadge } from '../EstadoBadge'
import { useReclamosDemo } from '../demo/context'
import { MERCADOS } from '../listado/mockData'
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

export function ReclamoForm() {
  const { registrar } = useReclamosDemo()
  return (
    <FormularioReclamo
      registrar={async (datos) => {
        const reclamo = registrar(datos)
        return {
          id: reclamo.id,
          folio: reclamo.id,
          asunto: reclamo.asunto,
          limite: fechaLarga(sumarDias(hoy(), PLAZO_DIAS)),
        }
      }}
    />
  )
}

/** Recibe el registro y el plazo desde el proveedor del entorno. */
export function FormularioReclamo({
  registrar,
  conectado = false,
  volver = '/portal/reclamos',
}: {
  registrar: Registrar
  conectado?: boolean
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
  const encabezado = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (conectado && registrado) encabezado.current?.focus()
  }, [conectado, registrado])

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

  if (conectado && registrado) {
    return (
      <div className="recorrido-registro">
        <Glass padding="lg" className="recorrido-comprobante">
          <Orb size={3.75} className="text-success">
            <CircleCheck size={28} strokeWidth={1.6} aria-hidden />
          </Orb>
          <h1 ref={encabezado} tabIndex={-1}>
            Reclamo registrado
          </h1>
          <p className="recorrido-texto">{registrado.asunto}</p>
          <dl className="recorrido-datos">
            <div>
              <dt>Folio</dt>
              <dd className="font-mono text-brand">{registrado.folio}</dd>
            </div>
            <div>
              <dt>Fecha límite</dt>
              <dd>{registrado.limite}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd>
                <EstadoBadge estado="ingresado" />
              </dd>
            </div>
          </dl>
          <div className="recorrido-acciones">
            <Link
              to={`/portal/reclamos/${registrado.id}`}
              state={{ volver }}
              className="operativo-primario"
            >
              Ver seguimiento{' '}
              <ArrowRight
                size={16}
                strokeWidth={2}
                absoluteStrokeWidth
                className="shrink-0"
                aria-hidden
              />
            </Link>
          </div>
        </Glass>
        <GuiaRegistro registrado />
      </div>
    )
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
      className={
        conectado
          ? 'recorrido-registro'
          : 'grid min-h-0 flex-1 gap-6 lg:grid-cols-3 compact:gap-5'
      }
    >
      <Glass
        title={conectado ? undefined : 'Antecedentes del reclamo'}
        subtitle={conectado ? undefined : 'Completa los campos marcados con *'}
        className={
          conectado
            ? 'recorrido-formulario'
            : 'flex min-h-0 flex-col lg:col-span-2 compact:p-4'
        }
      >
        {conectado && (
          <header className="recorrido-encabezado">
            <h1>Nuevo reclamo</h1>
            <p>Cuéntanos qué pasó y qué solución esperas de la empresa.</p>
          </header>
        )}
        <div
          className={
            conectado
              ? 'recorrido-campos'
              : 'min-h-0 flex-1 tall:overflow-y-auto tall:pr-1'
          }
        >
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
            className={
              conectado
                ? 'grid min-w-0 gap-3 sm:grid-cols-3'
                : 'grid min-w-0 gap-4 sm:grid-cols-2'
            }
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
              className={conectado ? undefined : 'sm:col-span-2'}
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
              className={
                conectado
                  ? 'sm:col-span-full recorrido-descripcion'
                  : 'sm:col-span-full'
              }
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

      {conectado && (
        <GuiaRegistro
          asunto={datos.asunto.trim()}
          empresa={datos.empresa.trim()}
        />
      )}
      {!conectado && (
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
                <dt className="text-caption text-ink-muted">
                  Fecha de ingreso
                </dt>
                <dd className="flex items-center gap-1.5 text-label">
                  <CalendarDays size={14} strokeWidth={1.6} aria-hidden />
                  {fechaLarga(hoy())}
                </dd>
              </div>
            </dl>
          </div>
        </Glass>
      )}
    </form>
  )
}

function GuiaRegistro({
  asunto,
  empresa,
  registrado = false,
}: {
  asunto?: string
  empresa?: string
  registrado?: boolean
}) {
  return (
    <aside
      className="glass-panel recorrido-guia"
      aria-labelledby="titulo-guia-registro"
    >
      <div className="recorrido-guia-encabezado">
        <Orb size={3.5}>
          <ClipboardCheck size={25} strokeWidth={1.55} aria-hidden />
        </Orb>
        <h2 id="titulo-guia-registro">
          {registrado ? 'Qué sigue' : 'Después de registrar'}
        </h2>
      </div>
      <ul>
        <li>
          <FileText size={17} aria-hidden />
          <div>
            <p>Conserva tu folio</p>
            <span>
              {registrado
                ? 'Puedes usarlo para identificar este reclamo.'
                : 'Al enviar verás tu folio y la fecha límite de gestión.'}
            </span>
          </div>
        </li>
        <li>
          <MessagesSquare size={17} aria-hidden />
          <div>
            <p>Revisa si te piden antecedentes</p>
            <span>
              Si necesitamos más información, podrás agregarla desde el reclamo.
            </span>
          </div>
        </li>
        <li>
          <Search size={17} aria-hidden />
          <div>
            <p>Consulta el resultado</p>
            <span>
              El estado y la respuesta quedan disponibles en Mis reclamos.
            </span>
          </div>
        </li>
      </ul>
      {(asunto || empresa) && (
        <div className="recorrido-borrador">
          <h3>Tu borrador</h3>
          {asunto && <p>{asunto}</p>}
          {empresa && <p className="text-ink-muted">{empresa}</p>}
        </div>
      )}
    </aside>
  )
}

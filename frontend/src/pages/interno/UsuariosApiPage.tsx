import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Glass } from '@/components/ui/Glass'
import { TextField } from '@/components/ui/TextField'
import { useAuth } from '@/features/auth/context'
import { ROLES, emailValido } from '@/features/auth/model'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import {
  mensajeApi,
  useApiInterna,
  useConsulta,
} from '@/features/interno/useApiInterna'
import type { RolInterno, UsuarioApi } from '@/services/contratos'

const roles: RolInterno[] = ['funcionario', 'supervisor', 'administrador']

export function UsuariosApiPage() {
  const solicitar = useApiInterna()
  const { usuario } = useAuth()
  const [seleccion, setSeleccion] = useState<UsuarioApi | 'nuevo' | null>(null)
  const [aviso, setAviso] = useState('')
  const consultar = useCallback(
    (signal: AbortSignal) => solicitar<UsuarioApi[]>('/usuarios', { signal }),
    [solicitar],
  )
  const { datos, error, recargar } = useConsulta(consultar)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <PageHeading
        title="Usuarios internos"
        subtitle="Administra las cuentas del equipo"
        action={
          <Button
            variant="ink"
            icon={Plus}
            onClick={() => setSeleccion('nuevo')}
          >
            Nuevo usuario
          </Button>
        }
      />
      {aviso && (
        <p role="status" className="text-body text-success">
          {aviso}
        </p>
      )}
      <Glass className="flex min-h-0 flex-1 flex-col">
        {!datos ? (
          <EstadoConsulta error={error} recargar={recargar} />
        ) : (
          <ul className="divide-y divide-glass-shade tall:min-h-0 tall:overflow-y-auto">
            {datos
              .filter((cuenta) => cuenta.rol !== 'cliente')
              .map((cuenta) => (
                <li
                  key={cuenta.id}
                  className="grid items-center gap-2 px-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="break-words font-medium">{cuenta.nombre}</p>
                    <p className="break-words text-caption text-ink-muted">
                      {cuenta.correo}
                    </p>
                  </div>
                  <p className="text-label">
                    {ROLES[cuenta.rol].nombre} ·{' '}
                    {cuenta.activo ? 'Activo' : 'Inactivo'}
                  </p>
                  <Button
                    size="sm"
                    aria-label={'Editar a ' + cuenta.nombre}
                    onClick={() => setSeleccion(cuenta)}
                  >
                    Editar
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </Glass>
      {seleccion && (
        <UsuarioInternoDialog
          cuenta={seleccion === 'nuevo' ? null : seleccion}
          esPropia={
            seleccion !== 'nuevo' && String(seleccion.id) === usuario?.id
          }
          cerrar={() => setSeleccion(null)}
          guardado={(nombre) => {
            setSeleccion(null)
            setAviso('Cuenta guardada para ' + nombre + '.')
            recargar()
          }}
        />
      )}
    </div>
  )
}

function UsuarioInternoDialog({
  cuenta,
  esPropia,
  cerrar,
  guardado,
}: {
  cuenta: UsuarioApi | null
  esPropia: boolean
  cerrar: () => void
  guardado: (nombre: string) => void
}) {
  const solicitar = useApiInterna()
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [correo, setCorreo] = useState(cuenta?.correo ?? '')
  const [rol, setRol] = useState<RolInterno>(
    cuenta && cuenta.rol !== 'cliente' ? cuenta.rol : 'funcionario',
  )
  const [contrasena, setContrasena] = useState('')
  const [activo, setActivo] = useState(cuenta?.activo ?? true)
  const [intento, setIntento] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const errores = {
    nombre: nombre.trim().length < 2 ? 'Escribe el nombre del usuario.' : '',
    correo: !cuenta && !emailValido(correo) ? 'Ingresa un correo válido.' : '',
    contrasena:
      (!cuenta || contrasena) && contrasena.length < 8
        ? 'Usa al menos 8 caracteres.'
        : '',
  }
  const salir = () => {
    if (!enviando) cerrar()
  }

  async function guardar() {
    if (enviando) return
    setIntento(true)
    if (Object.values(errores).some(Boolean)) return
    setEnviando(true)
    setError('')
    try {
      const actualizada = cuenta
        ? await solicitar<UsuarioApi>('/usuarios/' + cuenta.id, {
            metodo: 'PATCH',
            cuerpo: {
              nombre: nombre.trim(),
              rol,
              activo,
              contrasena: contrasena || undefined,
            },
          })
        : await solicitar<UsuarioApi>('/usuarios', {
            cuerpo: {
              nombre: nombre.trim(),
              correo: correo.trim(),
              rol,
              contrasena,
            },
          })
      guardado(actualizada.nombre)
    } catch (fallo) {
      setError(mensajeApi(fallo))
      setEnviando(false)
    }
  }

  return (
    <Dialog
      open
      onClose={salir}
      title={cuenta ? 'Editar usuario' : 'Nuevo usuario'}
      onSubmit={() => void guardar()}
      footer={
        <>
          <Button onClick={salir} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variant="ink" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Guardar cuenta'}
          </Button>
        </>
      }
    >
      <TextField
        label="Nombre"
        required
        value={nombre}
        onValueChange={setNombre}
        maxLength={120}
        disabled={enviando}
        error={intento ? errores.nombre : undefined}
      />
      <TextField
        label="Correo electrónico"
        required
        type="email"
        value={correo}
        onValueChange={setCorreo}
        maxLength={254}
        disabled={enviando || Boolean(cuenta)}
        error={intento ? errores.correo : undefined}
      />
      <label className="grid gap-1.5 text-caption text-ink-muted">
        Perfil
        <select
          value={rol}
          disabled={enviando || esPropia}
          onChange={(event) => setRol(event.target.value as RolInterno)}
          className="h-11 rounded-full border border-glass-rim bg-glass-strong px-4 text-label text-ink shadow-tile disabled:opacity-60"
        >
          {roles.map((valor) => (
            <option value={valor} key={valor}>
              {ROLES[valor].nombre}
            </option>
          ))}
        </select>
      </label>
      <TextField
        label={cuenta ? 'Nueva contraseña (opcional)' : 'Contraseña'}
        type="password"
        autoComplete="new-password"
        required={!cuenta}
        value={contrasena}
        onValueChange={setContrasena}
        disabled={enviando}
        maxLength={128}
        error={intento ? errores.contrasena : undefined}
      />
      {cuenta && (
        <label className="flex items-center gap-2 text-label">
          <input
            type="checkbox"
            checked={activo}
            disabled={enviando || esPropia}
            onChange={(event) => setActivo(event.target.checked)}
            className="size-4 accent-brand"
          />
          Cuenta activa
        </label>
      )}
      {error && (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      )}
    </Dialog>
  )
}

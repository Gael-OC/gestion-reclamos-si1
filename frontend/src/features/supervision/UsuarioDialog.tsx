import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Dialog } from '@/components/ui/Dialog'
import { TextField } from '@/components/ui/TextField'
import { emailValido } from '@/features/auth/model'
import { mensajeApi, useApiInterna } from '@/features/interno/useApiInterna'
import type { RolInterno, UsuarioApi } from '@/services/contratos'

type UsuarioDialogProps = {
  onClose: () => void
  /** Cuenta a editar; `null` para crear una nueva. */
  usuario: UsuarioApi | null
  /** Funcionario con reclamos activos: la API no permite cambiar su perfil. */
  tieneCasos: boolean
  /** La sesión no puede cambiar su propio perfil. */
  esPropia: boolean
  /** Correos de las demás cuentas, para avisar antes de enviar. */
  correos: string[]
  onSaved: (cuenta: UsuarioApi) => void
}

const PERFILES: { value: RolInterno; label: string }[] = [
  { value: 'funcionario', label: 'Funcionario' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'administrador', label: 'Administrador' },
]

/**
 * Alta y edición de cuentas internas (gestión de usuarios). Valida en el
 * navegador y la API vuelve a validar: correo único, contraseña de 8 o más
 * caracteres y perfil fijo mientras el funcionario tenga casos activos.
 */
export function UsuarioDialog({
  onClose,
  usuario,
  tieneCasos,
  esPropia,
  correos,
  onSaved,
}: UsuarioDialogProps) {
  const solicitar = useApiInterna()
  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [correo, setCorreo] = useState(usuario?.correo ?? '')
  const [perfil, setPerfil] = useState<RolInterno[]>([
    usuario && usuario.rol !== 'cliente' ? usuario.rol : 'funcionario',
  ])
  const [contrasena, setContrasena] = useState('')
  const [intento, setIntento] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [fallo, setFallo] = useState('')
  const bloqueado = tieneCasos || esPropia

  const errores = {
    nombre:
      nombre.trim().split(/\s+/).filter(Boolean).length < 2
        ? 'Escriba nombre y apellido.'
        : '',
    correo: usuario
      ? ''
      : !emailValido(correo)
        ? 'Escriba un correo electrónico válido.'
        : correos.includes(correo.trim().toLowerCase())
          ? 'Ya existe un usuario con ese correo.'
          : '',
    contrasena:
      (!usuario || contrasena) && contrasena.length < 8
        ? 'Use al menos 8 caracteres.'
        : '',
  }
  const mostrar = (campo: keyof typeof errores) =>
    intento ? errores[campo] || undefined : undefined

  async function guardar() {
    if (enviando) return
    setIntento(true)
    if (Object.values(errores).some(Boolean)) return
    setEnviando(true)
    setFallo('')
    try {
      const cuenta = usuario
        ? await solicitar<UsuarioApi>(`/usuarios/${usuario.id}`, {
            metodo: 'PATCH',
            cuerpo: {
              nombre: nombre.trim(),
              rol: bloqueado ? undefined : perfil[0],
              contrasena: contrasena || undefined,
            },
          })
        : await solicitar<UsuarioApi>('/usuarios', {
            cuerpo: {
              nombre: nombre.trim(),
              correo: correo.trim().toLowerCase(),
              rol: perfil[0],
              contrasena,
            },
          })
      onSaved(cuenta)
    } catch (error) {
      setFallo(mensajeApi(error))
      setEnviando(false)
    }
  }

  const salir = () => {
    if (!enviando) onClose()
  }

  return (
    <Dialog
      open
      onClose={salir}
      title={usuario ? 'Editar usuario' : 'Nuevo usuario'}
      onSubmit={() => void guardar()}
      footer={
        <>
          <Button onClick={salir} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variant="ink" disabled={enviando}>
            {enviando
              ? 'Guardando…'
              : usuario
                ? 'Guardar cambios'
                : 'Crear usuario'}
          </Button>
        </>
      }
    >
      {(fallo || (intento && Object.values(errores).some(Boolean))) && (
        <p
          role="alert"
          className="rounded-md bg-white px-3.5 py-2.5 text-caption font-medium text-danger shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--color-danger)_30%,transparent)]"
        >
          {fallo || 'Revise los campos marcados.'}
        </p>
      )}
      <TextField
        label="Nombre y apellido"
        value={nombre}
        onValueChange={setNombre}
        maxLength={120}
        required
        disabled={enviando}
        error={mostrar('nombre')}
      />
      <TextField
        label="Correo"
        type="email"
        value={correo}
        onValueChange={setCorreo}
        placeholder="nombre@correo.cl"
        maxLength={254}
        required
        disabled={enviando || Boolean(usuario)}
        error={mostrar('correo')}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-caption text-ink-muted">Perfil</span>
        {bloqueado && usuario ? (
          <>
            <span className="text-label">
              {PERFILES.find((item) => item.value === usuario.rol)?.label}
            </span>
            <p className="text-caption text-ink-muted">
              {esPropia
                ? 'No puede cambiar el perfil de su propia cuenta.'
                : 'Reasigne los reclamos activos antes de cambiar el perfil.'}
            </p>
          </>
        ) : (
          <ChipGroup
            label="Perfil"
            options={PERFILES}
            value={perfil}
            onChange={(value) => {
              if (value.length) setPerfil(value)
            }}
          />
        )}
      </div>
      <TextField
        label={usuario ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}
        type="password"
        autoComplete="new-password"
        value={contrasena}
        onValueChange={setContrasena}
        maxLength={128}
        required={!usuario}
        disabled={enviando}
        error={mostrar('contrasena')}
      />
    </Dialog>
  )
}

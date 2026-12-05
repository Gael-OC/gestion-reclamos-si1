import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Dialog } from '@/components/ui/Dialog'
import { TextField } from '@/components/ui/TextField'
import type { UsuarioInterno } from './escenario'

type UsuarioDialogProps = {
  onClose: () => void
  usuario: UsuarioInterno | null
  tieneCasos: boolean
  /** Correos de las demás cuentas. */
  correos: string[]
  onSave: (datos: Pick<UsuarioInterno, 'nombre' | 'correo' | 'perfil'>) => void
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function UsuarioDialog({
  onClose,
  usuario,
  tieneCasos,
  correos,
  onSave,
}: UsuarioDialogProps) {
  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [correo, setCorreo] = useState(usuario?.correo ?? '')
  const [perfil, setPerfil] = useState<UsuarioInterno['perfil'][]>([
    usuario?.perfil ?? 'funcionario',
  ])
  const [intento, setIntento] = useState(false)

  const errores = {
    nombre:
      nombre.trim().split(/\s+/).filter(Boolean).length < 2
        ? 'Escriba nombre y apellido.'
        : '',
    correo: !CORREO.test(correo.trim())
      ? 'Escriba un correo electrónico válido.'
      : correos.includes(correo.trim().toLowerCase())
        ? 'Ya existe un usuario con ese correo.'
        : '',
  }
  const mostrar = (campo: keyof typeof errores) =>
    intento ? errores[campo] || undefined : undefined

  function guardar() {
    setIntento(true)
    if (errores.nombre || errores.correo) return
    onSave({
      nombre: nombre.trim(),
      correo: correo.trim().toLowerCase(),
      perfil: tieneCasos && usuario ? usuario.perfil : perfil[0],
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={usuario ? 'Editar usuario' : 'Nuevo usuario'}
      onSubmit={guardar}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="ink">
            {usuario ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      {intento && (errores.nombre || errores.correo) && (
        <p
          role="alert"
          className="rounded-md bg-white px-3.5 py-2.5 text-caption font-medium text-danger shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--color-danger)_30%,transparent)]"
        >
          Revise los campos marcados.
        </p>
      )}
      <TextField
        label="Nombre y apellido"
        value={nombre}
        onValueChange={setNombre}
        required
        error={mostrar('nombre')}
      />
      <TextField
        label="Correo"
        type="email"
        value={correo}
        onValueChange={setCorreo}
        placeholder="nombre@correo.cl"
        required
        error={mostrar('correo')}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-caption text-ink-muted">Perfil</span>
        {tieneCasos ? (
          <>
            <span className="text-label">
              {usuario?.perfil === 'supervisor' ? 'Supervisor' : 'Funcionario'}
            </span>
            <p className="text-caption text-ink-muted">
              Reasigne los reclamos activos antes de cambiar el perfil.
            </p>
          </>
        ) : (
          <ChipGroup
            label="Perfil"
            options={[
              { value: 'supervisor', label: 'Supervisor' },
              { value: 'funcionario', label: 'Funcionario' },
            ]}
            value={perfil}
            onChange={setPerfil}
          />
        )}
      </div>
    </Dialog>
  )
}

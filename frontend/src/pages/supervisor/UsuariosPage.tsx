import { useCallback, useState } from 'react'
import {
  CircleCheck,
  Pencil,
  Plus,
  TriangleAlert,
  UserPlus,
} from 'lucide-react'
import { Glass } from '@/components/ui/Glass'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Orb } from '@/components/ui/Orb'
import { Switch } from '@/components/ui/Switch'
import { PageHeading } from '@/components/layout/PageHeading'
import { useAuth } from '@/features/auth/context'
import { useReclamos } from '@/features/datos/context'
import { EstadoConsulta } from '@/features/interno/EstadoConsulta'
import {
  mensajeApi,
  useApiInterna,
  useConsulta,
} from '@/features/interno/useApiInterna'
import { UsuarioDialog } from '@/features/supervision/UsuarioDialog'
import type { UsuarioApi } from '@/services/contratos'
import { cn } from '@/lib/cn'

const ETIQUETA = {
  administrador: 'Administración',
  supervisor: 'Supervisión',
} as const

/**
 * Gestión de usuarios (requisito del enunciado): altas, edición de perfil y
 * acceso activo de las cuentas internas, contra `GET/POST/PATCH /usuarios`.
 */
export function UsuariosPage() {
  const { reclamos } = useReclamos()
  const { usuario: sesion } = useAuth()
  const solicitar = useApiInterna()
  const consultar = useCallback(
    (signal: AbortSignal) => solicitar<UsuarioApi[]>('/usuarios', { signal }),
    [solicitar],
  )
  const cuentas = useConsulta(consultar)
  const [formulario, setFormulario] = useState<'nuevo' | UsuarioApi | null>(
    null,
  )
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean } | null>(
    null,
  )
  const [cambiando, setCambiando] = useState<number | null>(null)

  if (!cuentas.datos)
    return <EstadoConsulta error={cuentas.error} recargar={cuentas.recargar} />

  const todos = cuentas.datos
  const usuarios = todos
    .filter((u) => u.rol !== 'cliente')
    .sort(
      (a, b) =>
        ['administrador', 'supervisor', 'funcionario'].indexOf(a.rol) -
          ['administrador', 'supervisor', 'funcionario'].indexOf(b.rol) ||
        a.nombre.localeCompare(b.nombre, 'es-CL'),
    )
  const CONSUMIDORES = todos.length - usuarios.length
  const supervisores = usuarios.filter((u) => u.rol !== 'funcionario').length
  const funcionarios = usuarios.length - supervisores
  const activos = usuarios.filter((u) => u.activo).length
  const editando = typeof formulario === 'object' ? formulario : null
  const casosActivos = new Map<string, number>()
  for (const { responsableId, estado } of reclamos) {
    if (responsableId && estado !== 'cerrado' && estado !== 'anulado') {
      casosActivos.set(
        responsableId,
        (casosActivos.get(responsableId) ?? 0) + 1,
      )
    }
  }

  async function alternar(usuario: UsuarioApi) {
    if (usuario.activo && casosActivos.has(String(usuario.id))) {
      setAviso({
        texto: `Reasigne los reclamos activos de ${usuario.nombre} antes de desactivar la cuenta.`,
        error: true,
      })
      return
    }
    setCambiando(usuario.id)
    try {
      await solicitar(`/usuarios/${usuario.id}`, {
        metodo: 'PATCH',
        cuerpo: { activo: !usuario.activo },
      })
      setAviso({
        texto: `${usuario.nombre} quedó ${usuario.activo ? 'sin acceso' : 'con acceso activo'}.`,
      })
      cuentas.recargar()
    } catch (error) {
      setAviso({ texto: mensajeApi(error), error: true })
    } finally {
      setCambiando(null)
    }
  }

  function guardado(cuenta: UsuarioApi) {
    setAviso({
      texto: editando
        ? `Se guardaron los datos de ${cuenta.nombre}.`
        : `${cuenta.nombre} ya puede ingresar al sistema.`,
    })
    setFormulario(null)
    cuentas.recargar()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 compact:gap-3">
      <PageHeading
        title="Usuarios"
        subtitle="Accesos y perfiles del sistema"
        action={
          <Button
            variant="ink"
            icon={UserPlus}
            onClick={() => setFormulario('nuevo')}
          >
            Nuevo usuario
          </Button>
        }
      />
      {aviso && (
        <div
          role={aviso.error ? 'alert' : 'status'}
          className={cn(
            'glass-strong flex items-center gap-2.5 self-start rounded-full px-4 py-2 text-caption font-medium',
            aviso.error ? 'text-danger' : 'text-success',
          )}
        >
          {aviso.error ? (
            <TriangleAlert size={16} aria-hidden />
          ) : (
            <CircleCheck size={16} aria-hidden />
          )}
          {aviso.texto}
        </div>
      )}

      <div className="grid flex-1 gap-6 *:min-w-0 lg:grid-cols-[minmax(15rem,0.8fr)_2.2fr] tall:min-h-0">
        <Glass
          title="Perfiles"
          className="flex flex-col tall:min-h-0 compact:p-4"
        >
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <Orb size={5.5}>
              <span>
                <span className="block text-title">{supervisores}</span>
                <span className="text-caption text-ink-muted">Supervisión</span>
              </span>
            </Orb>
            <Orb size={7}>
              <span>
                <span className="block text-metric">{funcionarios}</span>
                <span className="text-caption text-ink-muted">
                  Funcionarios
                </span>
              </span>
            </Orb>
            <Orb tone="marino" size={7}>
              <span>
                <span className="block text-metric">{CONSUMIDORES}</span>
                <span className="text-caption">Consumidores</span>
              </span>
            </Orb>
          </div>
          <p className="text-center text-caption text-ink-muted">
            Los consumidores crean su cuenta en el portal
          </p>
        </Glass>

        <Glass
          title="Equipo interno"
          subtitle={`${usuarios.length} personas · ${activos} con acceso activo`}
          className="flex flex-col tall:min-h-0 tall:overflow-y-auto compact:p-4"
        >
          <ul className="grid flex-1 content-start gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {usuarios.map((usuario) => (
              <li
                key={usuario.id}
                className={cn(
                  'glass-tile flex flex-col items-center gap-2 px-3 pt-4 pb-3.5 text-center',
                  !usuario.activo && 'opacity-70',
                )}
              >
                <Avatar
                  name={usuario.nombre}
                  size={50}
                  className={cn(!usuario.activo && 'grayscale')}
                />
                <span className="font-medium">{usuario.nombre}</span>
                <span className="max-w-full truncate text-caption text-ink-muted">
                  {usuario.correo}
                </span>
                <span
                  className={cn(
                    'pill',
                    usuario.rol !== 'funcionario'
                      ? 'pill-filled'
                      : usuario.activo
                        ? 'pill-neutral'
                        : 'pill-muted',
                  )}
                >
                  {usuario.rol === 'funcionario'
                    ? `Funcionario · ${casosActivos.get(String(usuario.id)) ?? 0} casos activos`
                    : ETIQUETA[usuario.rol as keyof typeof ETIQUETA]}
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <Switch
                    checked={usuario.activo}
                    disabled={
                      cambiando !== null || String(usuario.id) === sesion?.id
                    }
                    onChange={() => void alternar(usuario)}
                    label={`Acceso de ${usuario.nombre}`}
                  />
                  <span className="text-caption text-ink-muted">
                    {usuario.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  icon={Pencil}
                  aria-label={`Editar a ${usuario.nombre}`}
                  onClick={() => setFormulario(usuario)}
                >
                  Editar
                </Button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setFormulario('nuevo')}
                className="flex h-full min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-[1.5px] border-dashed border-ink-muted/40 px-3 py-4 text-center hover:bg-glass-tile"
              >
                <span className="grid size-12 place-items-center rounded-full bg-glass-strong shadow-tile">
                  <Plus size={20} strokeWidth={1.6} aria-hidden />
                </span>
                <span className="font-medium">Agregar persona</span>
                <span className="text-caption text-ink-muted">
                  Funcionario, supervisor o administrador
                </span>
              </button>
            </li>
          </ul>
        </Glass>
      </div>

      {formulario && (
        <UsuarioDialog
          onClose={() => setFormulario(null)}
          usuario={editando}
          tieneCasos={
            editando !== null && casosActivos.has(String(editando.id))
          }
          esPropia={editando !== null && String(editando.id) === sesion?.id}
          correos={todos
            .filter((u) => u.id !== editando?.id)
            .map((u) => u.correo.toLowerCase())}
          onSaved={guardado}
        />
      )}
    </div>
  )
}

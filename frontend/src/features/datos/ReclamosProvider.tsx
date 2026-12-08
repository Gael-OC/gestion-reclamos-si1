import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '@/features/auth/context'
import { mensajeApi, useApiInterna } from '@/features/interno/useApiInterna'
import type { ReclamoListado } from '@/features/reclamos/listado/model'
import type {
  PaginaReclamosApi,
  ResumenPlazosApi,
  UsuarioApi,
} from '@/services/contratos'
import { DatosContext, type DatosReclamos, type Funcionario } from './context'
import { aListado } from './mapeo'

type Carga = {
  reclamos: ReclamoListado[]
  resumen: ResumenPlazosApi | null
  funcionarios: UsuarioApi[]
}

const ACTIVOS = [
  'ingresado',
  'pendiente_antecedentes',
  'asignado',
  'en_gestion',
  'esperando_empresa',
] as const

const ETIQUETAS = [
  'Ingresado',
  'Pendiente de antecedentes',
  'Asignado',
  'En gestión',
  'Esperando respuesta de empresa',
]

/**
 * Carga desde la API los reclamos que la sesión puede ver y los deja
 * disponibles para todas las vistas. Después de cada acción se vuelve a
 * consultar, de modo que la interfaz muestra lo que quedó en PostgreSQL.
 */
export function ReclamosProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const solicitar = useApiInterna()
  const [carga, setCarga] = useState<Carga | null>(null)
  const [error, setError] = useState<string>()
  const vigente = useRef(0)

  const consultar = useCallback(async () => {
    if (!usuario) return
    const turno = ++vigente.current
    try {
      const interno =
        usuario.rol === 'supervisor' || usuario.rol === 'administrador'
      // Listado, conteos y equipo en paralelo: cada consulta va hasta RDS.
      const [primera, resumen, funcionarios] = await Promise.all([
        solicitar<PaginaReclamosApi>('/reclamos?por_pagina=100&pagina=1'),
        usuario.rol === 'cliente'
          ? Promise.resolve(null)
          : solicitar<ResumenPlazosApi>('/plazos/resumen'),
        interno
          ? solicitar<UsuarioApi[]>('/usuarios?rol=funcionario&activo=true')
          : Promise.resolve([]),
      ])
      const resto = await Promise.all(
        Array.from({ length: primera.paginas - 1 }, (_, index) =>
          solicitar<PaginaReclamosApi>(
            `/reclamos?por_pagina=100&pagina=${index + 2}`,
          ),
        ),
      )
      if (turno !== vigente.current) return
      setCarga({
        reclamos: [primera, ...resto]
          .flatMap((pagina) => pagina.items)
          .filter((item) => item.origen !== 'historico')
          .map((item) => aListado(item, usuario)),
        resumen,
        funcionarios,
      })
      setError(undefined)
    } catch (fallo) {
      if (turno === vigente.current) setError(mensajeApi(fallo))
    }
  }, [solicitar, usuario])

  useEffect(() => {
    // La primera consulta se dispara al abrir la sesión; las demás, tras
    // cada acción con `recargar`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void consultar()
  }, [consultar])

  const reclamos = carga?.reclamos ?? []
  const activos = reclamos.filter((row) =>
    (ACTIVOS as readonly string[]).includes(row.estado),
  )
  const cantidades = ACTIVOS.map(
    (estado) => activos.filter((row) => row.estado === estado).length,
  )
  const sinResponsable = activos.filter((row) => row.responsableId === null)

  const equipo: Funcionario[] = (carga?.funcionarios ?? []).map((persona) => {
    const propios = activos.filter(
      (row) => row.responsableId === String(persona.id),
    )
    return {
      id: String(persona.id),
      nombre: persona.nombre,
      activos: propios.length,
      porVencer: propios.filter((row) => row.atencion === 'por_vencer').length,
      vencidos: propios.filter((row) => row.atencion === 'vencido').length,
    }
  })

  const valor: DatosReclamos = {
    listo: carga !== null || error !== undefined,
    error,
    recargar: consultar,
    reclamos,
    resumen: carga?.resumen ?? null,
    equipo,
    sinAsignar: {
      total: sinResponsable.length,
      ingresados: sinResponsable.filter((row) => row.estado === 'ingresado')
        .length,
      pendientes: sinResponsable.filter(
        (row) => row.estado === 'pendiente_antecedentes',
      ).length,
      vencidos: sinResponsable.filter((row) => row.atencion === 'vencido')
        .length,
      porVencer: sinResponsable.filter((row) => row.atencion === 'por_vencer')
        .length,
    },
    activos: {
      total: activos.length,
      sinAsignar: sinResponsable.length,
      etapas: [
        { label: 'Revisión inicial', value: cantidades[0] + cantidades[1] },
        { label: 'Gestión interna', value: cantidades[2] + cantidades[3] },
        { label: 'Esperando empresa', value: cantidades[4] },
      ],
      estados: ETIQUETAS.map((label, index) => ({
        label,
        value: cantidades[index],
      })),
    },
    porFolio: (folio) => reclamos.find((row) => row.id === folio),
  }

  return <DatosContext.Provider value={valor}>{children}</DatosContext.Provider>
}

import type { Estado } from '@/features/reclamos/estados'

export type RolInterno = 'administrador' | 'supervisor' | 'funcionario'

export type UsuarioResumenApi = {
  id: number
  nombre: string
  rol: RolInterno | 'cliente'
}

export type UsuarioApi = UsuarioResumenApi & {
  correo: string
  activo: boolean
}

export type AccesoApi = {
  access_token: string
  expira_en: string
  usuario: UsuarioApi
}

export type ReclamoApi = {
  id: number
  folio: string
  asunto: string | null
  origen: 'portal' | 'interno' | 'historico'
  antecedentes_recibidos: boolean
  estado: Estado
  consumidor_nombre: string
  empresa_nombre: string
  categoria: string
  canal: 'web' | 'presencial' | 'telefono' | 'correo'
  fecha_ingreso: string
  funcionario: UsuarioResumenApi | null
  plazo: {
    fecha_limite: string
    dias_restantes: number | null
    situacion:
      | 'en_plazo'
      | 'por_vencer'
      | 'vencido'
      | 'cerrado_en_plazo'
      | 'cerrado_fuera_de_plazo'
      | 'no_aplica'
  }
}

export type DetalleReclamoApi = ReclamoApi & {
  comuna: string | null
  descripcion: string
  resultado: string | null
  fecha_cierre: string | null
}

export type PaginaReclamosApi = {
  items: ReclamoApi[]
  total: number
  pagina: number
  paginas: number
}

export type EventoApi = {
  id: number
  tipo:
    | 'creacion'
    | 'actualizacion'
    | 'asignacion'
    | 'reasignacion'
    | 'cambio_estado'
    | 'gestion'
    | 'solicitud_empresa'
    | 'respuesta_empresa'
    | 'sin_respuesta_empresa'
    | 'otra_gestion_empresa'
    | 'otra_gestion_sin_respuesta_empresa'
    | 'antecedentes_recibidos'
    | 'revision'
  fecha: string
  usuario: UsuarioResumenApi | null
  detalle: string | null
  estado_nuevo: Estado | null
  funcionario_nuevo: UsuarioResumenApi | null
}

export type CargaApi = {
  funcionario: UsuarioResumenApi
  reclamos_activos: number
}

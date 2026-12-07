export function rutaListadoInterno({
  bandeja = false,
  funcionarioId,
  cola,
  busqueda,
  pagina = 1,
  porPagina,
  porGestionar = false,
}: {
  bandeja?: boolean
  funcionarioId?: string
  cola?: string | null
  busqueda?: string
  pagina?: number
  porPagina: string
  porGestionar?: boolean
}) {
  const query = new URLSearchParams({
    pagina: String(pagina),
    por_pagina: porPagina,
  })
  if (bandeja) {
    if (cola === 'antecedentes') {
      query.set('antecedentes_recibidos', 'true')
    } else if (cola === 'vencido' || cola === 'por_vencer') {
      query.set('situacion_plazo', cola)
    } else {
      query.set('estado', 'ingresado')
      query.set('sin_asignar', 'true')
      query.set('antecedentes_recibidos', 'false')
    }
    query.set('orden', 'fecha_limite_asc')
  } else if (funcionarioId) {
    const activos = ['asignado', 'en_gestion', 'esperando_empresa']
    if (!porGestionar) activos.push('pendiente_antecedentes')
    const estados = cola === 'cerrados' ? ['cerrado', 'anulado'] : activos
    for (const estado of estados) query.append('estado', estado)
    if (cola !== 'cerrados') query.set('orden', 'fecha_limite_asc')
    if (porGestionar) query.set('antecedentes_recibidos', 'false')
    query.set('funcionario_id', funcionarioId)
  }
  if (busqueda) query.set('q', busqueda)
  return `/reclamos?${query}`
}

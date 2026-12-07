import { fechaCivil } from '@/features/interno/historialApi'
import type { ReclamoApi } from '@/services/contratos'

type Plazo = ReclamoApi['plazo']
const fechaBreve = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function urgencia({ situacion, dias_restantes: dias }: Plazo) {
  const cantidad = Math.abs(dias ?? 0)
  const intervalo = `${cantidad} ${cantidad === 1 ? 'día' : 'días'}`
  switch (situacion) {
    case 'no_aplica':
      return 'No aplica'
    case 'cerrado_en_plazo':
      return 'Cerrado en plazo'
    case 'cerrado_fuera_de_plazo':
      return 'Cerrado fuera de plazo'
    case 'vencido':
      return dias === null ? 'Vencido' : `Vencido hace ${intervalo}`
    case 'por_vencer':
      return dias === 0
        ? 'Vence hoy'
        : dias === null
          ? 'Por vencer'
          : `Vence en ${intervalo}`
    case 'en_plazo':
      return dias === null ? 'En plazo' : `${intervalo} de margen`
  }
}

export function PlazoOperativo({
  plazo,
  breve = false,
}: {
  plazo: Plazo
  breve?: boolean
}) {
  return (
    <span className="plazo-operativo" data-situacion={plazo.situacion}>
      <time dateTime={plazo.fecha_limite}>
        {(breve ? fechaBreve : fechaCivil).format(new Date(plazo.fecha_limite))}
      </time>
      <span>{urgencia(plazo)}</span>
    </span>
  )
}

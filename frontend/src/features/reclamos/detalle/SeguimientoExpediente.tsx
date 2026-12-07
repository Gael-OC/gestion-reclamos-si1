import {
  Building2,
  CalendarClock,
  CircleCheck,
  FileText,
  Inbox,
  UserPlus,
} from 'lucide-react'
import { tituloEvento } from '@/features/interno/historialApi'
import type { EventoApi } from '@/services/contratos'

const fecha = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Santiago',
})
const hora = new Intl.DateTimeFormat('es-CL', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: 'America/Santiago',
})
const iconos = {
  creacion: Inbox,
  actualizacion: FileText,
  asignacion: UserPlus,
  reasignacion: UserPlus,
  cambio_estado: CalendarClock,
  gestion: FileText,
  solicitud_empresa: Building2,
  respuesta_empresa: Building2,
  sin_respuesta_empresa: Building2,
  otra_gestion_empresa: Building2,
  otra_gestion_sin_respuesta_empresa: Building2,
  antecedentes_recibidos: FileText,
  revision: CircleCheck,
}

export function SeguimientoExpediente({
  eventos,
  portal = false,
}: {
  eventos: EventoApi[]
  portal?: boolean
}) {
  const descendente = [...eventos].reverse()
  return (
    <section
      className="operativo-panel expediente-seguimiento"
      aria-labelledby="titulo-seguimiento"
    >
      <header className="seguimiento-cabecera">
        <div>
          <h2 id="titulo-seguimiento">Seguimiento</h2>
          <p>
            {portal
              ? 'Novedades compartidas contigo'
              : 'Eventos registrados, del más reciente al más antiguo'}
          </p>
        </div>
        <span className="seguimiento-total">
          {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'}
        </span>
      </header>
      {eventos.length > 0 ? (
        <ol className="seguimiento-lista">
          {descendente.map((evento, i) => {
            const momento = new Date(evento.fecha)
            const dia = fecha.format(momento)
            const anterior = descendente[i - 1]
            const nuevoDia =
              !anterior || fecha.format(new Date(anterior.fecha)) !== dia
            const Icono =
              evento.estado_nuevo === 'cerrado'
                ? CircleCheck
                : iconos[evento.tipo]
            return (
              <li key={evento.id} className="seguimiento-evento">
                {nuevoDia && <p className="seguimiento-dia">{dia}</p>}
                <div className="seguimiento-registro">
                  <time
                    dateTime={evento.fecha}
                    aria-label={dia + ', ' + hora.format(momento)}
                  >
                    {hora.format(momento)}
                  </time>
                  <span className="seguimiento-icono">
                    <Icono size={16} aria-hidden />
                  </span>
                  <div className="seguimiento-texto">
                    <h3>{tituloEvento(evento)}</h3>
                    {!portal && evento.usuario && (
                      <p className="seguimiento-autor">
                        {evento.usuario.nombre}
                      </p>
                    )}
                    {evento.detalle && (
                      <p className="seguimiento-detalle">{evento.detalle}</p>
                    )}
                    {evento.funcionario_nuevo && !portal && (
                      <p className="seguimiento-detalle">
                        Responsable asignado: {evento.funcionario_nuevo.nombre}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="operativo-vacio">Aún no hay eventos registrados.</p>
      )}
    </section>
  )
}

# Preparación de la defensa

**Sistema de Gestión y Seguimiento de Reclamos**  
Proyecto académico ficticio de Sistemas de Información, Grupo 03, Universidad Católica del Norte.

## Preparar datos replicables

Usa una base PostgreSQL local destinada a la demostración. Sigue los pasos de
Compose y entorno Python del [README](../README.md). En `backend/.env` configura
`DATABASE_URL` y `ALMACENAMIENTO=sql`. Para la carga SQL de esta guía deja
`CARGAR_DATOS_DEMO=false`. Ejecuta los comandos desde `backend/` con el entorno
Python activo y `psql` disponible. Ajusta usuario, base y puerto según tu entorno.

```powershell
python -m alembic upgrade head
python -m alembic check
$env:SI1_HASH_DEMO = python -c "from getpass import getpass; from app.core.seguridad import hashear_contrasena; print(hashear_contrasena(getpass('Contraseña local de las cuentas académicas: ')))"
psql -h 127.0.0.1 -U reclamos -d reclamos -f sql/02_datos_academicos.sql
Remove-Item Env:SI1_HASH_DEMO
psql -h 127.0.0.1 -U reclamos -d reclamos -f sql/03_verificar_datos.sql
psql -h 127.0.0.1 -U reclamos -d reclamos -f ../analytics/sql/01_fuente_powerbi.sql
```

El [DDL SQL](../backend/sql/01_ddl.sql) es la salida de `alembic upgrade head --sql`.
Es una vía alternativa para inicializar una base vacía. Elige DDL o Alembic para
esa inicialización. El DML inserta 120 reclamos sintéticos vinculados a cuentas
y catálogos. En una segunda ejecución conserva los folios existentes. Perfil
(4) y Estado (7) son excepciones por catálogo. El histórico de 2011 descrito en
los informes tiene una procedencia distinta de esta muestra.

Arranca FastAPI en el puerto 8000 y Vite con `VITE_API_URL=/api/v1` según el README.
Las cuentas `admin@reclamos.test`, `supervisor@reclamos.test` y
`funcionario1@reclamos.test` usan la contraseña local de la carga. Crea un
consumidor nuevo en la interfaz o usa `consumidor1@reclamos.test`.
Prepara tres sesiones de navegador para cambiar de rol con rapidez.

Crea la cuenta lectora, abre [Power BI](../analytics/README.md) y prueba el refresco
en el equipo de la defensa. Ten a mano [las consultas de contraste](../analytics/sql/02_verificar_kpi.sql).

## Recorrido de ocho minutos

| Tiempo | Acción visible | Qué comprobar |
| --- | --- | --- |
| 0:00–0:50 | Presenta el problema de seguimiento y los roles del BPMN. | Figura 6 del Entregable 2. La empresa participa por un canal externo. |
| 0:50–2:00 | Crea un reclamo ficticio desde el portal. Primero intenta enviarlo vacío. | Foco en el primer campo inválido. Al guardar aparecen folio y fecha límite. |
| 2:00–3:30 | Busca el folio como supervisor, pide un antecedente y apórtalo desde el portal. | Aparece en **Antecedentes recibidos**. Asigna al funcionario de la tercera sesión. |
| 3:30–5:00 | Registra análisis, solicitud y respuesta de empresa. Publica el resultado y cierra. | Cambia el próximo paso tras guardar. El consumidor ve el resultado al recargar. |
| 5:00–6:00 | Consulta el mismo folio en PostgreSQL. | Coinciden el estado, las fechas y el plazo registrado. |
| 6:00–8:00 | Actualiza Power BI y revisa el período del cierre. | Verifica el nuevo folio y el cambio en los cierres. Contrasta el corte con SQL y explica qué casos priorizarías. |

Reemplaza el folio de ejemplo por el que acaba de generar la aplicación.

```sql
SELECT folio, estado, fecha_ingreso, fecha_limite, fecha_cierre, cerro_en_plazo
FROM analitica.reclamos_operacionales
WHERE folio = 'R-2026-000001';
```

## Antes de presentar

- Confirma la fecha y la retroalimentación por el canal del curso. Los informes
  prevén el 9 de diciembre de 2026. El enunciado muestra 2025 en el Entregable III.
- Lleva el enunciado, informe, BPMN editable del equipo, scripts SQL,
  presentación y proyecto Power BI. Ensaya el refresco en el equipo de la sala.
- Completa dos ensayos con el ancho del proyector, un usuario que recorre la
  aplicación por primera vez y un folio distinto por ensayo. Registra versión,
  entorno, corte y resultado.

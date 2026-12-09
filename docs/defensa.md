# Preparación de la defensa

**Sistema de Gestión y Seguimiento de Reclamos**  
Proyecto académico ficticio de Sistemas de Información, Grupo 03, Universidad Católica del Norte.

## Usar la base compartida en AWS RDS

La defensa usa la instancia `si1-reclamos-demo` en `us-east-1`, base
`reclamos_si1_demo`. React y FastAPI se ejecutan localmente. FastAPI escribe en
RDS y Power BI importa las vistas del mismo servidor. La cuenta que administra
AWS puede consultar el endpoint con:

```sh
aws rds describe-db-instances --profile <perfil-aws> --region us-east-1 --db-instance-identifier si1-reclamos-demo --query 'DBInstances[0].Endpoint.Address' --output text
```

- El endpoint temporal acepta conexiones IPv4 en el puerto `5432`. Prueba ese
  puerto desde el equipo y la red de la sala. Ten preparada una red alternativa
  con salida a `5432` y una copia restaurable en PostgreSQL local.
- La base exige TLS. Para FastAPI y `psql`, usa el endpoint de RDS con
  `sslmode=verify-full` y el [certificado de la región](https://truststore.pki.rds.amazonaws.com/us-east-1/us-east-1-bundle.pem).
  El migrador es dueño de los objetos del proyecto. `si1_app` obtiene los
  permisos de operación mediante [04_permisos_app.sql](../backend/sql/04_permisos_app.sql).
  Cada integrante usa su propia cuenta lectora `si1_lector_<nombre>` en Power BI.
  Distribuye esas contraseñas por separado del servidor y del nombre de la base.
- En `backend/.env.rds`, configura `ALMACENAMIENTO=sql`,
  `CARGAR_DATOS_DEMO=false`, `JWT_SECRET` y `DATABASE_URL` con `si1_app`.
  Aplica `python -m alembic upgrade head` con la conexión del migrador al
  actualizar el esquema.
  Desde `backend/`, arranca `python -m uvicorn app.main:app --env-file .env.rds`.
  Desde `frontend/`, usa `VITE_PERFILES_DEMO=true` al ejecutar `npm run dev`
  para entrar con un clic por perfil (Vite ya redirige `/api/v1` a FastAPI). Vite lee
  `SI1_CLAVE_DEMO` desde `backend/.env.acceso-demo` en el servidor local.
- Abre el PBIP en Windows con la [conexión de analítica](../analytics/README.md).
  En **Desempeño mensual**, compara el número de folios de la tabla con **Cierres**
  con el selector vacío, con un mes y con dos meses. Incluye un mes sin datos.
  Comprueba que el folio tenga el formato `R-AAAA-NNNNNN` también en Power BI.
- Al acabar la semana, el encargado repite la [copia portátil](#respaldo-portátil)
  y retira el acceso. Después de validar la copia y confirmar el cierre, elimina
  la instancia y revisa los respaldos conservados y los cargos de la semana.

## Respaldo portátil

Exporta como migrador con `pg_dump -Fc --data-only --exclude-table-data=public.alembic_version`.
El esquema se reconstruye desde Alembic, con lo que se evitan opciones de
columnas que el volcado completo de RDS agrega al DDL. Para probar la copia:

1. Crea una base **local y vacía** para la restauración. Apunta `DATABASE_URL`
   a esa base e instala la revisión de Alembic que tenía el origen del respaldo.
   Para un respaldo actual, usa `python -m alembic upgrade head`. Para una copia
   anterior a la unificación de folios, usa `python -m alembic upgrade 90ad21b48a2e`
   si esa era la revisión de origen.
2. En **esa base local recién creada**, retira los catálogos sembrados por
   Alembic con `TRUNCATE perfil, estado RESTART IDENTITY CASCADE`.
3. Ejecuta `pg_restore --data-only --no-owner --no-privileges --exit-on-error`
   con la base local de destino y el archivo de datos. Ejecuta `alembic upgrade head`
   después de restaurar. Luego aplica
   `analytics/sql/01_fuente_powerbi.sql` y compara conteos y folios con RDS.

## Preparar datos replicables en local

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
psql -h 127.0.0.1 -U reclamos -d reclamos -v archivo="C:\ruta\Reclamos_2011_Data Set.csv" -f sql/07_cargar_historico_2011.sql
psql -h 127.0.0.1 -U reclamos -d reclamos -f sql/03_verificar_datos.sql
psql -h 127.0.0.1 -U reclamos -d reclamos -f ../analytics/sql/01_fuente_powerbi.sql
```

El [DDL SQL](../backend/sql/01_ddl.sql) es la salida de `alembic upgrade head --sql`.
Es una vía alternativa para inicializar una base vacía. Elige DDL o Alembic para
esa inicialización. El DML inserta 120 reclamos sintéticos (`08_ampliar_muestra.sql` suma 80 más) vinculados a cuentas
y catálogos con folios `R-AAAA-NNNNNN`, igual que los reclamos de la app. En
una segunda ejecución conserva los folios existentes. Perfil
(3) y Estado (7) son excepciones por catálogo.

[07_cargar_historico_2011.sql](../backend/sql/07_cargar_historico_2011.sql) carga
los 13.622 reclamos 2011 de la Región de Coquimbo del conjunto de datos público
con origen `historico`. El CSV no trae fechas ni empresa: esas filas no tienen
folio, la API no las muestra y no entran en los seis KPI. Aportan contexto por
comuna, mercado, motivo legal y resultado en la vista
`analitica.reclamos_historicos`. Usan `id_reclamo` desde 1.000.001 para no
alterar la secuencia de folios del portal. El script se detiene si ya hay
históricos cargados.

Arranca FastAPI en el puerto 8000 y Vite según el README.
Las cuentas `supervisor@demo.local`, `funcionario@demo.local` y
`cliente@demo.local` comparten una contraseña de demostración. Consúltala
en la configuración local o pídela al encargado. Para cambiarla de forma
intencional, vuelve a cargar con el nuevo `SI1_HASH_DEMO` y la variable
`SI1_ROTAR_CLAVE_DEMO=true`. Los accesos de PostgreSQL son independientes.
En la presentación, aclara que las marcas se usan como referencia y que sus casos
y resultados corresponden a una simulación académica.
Prepara tres sesiones de navegador para cambiar de rol con rapidez.

Crea la cuenta lectora, abre [Power BI](../analytics/README.md) y prueba el refresco
en el equipo de la defensa. Ten a mano [las consultas de contraste](../analytics/sql/02_verificar_kpi.sql).

## Recorrido de ocho minutos

| Tiempo | Acción visible | Qué comprobar |
| --- | --- | --- |
| 0:00–0:50 | Presenta el problema de seguimiento y los roles del BPMN. | Figura 6 del Entregable 2. La empresa participa por un canal externo. |
| 0:50–2:00 | Crea un reclamo ficticio desde el portal. Primero intenta enviarlo vacío. | Foco en el primer campo inválido. Al guardar aparecen folio y fecha límite. |
| 2:00–3:30 | Abre el folio en la **Bandeja** del supervisor, pide un antecedente y apórtalo desde el portal. | Vuelve a la Bandeja en **Antecedentes recibidos**. Asigna al funcionario de la tercera sesión. |
| 3:30–5:00 | Registra análisis, solicitud y respuesta de empresa. Publica el resultado y cierra. | Cambia el próximo paso tras guardar. El consumidor ve el resultado al abrir su reclamo. |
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
- Abre la aplicación unos minutos antes: la primera carga consulta RDS y en
  desarrollo tarda unos segundos; después la navegación es inmediata.
- Revisa que en RDS no queden reclamos de ensayo (asuntos como «Ensayo de
  interoperabilidad SI1» o «reclamo probar»): los cierres en 0 días alteran el
  KPI 1 y el KPI 3 del mes en Power BI.
- Antes de pulir la presentación visual, prueba la navegación por teclado y la
  recuperación de errores en el equipo de la sala. Recuperación de acceso,
  notificaciones y carga de adjuntos quedan como alcance posterior.

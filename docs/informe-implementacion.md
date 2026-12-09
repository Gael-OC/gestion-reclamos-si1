# Sistema de Gestión y Seguimiento de Reclamos

Informe de implementación y resultados del Grupo 03, Sistemas de Información,
Universidad Católica del Norte. Caso académico ficticio inspirado en Coquimbo,
sin relación institucional con SERNAC.

## Introducción y alcance

La dispersión de antecedentes, fechas y responsables dificulta conocer qué
reclamos necesitan atención y qué ocurrió durante su gestión. El prototipo
centraliza esos datos en un expediente con folio. El consumidor ingresa y
consulta sus casos. El supervisor revisa y asigna. El funcionario registra la
gestión y comunica el resultado. El supervisor también gestiona las
cuentas internas.
La empresa participa por canales externos.

## Organización y entorno del caso

El caso modela una unidad regional ficticia que recibe y tramita reclamos de
consumo. Su propósito es dar seguimiento a los casos y comunicar su resultado
al consumidor. Supervisión distribuye el trabajo y revisa las alertas. El
funcionario gestiona los casos asignados. Supervisión mantiene también los
accesos internos.

Los reclamos pueden referirse a empresas de rubros como comercio, servicios
básicos, telecomunicaciones y servicios financieros. El escenario permite
observar plazos y carga operativa con ejemplos comparables por rubro. El
contexto organizacional y de mercado se desarrolla en el Entregable 1. Las
figuras 5 a 8 del Entregable 2 reúnen los perfiles, el BPMN, el modelo lógico y
la arquitectura del sistema.

## Planificación y entregables

El anteproyecto definió el problema, el BPMN y los indicadores. El Entregable 2
precisó los roles, el modelo de datos y las pantallas. La implementación integró
el flujo con PostgreSQL, agregó la carga reproducible y preparó el informe de
Power BI. La carta Gantt comparada se conserva en el Entregable 2. Para la
defensa se presentan el BPMN editable, los scripts SQL, el proyecto de Power BI
y el guion del recorrido con un folio nuevo.

## Implementación

El proceso del BPMN de la figura 6 del Entregable 2 comienza con ingreso,
confirmación de plazo y revisión. Si falta información, la solicitud y el aporte
se guardan en el expediente. El aporte vuelve a revisión. Supervisión puede
asignar o anular con motivo. El funcionario registra el análisis, el contacto
externo y la respuesta o su ausencia. El cierre guarda el resultado público y su
fecha en la misma transacción. El consumidor puede leer ese resultado después de
una recarga.

React consume FastAPI por REST. El servidor valida campos, roles y propiedad
y escribe PostgreSQL a través de repositorios. Power BI importa vistas de
lectura. El modelo incluye perfil, usuario, estado, reclamo, gestión,
antecedente, empresa, comuna y clasificación. La carga en RDS contiene 13.822
reclamos (200 del portal simulado y 13.622 históricos de 2011), 506 gestiones,
17 usuarios, 12 antecedentes, 24 empresas y 15 comunas. Los catálogos de perfil
y estado contienen 3 y 7 valores: son cerrados por el proceso, por lo que no
corresponde ampliarlos.
[Arquitectura](architecture.md) · [Contrato](api/README.md) · [Ejecución](defensa.md)

## Prueba del proceso

El 7 de diciembre de 2026 se hicieron dos recorridos en Chrome a 1280 × 720
con la aplicación conectada a PostgreSQL en AWS RDS. El folio `R-2026-000241`
recibió un antecedente, se asignó y se cerró después de registrar la ausencia de
respuesta de la empresa. El folio `R-2026-000242` se cerró con respuesta. Ambos
quedaron cerrados en plazo y en cero días corridos en la vista de lectura.
Los resultados siguieron visibles tras recargar y reiniciar FastAPI. El portal
ocultó la nota privada y rechazó el acceso de otra cuenta de consumidor.

Alembic preparó el esquema de RDS y la segunda ejecución del DML no duplicó
filas. El DDL también inicializó una segunda base vacía en la prueba local. Los
cinco usuarios lectores consultaron las vistas mediante TLS. Sus permisos no
incluyen la tabla de usuarios ni operaciones de escritura sobre reclamos.
El respaldo de datos se restauró en PostgreSQL local sobre el esquema de
Alembic. La vista analítica recuperó 112 folios, incluidos los dos cierres de
prueba.

Una migración llevó los 120 folios de la muestra al formato `R-AAAA-NNNNNN`,
usado también por la app. La base en RDS conservó sus 122 reclamos, el historial y el
aporte de antecedentes. La vista analítica mantuvo 112 casos y los resultados
de sus indicadores. El buscador interno acepta las referencias anteriores.

Las verificaciones cubren campos obligatorios, correo, RUT, fecha no anterior al
corte, acceso por perfil, pertenencia del caso y transición de estado. Los
repositorios SQL conservaron reclamos e historial tras reinicio y revirtieron
una asignación si falló el registro de su evento.

## Indicadores y resultados del escenario académico

El informe operativo mide pendientes, vencidos, próximos a vencer y casos
activos por funcionario. El corte usa la fecha civil de `America/Santiago`.
Se consideran próximos a vencer los casos con 0 a 3 días de margen. El informe
mensual muestra el tiempo medio en días corridos y la proporción de cierres en
plazo. Ambas medidas usan el mes de cierre y se presentan junto al número de
folios que las sustentan.

Con la muestra ampliada en RDS al corte del **8 de diciembre de 2026**, 105 reclamos
estaban activos. Había 40 vencidos y 23 por vencer entre ese día y tres días
después. Cuatro funcionarios tenían 24, 18, 15 y 12 casos, y 36 casos seguían
sin responsable. Los 80 cierres se reparten entre julio y diciembre, con un
cumplimiento de plazo mensual entre 50 % y 83 %. Los nombres son ficticios. Para gestionar ese corte, la primera revisión
debe cruzar atrasos con falta de responsable y abrir los folios que pertenezcan
a ambos grupos.

El ensayo inicial comprobó el incremento del total mensual. En esa prueba se
usaron las duraciones de la primera versión de la muestra.

| Diciembre de 2026, ensayo inicial | Cierres | En plazo | Tiempo medio |
| --- | ---: | ---: | ---: |
| Antes de los ensayos | 2 | 1 de 2 (50,0 %) | 22,5 días |
| Tras cerrar `R-2026-000241` | 3 | 2 de 3 (66,7 %) | 15,0 días |
| Tras cerrar `R-2026-000242` | 4 | 3 de 4 (75,0 %) | 11,25 días |

La versión de la muestra que alimenta el tablero actualizado conserva esos dos
folios. Introduce distintas duraciones en los 20 cierres ficticios sembrados.
En el portal y el expediente se representan 36 situaciones de consumo con
relatos inventados, nombres de consumidores inventados y 12 marcas reales.
Estas situaciones sirven de ejemplo académico y sus resultados son simulados.

| Mes de 2026 | Cierres | En plazo | Tiempo medio |
| --- | ---: | ---: | ---: |
| Agosto | 2 | 50,0 % | 25,5 días |
| Septiembre | 6 | 66,7 % | 20,5 días |
| Octubre | 4 | 25,0 % | 27,25 días |
| Noviembre | 6 | 83,3 % | 15,83 días |
| Diciembre | 4 | 75,0 % | 9,0 días |

En el escenario ficticio, octubre concentra la mayor duración media y el menor
cumplimiento del período. Conviene revisar los folios fuera de plazo de ese mes
para identificar demoras comunes. La comparación debe mostrar el denominador,
porque un solo cierre cambia mucho un mes con pocos casos. Los meses sin
cierres se indican como **Sin datos**.
Los seis indicadores usan la carga sintética y los folios que se generan en los
ensayos. Los 13.622 reclamos 2011 de la Región de Coquimbo se cargan como
históricos: sin fechas ni empresa, no entran en los KPI y sirven de contexto por
comuna, mercado, motivo y resultado.
[Definiciones y contraste](../analytics/README.md)

## Entrega y verificación en sala

El proyecto editable de Power BI contiene consultas PostgreSQL, seis KPI y dos
páginas de análisis. El acceso de solo lectura y las cifras se comprobaron en
PostgreSQL. Se probó el refresco de la conexión en el equipo de Gael. Falta
confirmar el tablero actualizado en otro equipo y en la red de la sala. El
guion indica cómo reconciliar en vivo un folio recién cerrado, manteniendo el
mismo corte y población de referencia.

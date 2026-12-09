# Trazabilidad de los KPI

Este documento responde a una pregunta del enunciado (secciones 2, 3 y 4.4): cómo
los tres programas del prototipo interactúan y cómo cada actividad del proceso
produce los datos con que Power BI calcula los indicadores. Los valores son
ficticios y el prototipo es académico; no representa a SERNAC.

## Qué hace cada sistema

| Sistema | Responsabilidad | Qué muestra | Qué no hace |
| --- | --- | --- | --- |
| **Web (React + FastAPI)** | Transaccional. Registra cada actividad del proceso, valida y aplica permisos por perfil. | Conteos para actuar hoy: bandeja, por vencer, vencidos, sin responsable y casos por funcionario. | Porcentajes, promedios, metas, semáforos ni tendencias. |
| **Base de datos (PostgreSQL en AWS RDS)** | Persistencia, integridad (claves, `CHECK`, `UNIQUE`) e historial de cambios en `gestion`. | Tablas del esquema `public` y tres vistas de solo lectura en `analitica`. | Reglas de negocio de pantalla ni cálculo de indicadores. |
| **Power BI (analítico)** | Calcula los seis KPI con fórmula, meta, semáforo, tendencia mensual, conclusiones y propuestas. | Páginas «Situación y metas», «Desempeño mensual», «Contexto 2011», «Conclusiones y mejoras» y «Reglas de cálculo». | Escribir en la base: usa una cuenta lectora y modo Importar. |

Flujo: el usuario opera en la web → FastAPI valida y escribe en PostgreSQL →
Power BI importa `analitica.reclamos_operacionales` al actualizar → el informe
recalcula los KPI. Si el reclamo no se registra en la web, no aparece en Power BI.

## De la actividad del proceso al KPI

Las actividades corresponden a la tabla 1 del Entregable 2 (BPMN, figura 6).

| N.º | Actividad (rol) | Pantalla web | Dato que queda en la base | Columna en la vista | KPI |
| --- | --- | --- | --- | --- | --- |
| 1 | Confirmar caso y fecha límite (supervisor) | Bandeja y detalle del reclamo | `reclamo.fecha_ingreso`, `reclamo.fecha_limite` = ingreso + 20 días, estado ingresado | `fecha_ingreso`, `fecha_limite`, `dias_al_limite` | 1, 2, 3, 4, 6 |
| 2–4 | Revisar, pedir y recibir antecedentes (supervisor) | Detalle del reclamo | `antecedente` y estado «pendiente de antecedentes» | `activo` | 2 |
| 5 | Anular con motivo (supervisor) | Detalle del reclamo | estado «anulado» y evento en `gestion` | excluido de la vista | ninguno (sale de todo) |
| 6 | Asignar responsable (supervisor) | Bandeja y pantalla Equipo (reasignar) | `reclamo.id_responsable`, estado «asignado» | `id_responsable`, `responsable` | 2, 5 |
| 7–9 | Analizar, gestionar con la empresa y registrar respuesta (funcionario) | Mis casos y detalle del caso | estados «en gestión» y «esperando respuesta de empresa»; eventos en `gestion` | `activo` | 2, 4 |
| 10–11 | Informar resultado y cerrar (funcionario) | Detalle del caso, diálogo de cierre | `reclamo.fecha_cierre`, estado «cerrado» | `fecha_cierre`, `dias_resolucion`, `cerro_en_plazo` | 1, 3 |

## Ficha de cada KPI

Las metas son una propuesta del grupo. Los umbrales están como medidas en la
carpeta «Metas» del modelo de Power BI y se muestran en la página «Reglas de
cálculo».

| KPI | Fórmula | Meta | En alerta | Frecuencia |
| --- | --- | --- | --- | --- |
| 1. Tiempo promedio de resolución | Suma de (cierre − ingreso) de los casos cerrados del mes ÷ cierres del mes | ≤ 15 días | 15 a 20 días | Mensual |
| 2. Reclamos pendientes | Casos en estado activo al corte | ≤ 15 × funcionarios con casos | hasta 25 % sobre la meta | Diaria |
| 3. Cumplimiento de plazos | Cierres con fecha de cierre ≤ fecha límite ÷ cierres del mes | ≥ 90 % | 75 % a 90 % | Mensual |
| 4. Por vencer | Activos a 0 a 3 días del límite ÷ pendientes | ≤ 10 % | 10 % a 20 % | Diaria |
| 5. Carga por funcionario | Casos activos del responsable más cargado | ≤ 15 casos | 16 a 20 casos | Diaria |
| 6. Vencidos | Activos con fecha límite anterior al corte | 0 | hasta 5 % de los pendientes | Diaria |

## Origen de los datos

- `origen = 'portal'`: reclamos creados por consumidores (o su muestra simulada)
  que recorren el proceso. Son la base de los seis KPI.
- `origen = 'historico'`: 13.622 reclamos públicos de 2011 de la Región de
  Coquimbo, solo contexto de demanda (página «Contexto 2011»). No tienen fechas
  de proceso y no entran en ningún KPI.
- `origen = 'interno'`: valor reservado para el endpoint `POST /reclamos` de apoyo.
  La web no lo usa y la vista analítica lo excluye.
- La muestra simulada se genera con `backend/sql/06`, `07` y `08`, de forma
  idempotente y relativa a la fecha de ejecución; por eso los vencidos aumentan
  si el script se ejecuta en otra fecha.

## Excepción de filas mínimas (enunciado 4.2)

`reclamo` supera las 100 filas exigidas. `perfil` (3 filas) y `estado` (7 filas)
son catálogos cerrados por el proceso del BPMN: tres roles y siete estados. Por
contexto no tiene sentido inventar más filas, y el enunciado admite esa excepción.

# Analítica de gestión de reclamos

Abre [Reclamos.pbip](powerbi/Reclamos.pbip) en Power BI Desktop. El proyecto incluye
un modelo en modo Importar y dos páginas, **Situación operativa** y **Desempeño
mensual**. La consulta obtiene datos de PostgreSQL mediante el conector nativo.
Los valores que se muestran corresponden al escenario académico ficticio UCN.

Para trabajar en Windows desde GitHub, clona o descarga el repositorio y abre
`analytics/powerbi/Reclamos.pbip`. Mantén juntas las carpetas `Reclamos.Report`
y `Reclamos.SemanticModel`, que el proyecto necesita para abrir. Pide al
encargado la ficha de conexión de Argos con tu cuenta de lectura.

## Conexión local

1. Prepara una base PostgreSQL de demostración siguiendo el [guion de defensa](../docs/defensa.md).
2. Ejecuta [01_fuente_powerbi.sql](sql/01_fuente_powerbi.sql) como propietario de
   la base. Crea las vistas y el rol de solo lectura `si1_powerbi`.
3. Crea una identidad local de lectura en `psql` y establece su contraseña con
   `\password`. Si la cuenta ya existe, administra su pertenencia al rol con `GRANT`.

   ```sql
   CREATE ROLE reclamos_lector LOGIN IN ROLE si1_powerbi;
   \password reclamos_lector
   ```

4. Abre el PBIP. En **Transformar datos → Administrar parámetros**, ajusta
   **Servidor** y **BaseDatos**. Los valores de ejemplo son `127.0.0.1:5432`
   y `reclamos`. Usa la autenticación de base de datos con la cuenta lectora.
5. Selecciona **Actualizar**. Contrasta los visuales con
   [02_verificar_kpi.sql](sql/02_verificar_kpi.sql). Las credenciales y cachés
   de Power BI quedan en el equipo que ejecuta Desktop.

Para la defensa en Argos, usa el mismo conector, modo **Importar**, con
`Servidor` igual al endpoint de RDS seguido de `:5432` y `BaseDatos` igual a
`reclamos_si1_demo`. Usa tu cuenta `si1_lector_<nombre>` con autenticación de
base de datos. El endpoint temporal admite conexiones IPv4 por el puerto `5432`.
Si Windows
informa un problema de confianza TLS, instala la CA de RDS que corresponda
al certificado del servidor y reintenta la conexión cifrada.
[Preparación en Argos](../docs/defensa.md#usar-la-base-compartida-en-argos)

La página operativa muestra el corte de la última actualización. La página
mensual toma el mes actual al corte cuando el selector está vacío. Al escoger
varios meses, calcula los cocientes sobre todos los cierres seleccionados. La
tabla muestra los folios cerrados del mismo período que las tarjetas. Para
buscar un folio, selecciona su mes y usa el panel de filtros.
El informe muestra los folios actuales en formato `R-AAAA-NNNNNN` después de
actualizar la importación de PostgreSQL.

- **Situación operativa.** Las tarjetas distinguen el total pendiente, los
  próximos a vencer y los vencidos. Los gráficos muestran las etapas con sus
  nombres visibles y la carga por funcionario. Los pendientes sin asignar se
  muestran aparte para reconciliar el total.
- **Desempeño mensual.** Las tarjetas incluyen el total de cierres que sustenta
  el promedio de días y el porcentaje en plazo. Las tendencias permiten comparar
  meses y la tabla muestra los días corridos y el resultado del plazo por folio.

## Histórico 2011 (contexto)

`analitica.reclamos_historicos` expone los 13.622 reclamos 2011 de la Región de
Coquimbo del conjunto de datos público, cargados con
[07_cargar_historico_2011.sql](../backend/sql/07_cargar_historico_2011.sql).
Columnas: comuna, mercado, categoría, producto, motivo legal, detalle del
motivo, resultado, `mercado_portal` (mercado equivalente del formulario o
**Otros**), `acogido` y `sin_respuesta`. El CSV no trae fechas ni empresa, por
lo que estas filas no entran en los seis KPI: sirven para comparar la demanda
por mercado y comuna y el resultado obtenido en 2011 con lo que registra el
portal.

## Reglas y comprobaciones

El informe incluye exclusivamente reclamos académicos ingresados por el portal
y excluye los anulados. La vista de lectura expone folio, estado, el nombre
visible del responsable y fechas, suficientes para los indicadores. Las cuentas
de la muestra usan nombres ficticios. La cuenta lectora accede a las vistas y
los datos de autenticación y el contenido del expediente quedan en las tablas
operacionales.

| KPI | Población y fórmula |
|---|---|
| 1. Tiempo promedio de resolución | Media de días corridos entre ingreso y cierre de casos cerrados en el período de cierre. |
| 2. Reclamos pendientes | Casos en ingresado, pendiente de antecedentes, asignado, en gestión o esperando empresa al corte. |
| 3. Cumplimiento de plazos | Cierres con fecha civil de cierre igual o anterior a su fecha límite, divididos por cierres del período. |
| 4. Próximos a vencer | Activos cuya fecha límite está entre hoy y tres días después, ambos inclusive. |
| 5. Carga por funcionario | Activos por responsable. La tarjeta Sin asignar cuenta los activos sin funcionario. |
| 6. Activos vencidos | Activos cuya fecha límite es anterior al corte. |

Las fechas civiles y el corte usan `America/Santiago`. El límite que guarda la API
parte de 20 días corridos y permanece asociado al reclamo. El umbral académico del
KPI 4 usa siempre 0–3 días. El corte operativo es una lectura del estado actual
al refrescar. Los KPI 4 y 6 son subconjuntos del KPI 2. Para meses sin cierres,
el promedio y el cumplimiento muestran **Sin datos**.

En el ensayo, registra y cierra un folio nuevo. Comprueba el registro mediante
la vista SQL, actualiza Power BI y compara el denominador de cierres del mes.
El cierre en plazo y de duración cero del mismo día es un resultado válido.
El conector nativo admite Importar y DirectQuery. Este proyecto usa Importar
para poder controlar el momento del refresco durante la defensa.
[Documentación del conector](https://learn.microsoft.com/power-query/connectors/postgresql)

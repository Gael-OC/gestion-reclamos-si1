# Analítica de gestión de reclamos

Abre [Reclamos.pbip](powerbi/Reclamos.pbip) en Power BI Desktop. El proyecto incluye
un modelo en modo Importar y dos páginas, **Situación operativa** y **Desempeño
mensual**. La consulta obtiene datos de PostgreSQL mediante el conector nativo.
Los valores que se muestran corresponden al escenario académico ficticio UCN.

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

La página operativa muestra el corte de la última actualización. La página
mensual toma el mes actual al corte cuando el selector está vacío. Al escoger
varios meses, calcula los cocientes sobre todos los cierres seleccionados. La
tabla de expedientes permite buscar un folio con el panel de filtros.

## Reglas y comprobaciones

El informe incluye exclusivamente reclamos académicos ingresados por el portal
y excluye los anulados. La vista de lectura expone folio, estado, un identificador
de responsable y fechas, suficientes para los indicadores. Mantiene los datos de
cuentas y el contenido del expediente fuera de la vista analítica.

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

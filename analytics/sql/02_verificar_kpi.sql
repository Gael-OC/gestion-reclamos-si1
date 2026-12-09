\set ON_ERROR_STOP on
SELECT MAX(fecha_corte) AS corte,
       COUNT(*) FILTER (WHERE activo) AS kpi_2_pendientes,
       COUNT(*) FILTER (WHERE activo AND dias_al_limite BETWEEN 0 AND 3) AS kpi_4_por_vencer,
       COUNT(*) FILTER (WHERE activo AND dias_al_limite < 0) AS kpi_6_vencidos,
       COUNT(*) FILTER (WHERE activo AND id_responsable IS NULL) AS sin_asignar
FROM analitica.reclamos_operacionales;

SELECT responsable, COUNT(*) AS kpi_5_carga
FROM analitica.reclamos_operacionales
WHERE activo AND id_responsable IS NOT NULL
GROUP BY responsable
ORDER BY kpi_5_carga DESC, responsable;

SELECT m.mes, COUNT(r.folio) AS cierres,
       ROUND(AVG(r.dias_resolucion), 2) AS kpi_1_dias_promedio,
       ROUND(100.0 * COUNT(*) FILTER (WHERE r.cerro_en_plazo) / NULLIF(COUNT(r.folio), 0), 2)
           AS kpi_3_cumplimiento_pct
FROM analitica.periodos m
LEFT JOIN analitica.reclamos_operacionales r ON r.mes_cierre = m.mes AND r.estado = 'cerrado'
GROUP BY m.mes
ORDER BY m.mes;

-- Situación y metas: pendientes y vencidos al último día de cada mes (o al corte).
WITH corte AS (SELECT MAX(fecha_corte) AS dia, MIN(fecha_ingreso) AS inicio
               FROM analitica.reclamos_operacionales),
     fotos AS (SELECT p.mes, LEAST((p.mes + INTERVAL '1 month - 1 day')::date, c.dia) AS fin
               FROM analitica.periodos p CROSS JOIN corte c
               WHERE p.mes <= c.dia
                 AND (p.mes + INTERVAL '1 month - 1 day')::date >= c.inicio)
SELECT f.mes, f.fin,
       COUNT(r.folio) FILTER (WHERE r.fecha_ingreso <= f.fin
                                AND (r.fecha_cierre IS NULL OR r.fecha_cierre > f.fin)) AS pendientes,
       COUNT(r.folio) FILTER (WHERE r.fecha_ingreso <= f.fin
                                AND (r.fecha_cierre IS NULL OR r.fecha_cierre > f.fin)
                                AND r.fecha_limite < f.fin) AS vencidos,
       COUNT(r.folio) FILTER (WHERE r.fecha_ingreso BETWEEN f.mes AND f.fin) AS ingresos
FROM fotos f
CROSS JOIN analitica.reclamos_operacionales r
GROUP BY f.mes, f.fin
ORDER BY f.mes;

-- Metas: referencia de pendientes (15 por funcionario con casos) y carga máxima.
SELECT 15 * COUNT(DISTINCT id_responsable) AS meta_pendientes,
       (SELECT MAX(n) FROM (SELECT COUNT(*) AS n FROM analitica.reclamos_operacionales
                            WHERE activo AND id_responsable IS NOT NULL
                            GROUP BY id_responsable) c) AS carga_maxima
FROM analitica.reclamos_operacionales;

-- Contexto 2011.
SELECT COUNT(*) AS reclamos_2011,
       ROUND(100.0 * COUNT(*) FILTER (WHERE acogido) / COUNT(*), 1) AS acogidos_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE sin_respuesta) / COUNT(*), 1) AS sin_respuesta_pct
FROM analitica.reclamos_historicos;

SELECT mercado_portal, COUNT(*) AS reclamos,
       ROUND(100.0 * COUNT(*) FILTER (WHERE acogido) / COUNT(*), 1) AS acogidos_pct
FROM analitica.reclamos_historicos
GROUP BY mercado_portal
ORDER BY reclamos DESC;

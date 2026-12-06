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

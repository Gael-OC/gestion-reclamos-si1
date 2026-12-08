\set ON_ERROR_STOP on
BEGIN;

CREATE SCHEMA IF NOT EXISTS analitica;

CREATE OR REPLACE VIEW analitica.reclamos_operacionales AS
WITH fecha_actual AS (
    SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS corte
), fuente AS (
    SELECT r.folio, e.nombre AS estado, r.id_responsable, u.nombre AS nombre_responsable,
           (r.fecha_ingreso AT TIME ZONE 'America/Santiago')::date AS fecha_ingreso,
           r.fecha_limite,
           (r.fecha_cierre AT TIME ZONE 'America/Santiago')::date AS fecha_cierre,
           a.corte AS fecha_corte
    FROM public.reclamo r
    JOIN public.estado e ON e.id_estado = r.id_estado
    LEFT JOIN public.usuario u ON u.id_usuario = r.id_responsable
    CROSS JOIN fecha_actual a
    WHERE r.origen = 'portal' AND e.nombre <> 'anulado' AND r.folio IS NOT NULL
)
SELECT folio, estado, id_responsable,
       COALESCE(NULLIF(nombre_responsable, ''), 'Funcionario ' || id_responsable, 'Sin asignar')
           AS responsable,
       fecha_ingreso, fecha_limite, fecha_cierre, fecha_corte,
       DATE_TRUNC('month', fecha_cierre::timestamp)::date AS mes_cierre,
       estado IN ('ingresado', 'pendiente_antecedentes', 'asignado', 'en_gestion', 'esperando_empresa')
           AS activo,
       fecha_limite - fecha_corte AS dias_al_limite,
       fecha_cierre - fecha_ingreso AS dias_resolucion,
       fecha_cierre <= fecha_limite AS cerro_en_plazo
FROM fuente;

CREATE OR REPLACE VIEW analitica.periodos AS
WITH limite AS (
    SELECT DATE_TRUNC('month', CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS mes_actual
)
SELECT GENERATE_SERIES(
    LEAST(mes_actual - INTERVAL '11 months', (SELECT MIN(mes_cierre) FROM analitica.reclamos_operacionales)),
    mes_actual::timestamp,
    INTERVAL '1 month'
)::date AS mes
FROM limite;

-- Reclamos 2011 de la Región de Coquimbo (contexto, sin fechas: no entran en los KPI).
-- mercado_portal agrupa los mercados del conjunto de datos en los del formulario.
CREATE OR REPLACE VIEW analitica.reclamos_historicos AS
SELECT r.id_reclamo, co.nombre AS comuna, k.mercado, k.categoria, k.producto,
       k.motivo AS motivo_legal, r.asunto AS detalle_motivo, r.resultado,
       CASE upper(k.mercado)
           WHEN 'FINANCIEROS' THEN 'Mercado financiero'
           WHEN 'PREVISION' THEN 'Mercado financiero'
           WHEN 'SERVICIOS BASICOS' THEN 'Servicios básicos'
           WHEN 'TELECOMUNICACIONES' THEN 'Telecomunicaciones'
           WHEN 'LOCALES COMERCIALES' THEN 'Retail'
           WHEN 'RETAIL FERRETERO' THEN 'Retail'
           WHEN 'COMERCIO DISTANCIA/ ELECTRONICO' THEN 'Retail'
           WHEN 'TRANSPORTE' THEN 'Transporte'
           WHEN 'EDUCACION' THEN 'Educación'
           WHEN 'SEGUROS' THEN 'Seguros'
           WHEN 'SALUD' THEN 'Salud'
           WHEN 'INMOBILIARIAS' THEN 'Vivienda'
           WHEN 'TURISMO, ALIMENTACION E INFORMACION' THEN 'Turismo'
           ELSE 'Otros'
       END AS mercado_portal,
       r.resultado = 'Proveedor acoge' AS acogido,
       r.resultado = 'Proveedor no responde' AS sin_respuesta
FROM public.reclamo r
JOIN public.clasificacion k ON k.id_clasificacion = r.id_clasificacion
LEFT JOIN public.comuna co ON co.id_comuna = r.id_comuna
WHERE r.origen = 'historico';

DO $lector$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'si1_powerbi') THEN
        CREATE ROLE si1_powerbi NOLOGIN;
    END IF;
END
$lector$;

GRANT USAGE ON SCHEMA analitica TO si1_powerbi;
GRANT SELECT ON analitica.reclamos_operacionales, analitica.periodos, analitica.reclamos_historicos
    TO si1_powerbi;

COMMIT;

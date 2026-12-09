-- Amplía la muestra académica de reclamos del portal (SI1-0121 a SI1-0200).
-- Requiere haber cargado 02_datos_academicos.sql. Es repetible: si un folio ya
-- existe, no se vuelve a crear. Todos los datos son ficticios.
--
-- Qué agrega (80 reclamos con origen 'portal'):
--   60 cerrados, con cierres repartidos en unos cinco meses, para que los KPI
--      mensuales (tiempo de resolución y cumplimiento de plazos) tengan
--      volumen. Los cierres recientes cumplen más el plazo que los antiguos.
--    5 anulados, que quedan fuera de todas las medidas.
--   15 activos recientes, dentro del plazo de 20 días corridos o por vencer.
-- Las fechas son relativas al día en que se ejecuta, igual que 02_*.
\set ON_ERROR_STOP on

BEGIN;
SELECT pg_advisory_xact_lock(1152028);

CREATE TEMP TABLE plan_ampliacion ON COMMIT DROP AS
WITH base AS (
    SELECT m, 'SI1-' || LPAD((120 + m)::text, 4, '0') AS referencia,
           (CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS corte,
           CASE WHEN m <= 60 THEN 'cerrado'
                WHEN m <= 65 THEN 'anulado'
                ELSE CASE (m - 65) % 5
                         WHEN 0 THEN 'ingresado'
                         WHEN 1 THEN 'asignado'
                         WHEN 2 THEN 'en_gestion'
                         WHEN 3 THEN 'esperando_empresa'
                         ELSE 'pendiente_antecedentes'
                     END
           END AS estado
    FROM generate_series(1, 80) AS serie(m)
), cierres AS (
    -- Cierres entre hace 1 y 149 días; la duración del trámite sube un poco
    -- en los meses más antiguos para que el cumplimiento mejore con el tiempo.
    SELECT *,
           CASE WHEN estado = 'cerrado' THEN 1 + ((m - 1) * 148) / 59 END AS dias_cierre
    FROM base
), duraciones AS (
    SELECT *,
           CASE WHEN estado = 'cerrado' THEN
               CASE (m * 7) % 10
                   WHEN 0 THEN 9 WHEN 1 THEN 12 WHEN 2 THEN 14 WHEN 3 THEN 16
                   WHEN 4 THEN 18 WHEN 5 THEN 20 WHEN 6 THEN 22 WHEN 7 THEN 27
                   WHEN 8 THEN 13 ELSE 17
               END + CASE WHEN dias_cierre > 105 THEN 4 WHEN dias_cierre > 60 THEN 2 ELSE 0 END
           END AS duracion
    FROM cierres
), dias AS (
    SELECT *,
           CASE estado
               WHEN 'cerrado' THEN dias_cierre + duracion
               WHEN 'anulado' THEN 15 + (m - 61) * 20
               ELSE CASE WHEN m - 65 >= 13 THEN m - 65 + 4 ELSE m - 65 END
           END AS dias_ingreso
    FROM duraciones
)
SELECT m, referencia, corte, estado, dias_cierre, dias_ingreso,
       CASE
           WHEN estado = 'cerrado' THEN 1 + (m * 3) % 4
           WHEN estado IN ('asignado', 'en_gestion', 'esperando_empresa')
               THEN CASE WHEN (m - 65) % 2 = 0 THEN 3 ELSE 4 END
       END AS funcionario,
       -- La cuenta de demostración del consumidor recibe varios casos activos.
       CASE WHEN m > 65 AND (m - 65) % 3 = 0 THEN 1 ELSE 1 + ((m - 1) % 12) END AS consumidor,
       1 + ((m * 7 - 1) % 120) AS origen_texto
FROM dias;

INSERT INTO reclamo (
    folio_anterior, origen, id_consumidor, registrado_por_id, id_responsable, id_estado,
    id_empresa, id_comuna, id_clasificacion, asunto, descripcion, consumidor_nombre,
    consumidor_correo, empresa_nombre, categoria, canal, fecha_ingreso, fecha_limite,
    fecha_cierre, actualizado_en, resultado
)
SELECT p.referencia, 'portal', c.id_usuario, c.id_usuario, f.id_usuario,
       (SELECT MIN(id_estado) FROM estado WHERE nombre = p.estado),
       t.id_empresa, cm.id_comuna, t.id_clasificacion, t.asunto, t.descripcion,
       c.nombre, c.correo, t.empresa_nombre, t.categoria, 'web',
       ((p.corte - p.dias_ingreso) + TIME '09:00') AT TIME ZONE 'America/Santiago',
       p.corte - p.dias_ingreso + 20,
       CASE p.estado
           WHEN 'cerrado' THEN ((p.corte - p.dias_cierre) + TIME '14:00') AT TIME ZONE 'America/Santiago'
           WHEN 'anulado' THEN ((p.corte - p.dias_ingreso + 1) + TIME '14:00') AT TIME ZONE 'America/Santiago'
       END,
       CASE p.estado
           WHEN 'cerrado' THEN ((p.corte - p.dias_cierre) + TIME '14:00') AT TIME ZONE 'America/Santiago'
           WHEN 'anulado' THEN ((p.corte - p.dias_ingreso + 1) + TIME '14:00') AT TIME ZONE 'America/Santiago'
           ELSE ((p.corte - p.dias_ingreso) + TIME '09:00') AT TIME ZONE 'America/Santiago'
                + INTERVAL '1 hour'
       END,
       CASE p.estado
           WHEN 'cerrado' THEN 'Se informó por correo el resultado de la revisión y se confirmó el cierre de la solicitud.'
           WHEN 'anulado' THEN 'La solicitud continúa en el expediente que ya estaba abierto para la misma operación.'
       END
FROM plan_ampliacion p
JOIN usuario c ON c.correo = CASE WHEN p.consumidor = 1 THEN 'cliente@demo.local'
    ELSE 'consumidor' || p.consumidor || '@reclamos.test' END
LEFT JOIN usuario f ON f.correo = CASE p.funcionario WHEN 1 THEN 'funcionario@demo.local'
    ELSE 'funcionario' || p.funcionario || '@reclamos.test' END
JOIN reclamo t ON t.folio_anterior = 'SI1-' || LPAD(p.origen_texto::text, 4, '0')
CROSS JOIN LATERAL (
    SELECT MIN(id_comuna) AS id_comuna FROM comuna WHERE region = 'Coquimbo'
    GROUP BY nombre ORDER BY nombre OFFSET ((p.m - 1) % 15) LIMIT 1
) cm
WHERE NOT EXISTS (SELECT FROM reclamo WHERE folio_anterior = p.referencia);

-- Historial: creación, asignación y avance según el estado final del caso.
INSERT INTO gestion (id_reclamo, id_usuario, id_estado_anterior, id_estado_nuevo, fecha,
                     accion, detalle, comunicable)
SELECT r.id_reclamo, e.id_usuario, e.estado_anterior, e.estado_nuevo, e.fecha,
       e.accion, e.detalle, e.comunicable
FROM plan_ampliacion p
JOIN reclamo r ON r.folio_anterior = p.referencia
LEFT JOIN usuario u ON u.id_usuario = r.id_responsable
JOIN usuario sup ON sup.correo = 'supervisor@demo.local'
CROSS JOIN LATERAL (
    VALUES
    (r.id_consumidor, NULL::int, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'ingresado'),
        r.fecha_ingreso, 'creacion', 'Reclamo ingresado por el portal.', true,
        true),
    (sup.id_usuario, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'ingresado'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'asignado'),
        r.fecha_ingreso + INTERVAL '4 hours', 'asignacion',
        'Se asignó el caso a ' || COALESCE(u.nombre, '') || '.', false,
        p.estado IN ('asignado', 'en_gestion', 'esperando_empresa', 'cerrado')),
    (r.id_responsable, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'asignado'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'en_gestion'),
        r.fecha_ingreso + INTERVAL '1 day 1 hour', 'cambio_estado',
        'El expediente avanzó en la revisión.', false,
        p.estado IN ('en_gestion', 'esperando_empresa', 'cerrado')),
    (r.id_responsable, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'en_gestion'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'esperando_empresa'),
        r.fecha_ingreso + INTERVAL '2 days 1 hour', 'solicitud_empresa',
        'Se solicitó respuesta a la empresa.', false,
        p.estado = 'esperando_empresa'),
    (sup.id_usuario, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'ingresado'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'pendiente_antecedentes'),
        r.fecha_ingreso + INTERVAL '1 day', 'cambio_estado',
        'Se solicitaron antecedentes al consumidor.', true,
        p.estado = 'pendiente_antecedentes'),
    (r.id_responsable, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'en_gestion'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'cerrado'),
        r.fecha_cierre, 'cambio_estado', r.resultado, true,
        p.estado = 'cerrado'),
    (sup.id_usuario, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'ingresado'),
        (SELECT MIN(id_estado) FROM estado WHERE nombre = 'anulado'),
        r.fecha_cierre, 'cambio_estado', r.resultado, true,
        p.estado = 'anulado')
) AS e(id_usuario, estado_anterior, estado_nuevo, fecha, accion, detalle, comunicable, aplica)
WHERE e.aplica
  AND NOT EXISTS (SELECT FROM gestion g WHERE g.id_reclamo = r.id_reclamo);

-- Folio emitido a partir del identificador, como en la carga original.
UPDATE reclamo
SET folio = 'R-' || TO_CHAR(fecha_ingreso AT TIME ZONE 'America/Santiago', 'YYYY')
    || '-' || LPAD(id_reclamo::text, GREATEST(6, LENGTH(id_reclamo::text)), '0')
WHERE folio IS NULL AND folio_anterior BETWEEN 'SI1-0121' AND 'SI1-0200';

COMMIT;

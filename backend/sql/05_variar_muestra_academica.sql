-- Se incluye en 02_datos_academicos.sql dentro de la transacción de carga.

WITH equipo(n, nombre) AS (
    VALUES (1, 'Camila Rojas'), (2, 'Diego Muñoz'),
           (3, 'Valentina Soto'), (4, 'Javier Morales')
)
UPDATE usuario u
SET nombre = equipo.nombre
FROM equipo, perfil p
WHERE u.correo = CASE equipo.n WHEN 1 THEN 'funcionario@demo.local'
    ELSE 'funcionario' || equipo.n || '@reclamos.test' END
  AND u.nombre = 'Funcionario académico ' || equipo.n
  AND p.id_perfil = u.id_perfil AND p.nombre = 'funcionario';

-- Se conserva la fecha de cierre de cada folio original. La duración es una
-- característica de la muestra ficticia y el plazo sigue siendo de 20 días.
WITH duraciones(serie, primero, segundo) AS (
    VALUES (0, 24, 12), (1, 18, 11), (2, 16, 27), (3, 14, 9),
           (4, 38, 25), (5, 27, 19), (6, 26, 13), (7, 19, 17),
           (8, 30, 18), (9, 17, 34)
), folios AS (
    SELECT 'SI1-' || LPAD((serie * 12 + 1)::text, 4, '0') AS referencia, primero AS dias
    FROM duraciones
    UNION ALL
    SELECT 'SI1-' || LPAD((serie * 12 + 12)::text, 4, '0'), segundo
    FROM duraciones
), nuevos_ingresos AS (
    SELECT r.id_reclamo, r.fecha_ingreso AS ingreso_anterior, r.actualizado_en,
           (r.fecha_cierre AT TIME ZONE 'America/Santiago')::date - f.dias AS dia
    FROM reclamo r
    JOIN folios f ON f.referencia = r.folio_anterior
    JOIN estado e USING (id_estado)
    WHERE r.origen = 'portal' AND e.nombre = 'cerrado'
      AND r.resultado = 'Resultado ficticio de la carga académica.'
      AND r.actualizado_en = r.fecha_ingreso + INTERVAL '1 hour'
      AND (SELECT COUNT(*) FROM gestion g WHERE g.id_reclamo = r.id_reclamo) = 2
), actualizados AS (
    UPDATE reclamo r
    SET fecha_ingreso = (i.dia + TIME '09:00') AT TIME ZONE 'America/Santiago',
        fecha_limite = i.dia + 20,
        actualizado_en = r.fecha_cierre
    FROM nuevos_ingresos i
    WHERE r.id_reclamo = i.id_reclamo AND r.actualizado_en = i.actualizado_en
    RETURNING r.id_reclamo, i.ingreso_anterior, r.fecha_ingreso
), historial AS (
    UPDATE gestion g SET fecha = a.fecha_ingreso
    FROM actualizados a
    WHERE g.id_reclamo = a.id_reclamo AND g.accion = 'creacion'
      AND g.detalle = 'Reclamo de la carga académica.' AND g.fecha = a.ingreso_anterior
)
UPDATE antecedente d SET fecha = a.fecha_ingreso AT TIME ZONE 'UTC'
FROM actualizados a
WHERE d.id_reclamo = a.id_reclamo AND d.fecha = a.ingreso_anterior AT TIME ZONE 'UTC'
  AND d.contenido = 'Descripción ficticia del comprobante original.';

-- Los folios mantienen un destino fijo en cada ejecución, aunque algunos ya
-- se hayan gestionado manualmente. Se ponderan 24, 18, 11 y 7 casos iniciales.
WITH asignables AS (
    SELECT 'SI1-' || LPAD(n::text, 4, '0') AS referencia,
           ROW_NUMBER() OVER (ORDER BY (n * 37) % 120) AS posicion
    FROM generate_series(1, 120) serie(n)
    WHERE n % 12 IN (5, 6, 7, 8, 9, 11)
), destinos AS (
    SELECT referencia, CASE WHEN posicion <= 24 THEN 1 WHEN posicion <= 42 THEN 2
                      WHEN posicion <= 53 THEN 3 ELSE 4 END AS funcionario
    FROM asignables
)
UPDATE reclamo r SET id_responsable = u.id_usuario
FROM destinos d, usuario u, estado e
WHERE r.folio_anterior = d.referencia AND r.origen = 'portal'
  AND r.descripcion = 'Descripción ficticia para pruebas del proceso.'
  AND r.actualizado_en = r.fecha_ingreso + INTERVAL '1 hour'
  AND r.id_estado = e.id_estado AND e.nombre IN ('asignado', 'en_gestion', 'esperando_empresa')
  AND u.correo = CASE d.funcionario WHEN 1 THEN 'funcionario@demo.local'
      ELSE 'funcionario' || d.funcionario || '@reclamos.test' END
  AND u.activo AND r.id_responsable IS DISTINCT FROM u.id_usuario
  AND (SELECT COUNT(*) FROM gestion g WHERE g.id_reclamo = r.id_reclamo) = 2;

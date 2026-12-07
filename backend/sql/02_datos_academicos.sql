\set ON_ERROR_STOP on
\getenv hash_demo SI1_HASH_DEMO
\if :{?hash_demo}
\else
    DO $faltan_datos$
    BEGIN
        RAISE EXCEPTION 'Define SI1_HASH_DEMO con un hash scrypt de una contraseña local de demostración.';
    END
    $faltan_datos$;
\endif

BEGIN;
SELECT pg_advisory_xact_lock(1152028);

WITH comunas(nombre) AS (
    VALUES ('Andacollo'), ('Canela'), ('Combarbalá'), ('Coquimbo'), ('Illapel'),
           ('La Higuera'), ('La Serena'), ('Los Vilos'), ('Monte Patria'), ('Ovalle'),
           ('Paiguano'), ('Punitaqui'), ('Río Hurtado'), ('Salamanca'), ('Vicuña')
)
INSERT INTO comuna (nombre, region)
SELECT nombre, 'Coquimbo' FROM comunas c
WHERE NOT EXISTS (SELECT FROM comuna WHERE nombre = c.nombre AND region = 'Coquimbo');

INSERT INTO empresa (nombre)
SELECT 'Empresa académica ' || n
FROM generate_series(1, 12) AS serie(n)
WHERE NOT EXISTS (SELECT FROM empresa WHERE nombre = 'Empresa académica ' || n);

WITH mercados(mercado) AS (
    VALUES ('Educación'), ('Mercado financiero'), ('Seguros'), ('Retail'),
           ('Salud'), ('Servicios básicos'), ('Telecomunicaciones'), ('Transporte'),
           ('Turismo'), ('Vivienda')
)
INSERT INTO clasificacion (mercado, categoria, producto, motivo)
SELECT mercado, 'General', 'Sin especificar', 'Sin clasificar' FROM mercados m
WHERE NOT EXISTS (
    SELECT FROM clasificacion WHERE mercado = m.mercado AND categoria = 'General'
      AND producto = 'Sin especificar' AND motivo = 'Sin clasificar'
);

WITH accesos(correo_anterior, correo, rol) AS (
    VALUES ('admin@reclamos.test', 'admin@demo.local', 'administrador'),
           ('supervisor@reclamos.test', 'supervisor@demo.local', 'supervisor'),
           ('funcionario1@reclamos.test', 'funcionario@demo.local', 'funcionario'),
           ('consumidor1@reclamos.test', 'cliente@demo.local', 'cliente')
), cuentas_actualizadas AS (
    UPDATE usuario u SET correo = a.correo
    FROM accesos a JOIN perfil p ON p.nombre = a.rol
    WHERE u.correo = a.correo_anterior AND u.id_perfil = p.id_perfil
    RETURNING u.id_usuario, a.correo_anterior, a.correo
)
UPDATE reclamo r SET consumidor_correo = c.correo
FROM cuentas_actualizadas c
WHERE r.folio_anterior IS NOT NULL AND r.id_consumidor = c.id_usuario
  AND r.consumidor_correo = c.correo_anterior;

WITH cuentas(nombre, correo, rol) AS (
    VALUES ('Administración académica', 'admin@demo.local', 'administrador'),
           ('Supervisión académica', 'supervisor@demo.local', 'supervisor')
    UNION ALL
    SELECT 'Funcionario académico ' || n,
           CASE n WHEN 1 THEN 'funcionario@demo.local' ELSE 'funcionario' || n || '@reclamos.test' END,
           'funcionario'
    FROM generate_series(1, 4) AS serie(n)
    UNION ALL
    SELECT 'Consumidor académico ' || n,
           CASE n WHEN 1 THEN 'cliente@demo.local' ELSE 'consumidor' || n || '@reclamos.test' END,
           'cliente'
    FROM generate_series(1, 12) AS serie(n)
)
INSERT INTO usuario (id_perfil, nombre, correo, contrasena_hash, activo)
SELECT (SELECT MIN(id_perfil) FROM perfil WHERE perfil.nombre = cuentas.rol),
       nombre, correo, :'hash_demo', true
FROM cuentas
ON CONFLICT (correo) DO NOTHING;

\set rotar_clave_demo false
\getenv rotar_clave_demo SI1_ROTAR_CLAVE_DEMO
\if :rotar_clave_demo
    WITH accesos(correo, rol) AS (
        VALUES ('admin@demo.local', 'administrador'), ('supervisor@demo.local', 'supervisor'),
               ('funcionario@demo.local', 'funcionario'), ('cliente@demo.local', 'cliente')
    )
    UPDATE usuario u SET contrasena_hash = :'hash_demo'
    FROM accesos a JOIN perfil p ON p.nombre = a.rol
    WHERE u.correo = a.correo AND u.id_perfil = p.id_perfil
      AND u.contrasena_hash IS DISTINCT FROM :'hash_demo';
\endif

WITH serie AS (
    SELECT n, n % 12 AS grupo, (CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS corte
    FROM generate_series(1, 120) AS secuencia(n)
), escenarios AS (
    SELECT n, corte, grupo,
           'SI1-' || LPAD(n::text, 4, '0') AS referencia_muestra,
           CASE grupo
               WHEN 0 THEN 'cerrado' WHEN 1 THEN 'cerrado' WHEN 2 THEN 'anulado'
               WHEN 3 THEN 'ingresado' WHEN 4 THEN 'pendiente_antecedentes'
               WHEN 5 THEN 'asignado' WHEN 6 THEN 'en_gestion' WHEN 7 THEN 'esperando_empresa'
               WHEN 8 THEN 'en_gestion' WHEN 9 THEN 'asignado' WHEN 10 THEN 'ingresado'
               ELSE 'en_gestion'
           END AS estado,
           CASE grupo
               WHEN 0 THEN 20 + (n - 12)
               WHEN 1 THEN 25 + (n - 1)
               WHEN 2 THEN 10
               WHEN 8 THEN 20
               WHEN 9 THEN 17
               WHEN 10 THEN 16
               WHEN 11 THEN 21
               ELSE 1 + ((n * 7) % 28)
           END AS dias_ingreso
    FROM serie
), nuevos AS (
    INSERT INTO reclamo (
        folio_anterior, origen, id_consumidor, registrado_por_id, id_responsable, id_estado,
        id_empresa, id_comuna, id_clasificacion, asunto, descripcion, consumidor_nombre,
        consumidor_correo, empresa_nombre, categoria, canal, fecha_ingreso, fecha_limite,
        fecha_cierre, actualizado_en, resultado
    )
    SELECT s.referencia_muestra, 'portal', c.id_usuario, c.id_usuario,
           CASE WHEN grupo IN (2, 3, 4, 10) THEN NULL ELSE f.id_usuario END,
           (SELECT MIN(id_estado) FROM estado WHERE nombre = s.estado),
           e.id_empresa, cm.id_comuna, cl.id_clasificacion,
           'Reclamo académico ' || n, 'Descripción ficticia para pruebas del proceso.',
           c.nombre, c.correo, e.nombre, cl.mercado, 'web',
           ((corte - dias_ingreso) + TIME '09:00') AT TIME ZONE 'America/Santiago',
           corte - dias_ingreso + 20,
           CASE WHEN grupo < 3 THEN
               ((corte - dias_ingreso + CASE grupo WHEN 0 THEN 20 WHEN 1 THEN 25 ELSE 1 END)
                   + TIME '14:00') AT TIME ZONE 'America/Santiago'
           END,
           ((corte - dias_ingreso) + TIME '10:00') AT TIME ZONE 'America/Santiago',
           CASE WHEN grupo < 2 THEN 'Resultado ficticio de la carga académica.'
                WHEN grupo = 2 THEN 'Caso duplicado en la muestra académica.'
           END
    FROM escenarios s
    JOIN usuario c ON c.correo = CASE WHEN (n - 1) % 12 = 0 THEN 'cliente@demo.local'
        ELSE 'consumidor' || (1 + ((n - 1) % 12)) || '@reclamos.test' END
    JOIN usuario f ON f.correo = CASE WHEN (n / 12 + n) % 4 = 0 THEN 'funcionario@demo.local'
        ELSE 'funcionario' || (1 + ((n / 12 + n) % 4)) || '@reclamos.test' END
    CROSS JOIN LATERAL (
        SELECT id_empresa, nombre FROM empresa
        WHERE nombre = 'Empresa académica ' || (1 + ((n - 1) % 12))
        ORDER BY id_empresa LIMIT 1
    ) e
    CROSS JOIN LATERAL (
        SELECT MIN(id_comuna) AS id_comuna FROM comuna WHERE region = 'Coquimbo'
        GROUP BY nombre ORDER BY nombre OFFSET ((n - 1) % 15) LIMIT 1
    ) cm
    CROSS JOIN LATERAL (
        SELECT mercado, MIN(id_clasificacion) AS id_clasificacion FROM clasificacion
        WHERE categoria = 'General' AND producto = 'Sin especificar' AND motivo = 'Sin clasificar'
        GROUP BY mercado ORDER BY mercado OFFSET ((n - 1) % 10) LIMIT 1
    ) cl
    WHERE NOT EXISTS (SELECT FROM reclamo WHERE folio_anterior = s.referencia_muestra)
    ON CONFLICT (folio_anterior) DO NOTHING
    RETURNING id_reclamo, id_consumidor, fecha_ingreso, fecha_cierre, id_estado, resultado
)
INSERT INTO gestion (id_reclamo, id_usuario, fecha, accion, detalle, comunicable, id_estado_nuevo)
SELECT id_reclamo, id_consumidor, fecha_ingreso, 'creacion', 'Reclamo de la carga académica.',
       true, (SELECT MIN(id_estado) FROM estado WHERE nombre = 'ingresado')
FROM nuevos
UNION ALL
SELECT n.id_reclamo, u.id_usuario, COALESCE(n.fecha_cierre, n.fecha_ingreso + INTERVAL '1 hour'),
       'cambio_estado', CASE e.nombre
           WHEN 'pendiente_antecedentes' THEN 'Adjunta una descripción del comprobante.'
           ELSE COALESCE(n.resultado, 'Estado inicial de la carga académica.')
       END, e.nombre IN ('pendiente_antecedentes', 'cerrado', 'anulado'), n.id_estado
FROM nuevos n
JOIN estado e ON e.id_estado = n.id_estado
JOIN usuario u ON u.correo = 'supervisor@demo.local'
WHERE e.nombre <> 'ingresado';

INSERT INTO antecedente (id_reclamo, id_autor, fecha, contenido)
SELECT r.id_reclamo, r.id_consumidor, r.fecha_ingreso AT TIME ZONE 'UTC',
       'Descripción ficticia del comprobante original.'
FROM reclamo r
WHERE r.folio_anterior BETWEEN 'SI1-0001' AND 'SI1-0012'
  AND NOT EXISTS (SELECT FROM antecedente WHERE id_reclamo = r.id_reclamo);

\ir 05_variar_muestra_academica.sql
\ir 06_contextualizar_muestra.sql

-- El ingreso puede haber cambiado al diversificar las duraciones de la muestra.
-- Un folio ya emitido se conserva al repetir la carga.
UPDATE reclamo
SET folio = 'R-' || TO_CHAR(fecha_ingreso AT TIME ZONE 'America/Santiago', 'YYYY')
    || '-' || LPAD(id_reclamo::text, GREATEST(6, LENGTH(id_reclamo::text)), '0')
WHERE folio IS NULL AND folio_anterior BETWEEN 'SI1-0001' AND 'SI1-0120';

COMMIT;

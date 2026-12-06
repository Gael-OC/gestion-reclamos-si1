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

WITH cuentas(nombre, correo, rol) AS (
    VALUES ('Administración académica', 'admin@reclamos.test', 'administrador'),
           ('Supervisión académica', 'supervisor@reclamos.test', 'supervisor')
    UNION ALL
    SELECT 'Funcionario académico ' || n, 'funcionario' || n || '@reclamos.test', 'funcionario'
    FROM generate_series(1, 4) AS serie(n)
    UNION ALL
    SELECT 'Consumidor académico ' || n, 'consumidor' || n || '@reclamos.test', 'cliente'
    FROM generate_series(1, 12) AS serie(n)
)
INSERT INTO usuario (id_perfil, nombre, correo, contrasena_hash, activo)
SELECT (SELECT MIN(id_perfil) FROM perfil WHERE perfil.nombre = cuentas.rol),
       nombre, correo, :'hash_demo', true
FROM cuentas
ON CONFLICT (correo) DO NOTHING;

WITH serie AS (
    SELECT n, n % 12 AS grupo, (CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS corte
    FROM generate_series(1, 120) AS secuencia(n)
), escenarios AS (
    SELECT n, corte, grupo,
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
        folio, origen, id_consumidor, registrado_por_id, id_responsable, id_estado,
        id_empresa, id_comuna, id_clasificacion, asunto, descripcion, consumidor_nombre,
        consumidor_correo, empresa_nombre, categoria, canal, fecha_ingreso, fecha_limite,
        fecha_cierre, actualizado_en, resultado
    )
    SELECT 'SI1-' || LPAD(n::text, 4, '0'), 'portal', c.id_usuario, c.id_usuario,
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
    JOIN usuario c ON c.correo = 'consumidor' || (1 + ((n - 1) % 12)) || '@reclamos.test'
    JOIN usuario f ON f.correo = 'funcionario' || (1 + ((n / 12 + n) % 4)) || '@reclamos.test'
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
    ON CONFLICT (folio) DO NOTHING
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
JOIN usuario u ON u.correo = 'supervisor@reclamos.test'
WHERE e.nombre <> 'ingresado';

INSERT INTO antecedente (id_reclamo, id_autor, fecha, contenido)
SELECT r.id_reclamo, r.id_consumidor, r.fecha_ingreso AT TIME ZONE 'UTC',
       'Descripción ficticia del comprobante original.'
FROM reclamo r
WHERE r.folio BETWEEN 'SI1-0001' AND 'SI1-0012'
  AND NOT EXISTS (SELECT FROM antecedente WHERE id_reclamo = r.id_reclamo);

COMMIT;

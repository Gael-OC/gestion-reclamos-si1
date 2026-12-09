BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> cd41e207cc7d

CREATE TABLE clasificacion (
    id_clasificacion SERIAL NOT NULL, 
    mercado VARCHAR(80) NOT NULL, 
    categoria VARCHAR(80) NOT NULL, 
    producto VARCHAR(100) NOT NULL, 
    motivo VARCHAR(120) NOT NULL, 
    PRIMARY KEY (id_clasificacion)
);

CREATE TABLE comuna (
    id_comuna SERIAL NOT NULL, 
    nombre VARCHAR(60) NOT NULL, 
    region VARCHAR(60) NOT NULL, 
    PRIMARY KEY (id_comuna)
);

CREATE TABLE empresa (
    id_empresa SERIAL NOT NULL, 
    nombre VARCHAR(120) NOT NULL, 
    PRIMARY KEY (id_empresa)
);

CREATE TABLE estado (
    id_estado SERIAL NOT NULL, 
    nombre VARCHAR(40) NOT NULL, 
    PRIMARY KEY (id_estado)
);

CREATE TABLE perfil (
    id_perfil SERIAL NOT NULL, 
    nombre VARCHAR(40) NOT NULL, 
    PRIMARY KEY (id_perfil)
);

CREATE TABLE usuario (
    id_usuario SERIAL NOT NULL, 
    id_perfil INTEGER NOT NULL, 
    nombre VARCHAR(120) NOT NULL, 
    correo VARCHAR(160) NOT NULL, 
    contrasena_hash VARCHAR(255) NOT NULL, 
    PRIMARY KEY (id_usuario), 
    FOREIGN KEY(id_perfil) REFERENCES perfil (id_perfil), 
    UNIQUE (correo)
);

CREATE TYPE origen_reclamo AS ENUM ('portal', 'historico');

CREATE TABLE reclamo (
    id_reclamo SERIAL NOT NULL, 
    id_consumidor INTEGER, 
    id_responsable INTEGER, 
    id_estado INTEGER, 
    id_empresa INTEGER, 
    id_clasificacion INTEGER, 
    id_comuna INTEGER, 
    asunto VARCHAR(150), 
    descripcion TEXT, 
    fecha_ingreso DATE, 
    fecha_limite DATE, 
    fecha_cierre DATE, 
    resultado VARCHAR(60), 
    origen origen_reclamo NOT NULL, 
    PRIMARY KEY (id_reclamo), 
    FOREIGN KEY(id_clasificacion) REFERENCES clasificacion (id_clasificacion), 
    FOREIGN KEY(id_comuna) REFERENCES comuna (id_comuna), 
    FOREIGN KEY(id_consumidor) REFERENCES usuario (id_usuario), 
    FOREIGN KEY(id_empresa) REFERENCES empresa (id_empresa), 
    FOREIGN KEY(id_estado) REFERENCES estado (id_estado), 
    FOREIGN KEY(id_responsable) REFERENCES usuario (id_usuario)
);

CREATE TABLE antecedente (
    id_antecedente SERIAL NOT NULL, 
    id_reclamo INTEGER NOT NULL, 
    id_autor INTEGER NOT NULL, 
    fecha TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    contenido TEXT NOT NULL, 
    PRIMARY KEY (id_antecedente), 
    FOREIGN KEY(id_autor) REFERENCES usuario (id_usuario), 
    FOREIGN KEY(id_reclamo) REFERENCES reclamo (id_reclamo)
);

CREATE TABLE gestion (
    id_gestion SERIAL NOT NULL, 
    id_reclamo INTEGER NOT NULL, 
    id_usuario INTEGER NOT NULL, 
    id_estado_anterior INTEGER, 
    id_estado_nuevo INTEGER, 
    fecha TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    accion VARCHAR(60) NOT NULL, 
    detalle TEXT NOT NULL, 
    comunicable BOOLEAN NOT NULL, 
    PRIMARY KEY (id_gestion), 
    FOREIGN KEY(id_estado_anterior) REFERENCES estado (id_estado), 
    FOREIGN KEY(id_estado_nuevo) REFERENCES estado (id_estado), 
    FOREIGN KEY(id_reclamo) REFERENCES reclamo (id_reclamo), 
    FOREIGN KEY(id_usuario) REFERENCES usuario (id_usuario)
);

INSERT INTO alembic_version (version_num) VALUES ('cd41e207cc7d') RETURNING alembic_version.version_num;

-- Running upgrade cd41e207cc7d -> 21f41b2bb6ef

ALTER TABLE usuario ADD COLUMN activo BOOLEAN DEFAULT true NOT NULL;

ALTER TABLE usuario ALTER COLUMN correo TYPE VARCHAR(254);

ALTER TABLE reclamo ADD COLUMN folio VARCHAR(40);

ALTER TABLE reclamo ADD COLUMN registrado_por_id INTEGER;

ALTER TABLE reclamo ADD COLUMN consumidor_nombre VARCHAR(160);

ALTER TABLE reclamo ADD COLUMN consumidor_rut VARCHAR(16);

ALTER TABLE reclamo ADD COLUMN consumidor_correo VARCHAR(254);

ALTER TABLE reclamo ADD COLUMN consumidor_telefono VARCHAR(21);

ALTER TABLE reclamo ADD COLUMN empresa_nombre VARCHAR(160);

ALTER TABLE reclamo ADD COLUMN empresa_rut VARCHAR(16);

ALTER TABLE reclamo ADD COLUMN categoria VARCHAR(160);

ALTER TABLE reclamo ADD COLUMN canal VARCHAR(20);

ALTER TABLE reclamo ADD COLUMN actualizado_en TIMESTAMP WITH TIME ZONE;

ALTER TABLE reclamo ADD CONSTRAINT uq_reclamo_folio UNIQUE (folio);

ALTER TABLE reclamo ADD CONSTRAINT fk_reclamo_registrado_por FOREIGN KEY(registrado_por_id) REFERENCES usuario (id_usuario);

CREATE INDEX ix_reclamo_registrado_por_id ON reclamo (registrado_por_id);

CREATE INDEX ix_reclamo_id_responsable ON reclamo (id_responsable);

CREATE INDEX ix_reclamo_fecha_limite ON reclamo (fecha_limite);

ALTER TABLE reclamo ALTER COLUMN fecha_ingreso TYPE TIMESTAMP WITH TIME ZONE USING (fecha_ingreso::timestamp AT TIME ZONE 'America/Santiago');

ALTER TABLE reclamo ALTER COLUMN fecha_cierre TYPE TIMESTAMP WITH TIME ZONE USING (fecha_cierre::timestamp AT TIME ZONE 'America/Santiago');

ALTER TABLE reclamo ALTER COLUMN resultado TYPE TEXT;

ALTER TABLE gestion ADD COLUMN id_funcionario_anterior INTEGER;

ALTER TABLE gestion ADD CONSTRAINT fk_gestion_id_funcionario_anterior FOREIGN KEY(id_funcionario_anterior) REFERENCES usuario (id_usuario);

ALTER TABLE gestion ADD COLUMN id_funcionario_nuevo INTEGER;

ALTER TABLE gestion ADD CONSTRAINT fk_gestion_id_funcionario_nuevo FOREIGN KEY(id_funcionario_nuevo) REFERENCES usuario (id_usuario);

ALTER TABLE gestion ALTER COLUMN fecha TYPE TIMESTAMP WITH TIME ZONE USING fecha AT TIME ZONE 'UTC';

ALTER TABLE gestion ALTER COLUMN detalle DROP NOT NULL;

CREATE INDEX ix_gestion_id_reclamo ON gestion (id_reclamo);

INSERT INTO perfil (nombre) SELECT 'administrador' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM perfil 
WHERE perfil.nombre = 'administrador'));

INSERT INTO perfil (nombre) SELECT 'supervisor' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM perfil 
WHERE perfil.nombre = 'supervisor'));

INSERT INTO perfil (nombre) SELECT 'funcionario' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM perfil 
WHERE perfil.nombre = 'funcionario'));

INSERT INTO estado (nombre) SELECT 'ingresado' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'ingresado'));

INSERT INTO estado (nombre) SELECT 'pendiente_antecedentes' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'pendiente_antecedentes'));

INSERT INTO estado (nombre) SELECT 'asignado' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'asignado'));

INSERT INTO estado (nombre) SELECT 'en_gestion' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'en_gestion'));

INSERT INTO estado (nombre) SELECT 'esperando_empresa' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'esperando_empresa'));

INSERT INTO estado (nombre) SELECT 'cerrado' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'cerrado'));

INSERT INTO estado (nombre) SELECT 'anulado' AS anon_1 
WHERE NOT (EXISTS (SELECT 1 
FROM estado 
WHERE estado.nombre = 'anulado'));

UPDATE alembic_version SET version_num='21f41b2bb6ef' WHERE alembic_version.version_num = 'cd41e207cc7d';

-- Running upgrade 21f41b2bb6ef -> 3bfc8fd12a01

ALTER TYPE origen_reclamo RENAME TO origen_reclamo_anterior;

CREATE TYPE origen_reclamo AS ENUM ('portal', 'historico', 'interno');

ALTER TABLE reclamo ALTER COLUMN origen TYPE origen_reclamo USING origen::text::origen_reclamo;

DROP TYPE origen_reclamo_anterior;

UPDATE reclamo SET origen = 'interno' WHERE origen = 'portal' AND NOT (id_consumidor IS NOT NULL AND id_empresa IS NOT NULL AND id_comuna IS NOT NULL AND id_clasificacion IS NOT NULL AND id_estado IS NOT NULL AND asunto IS NOT NULL AND descripcion IS NOT NULL AND fecha_ingreso IS NOT NULL AND fecha_limite IS NOT NULL);

ALTER TABLE reclamo ADD CONSTRAINT ck_reclamo_portal_completo CHECK (origen <> 'portal' OR (id_consumidor IS NOT NULL AND id_empresa IS NOT NULL AND id_comuna IS NOT NULL AND id_clasificacion IS NOT NULL AND id_estado IS NOT NULL AND asunto IS NOT NULL AND descripcion IS NOT NULL AND fecha_ingreso IS NOT NULL AND fecha_limite IS NOT NULL));

CREATE INDEX ix_reclamo_id_consumidor ON reclamo (id_consumidor);

ALTER TABLE reclamo ADD COLUMN antecedentes_recibidos BOOLEAN DEFAULT false NOT NULL;

ALTER TABLE reclamo ADD COLUMN operacion_portal UUID;

ALTER TABLE reclamo ADD CONSTRAINT uq_reclamo_operacion_portal UNIQUE (id_consumidor, operacion_portal);

INSERT INTO perfil (nombre) SELECT 'cliente' WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nombre = 'cliente');

UPDATE alembic_version SET version_num='3bfc8fd12a01' WHERE alembic_version.version_num = '21f41b2bb6ef';

-- Running upgrade 3bfc8fd12a01 -> 90ad21b48a2e

UPDATE gestion SET accion = CASE accion WHEN 'respuesta_empresa' THEN 'sin_respuesta_empresa' WHEN 'otra_gestion_empresa' THEN 'otra_gestion_sin_respuesta_empresa' END WHERE accion IN ('respuesta_empresa', 'otra_gestion_empresa') AND detalle = 'La empresa no respondió a tiempo.';

UPDATE alembic_version SET version_num='90ad21b48a2e' WHERE alembic_version.version_num = '3bfc8fd12a01';

-- Running upgrade 90ad21b48a2e -> a83d41c7e692

ALTER TABLE reclamo ADD COLUMN folio_anterior VARCHAR(40);

ALTER TABLE reclamo ADD CONSTRAINT uq_reclamo_folio_anterior UNIQUE (folio_anterior);

UPDATE reclamo
        SET folio_anterior = folio,
            folio = 'R-' || TO_CHAR(fecha_ingreso AT TIME ZONE 'America/Santiago', 'YYYY')
                || '-' || LPAD(id_reclamo::text, GREATEST(6, LENGTH(id_reclamo::text)), '0')
        WHERE origen <> 'historico' AND fecha_ingreso IS NOT NULL AND folio ~ '^SI1-[0-9]{4}$';

UPDATE alembic_version SET version_num='a83d41c7e692' WHERE alembic_version.version_num = '90ad21b48a2e';

-- Running upgrade a83d41c7e692 -> b5e1c2d3f4a6

DELETE FROM usuario u
        USING perfil p
        WHERE u.id_perfil = p.id_perfil AND p.nombre = 'administrador'
          AND NOT EXISTS (SELECT 1 FROM reclamo r
                          WHERE u.id_usuario IN (r.id_consumidor, r.id_responsable,
                                                 r.registrado_por_id))
          AND NOT EXISTS (SELECT 1 FROM gestion g
                          WHERE u.id_usuario IN (g.id_usuario, g.id_funcionario_anterior,
                                                 g.id_funcionario_nuevo))
          AND NOT EXISTS (SELECT 1 FROM antecedente a WHERE a.id_autor = u.id_usuario);

UPDATE usuario
        SET id_perfil = (SELECT id_perfil FROM perfil WHERE nombre = 'supervisor')
        WHERE id_perfil = (SELECT id_perfil FROM perfil WHERE nombre = 'administrador');

DELETE FROM perfil WHERE nombre = 'administrador';

UPDATE alembic_version SET version_num='b5e1c2d3f4a6' WHERE alembic_version.version_num = 'a83d41c7e692';

COMMIT;


-- Carga los reclamos 2011 de la Región de Coquimbo como origen 'historico'.
--
-- Fuente: conjunto de datos público de reclamos SERNAC 2011 (archivo
-- "Reclamos_2011_Data Set.csv", separado por punto y coma, sin fechas ni
-- empresa). Se cargan solo las filas con REGION_CONSUMIDOR = 4.
--
-- Uso, como propietario de la base (desde backend/):
--   psql "<conexión del migrador>" -v archivo='/ruta/Reclamos_2011_Data Set.csv' \
--        -f sql/07_cargar_historico_2011.sql
--
-- Decisiones:
-- - Las filas históricas usan id_reclamo desde 1.000.001 y no consumen la
--   secuencia, para que los folios del portal (R-AAAA-NNNNNN) sigan correlativos.
-- - No tienen folio, fechas, consumidor ni empresa: la API y los KPI las
--   excluyen (origen <> 'historico'). Power BI las lee en
--   analitica.reclamos_historicos como contexto.
-- - Mercado, categoría, tipo de producto y motivo legal pasan a clasificacion;
--   la categoría del motivo queda como asunto y el resultado 2011 en resultado.
-- - Se detiene si ya hay reclamos históricos, para no duplicar la carga.

\set ON_ERROR_STOP on
\if :{?archivo}
\else
    \echo 'Define la ruta del CSV con -v archivo=/ruta/Reclamos_2011_Data Set.csv'
    \quit
\endif

BEGIN;

CREATE TEMP TABLE carga_2011 (
    comuna text, region text, nombre_region text, mercado text, categoria text,
    producto text, motivo_legal text, categoria_ml text, resultado text
) ON COMMIT DROP;

-- \copy no interpola variables: se arma el comando completo y se ejecuta.
\set copiar '\\copy carga_2011 FROM ' :'archivo' ' WITH (FORMAT csv, DELIMITER '';'', HEADER true, ENCODING ''LATIN1'')'
:copiar

DO $verificar$
BEGIN
    IF EXISTS (SELECT FROM reclamo WHERE origen = 'historico') THEN
        RAISE EXCEPTION 'Ya hay reclamos históricos cargados; la carga no se repite.';
    END IF;
END
$verificar$;

DELETE FROM carga_2011 WHERE trim(region) <> '4';

-- "Frase": primera letra en mayúscula y el resto en minúscula.
CREATE FUNCTION pg_temp.frase(texto text) RETURNS text
LANGUAGE sql IMMUTABLE
AS $$ SELECT upper(left(trim(texto), 1)) || lower(substr(trim(texto), 2)) $$;

CREATE TEMP TABLE comuna_2011 ON COMMIT DROP AS
SELECT c.id_comuna, translate(upper(c.nombre), 'ÁÉÍÓÚÜÑ', 'AEIOUUN') AS clave
FROM comuna c
WHERE c.region = 'Coquimbo';
-- El conjunto de datos escribe Paihuano; el catálogo usa Paiguano.
INSERT INTO comuna_2011 SELECT id_comuna, 'PAIHUANO' FROM comuna_2011 WHERE clave = 'PAIGUANO';

DO $comunas$
DECLARE
    faltantes text;
BEGIN
    SELECT string_agg(DISTINCT c.comuna, ', ') INTO faltantes
    FROM carga_2011 c
    LEFT JOIN comuna_2011 m ON m.clave = trim(c.comuna)
    WHERE m.id_comuna IS NULL;
    IF faltantes IS NOT NULL THEN
        RAISE EXCEPTION 'Comunas sin equivalente en el catálogo: %', faltantes;
    END IF;
END
$comunas$;

INSERT INTO clasificacion (mercado, categoria, producto, motivo)
SELECT DISTINCT pg_temp.frase(mercado), pg_temp.frase(categoria), pg_temp.frase(producto),
       pg_temp.frase(motivo_legal)
FROM carga_2011 c
WHERE NOT EXISTS (
    SELECT FROM clasificacion k
    WHERE k.mercado = pg_temp.frase(c.mercado) AND k.categoria = pg_temp.frase(c.categoria)
      AND k.producto = pg_temp.frase(c.producto) AND k.motivo = pg_temp.frase(c.motivo_legal)
);

INSERT INTO reclamo (id_reclamo, origen, id_estado, id_comuna, id_clasificacion, categoria,
                     asunto, resultado)
SELECT 1000000 + row_number() OVER (ORDER BY c.comuna, c.mercado, c.categoria, c.producto,
                                             c.motivo_legal, c.categoria_ml, c.resultado),
       'historico', (SELECT id_estado FROM estado WHERE nombre = 'cerrado'), m.id_comuna,
       k.id_clasificacion, pg_temp.frase(c.mercado), pg_temp.frase(c.categoria_ml),
       pg_temp.frase(c.resultado)
FROM carga_2011 c
JOIN comuna_2011 m ON m.clave = trim(c.comuna)
JOIN clasificacion k
  ON k.mercado = pg_temp.frase(c.mercado) AND k.categoria = pg_temp.frase(c.categoria)
 AND k.producto = pg_temp.frase(c.producto) AND k.motivo = pg_temp.frase(c.motivo_legal);

COMMIT;

SELECT origen, COUNT(*) AS reclamos, MIN(id_reclamo) AS primer_id, MAX(id_reclamo) AS ultimo_id
FROM reclamo GROUP BY origen ORDER BY origen;

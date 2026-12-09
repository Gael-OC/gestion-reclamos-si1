-- Crea una cuenta personal de solo lectura para abrir el informe de Power BI.
-- Se ejecuta con el propietario de la base, después de 01_fuente_powerbi.sql,
-- que crea el rol si1_powerbi con permiso de lectura sobre el esquema
-- analitica. La cuenta no puede leer ni modificar las tablas transaccionales.
--
--   psql -v lector=si1_lector_nombre -f analytics/sql/00_cuenta_lectora.sql
--
-- La contraseña se pide por la variable de entorno SI1_CLAVE_LECTOR para que no
-- quede en el historial de comandos ni en el repositorio:
--
--   SI1_CLAVE_LECTOR='una-clave-propia' psql -v lector=si1_lector_nombre \
--       -f analytics/sql/00_cuenta_lectora.sql
\set ON_ERROR_STOP on
\getenv clave SI1_CLAVE_LECTOR
\if :{?lector}
\else
    \echo 'Falta -v lector=si1_lector_<nombre>'
    \quit
\endif
\if :{?clave}
\else
    \echo 'Define SI1_CLAVE_LECTOR con la contraseña de la cuenta.'
    \quit
\endif

BEGIN;

SELECT format('CREATE ROLE %I LOGIN PASSWORD %L IN ROLE si1_powerbi', :'lector', :'clave')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'lector')
\gexec

SELECT format('ALTER ROLE %I PASSWORD %L', :'lector', :'clave')
WHERE EXISTS (SELECT FROM pg_roles WHERE rolname = :'lector')
\gexec

COMMIT;

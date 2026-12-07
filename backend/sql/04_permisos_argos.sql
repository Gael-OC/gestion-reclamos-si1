\set ON_ERROR_STOP on
BEGIN;

GRANT SELECT ON perfil, estado TO si1_app;
GRANT SELECT, INSERT ON empresa, comuna, clasificacion, gestion, antecedente TO si1_app;
GRANT SELECT, INSERT, UPDATE ON usuario, reclamo TO si1_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO si1_app;

COMMIT;

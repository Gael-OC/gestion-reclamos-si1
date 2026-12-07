\set ON_ERROR_STOP on
SELECT tabla, filas, minimo, filas >= minimo AS cumple
FROM (
    SELECT 'reclamo' AS tabla, COUNT(*) AS filas, 100 AS minimo FROM reclamo
    UNION ALL SELECT 'usuario', COUNT(*), 10 FROM usuario
    UNION ALL SELECT 'empresa', COUNT(*), 10 FROM empresa
    UNION ALL SELECT 'clasificacion', COUNT(*), 10 FROM clasificacion
    UNION ALL SELECT 'comuna', COUNT(*), 10 FROM comuna
    UNION ALL SELECT 'gestion', COUNT(*), 10 FROM gestion
    UNION ALL SELECT 'antecedente', COUNT(*), 10 FROM antecedente
    UNION ALL SELECT 'perfil', COUNT(*), 4 FROM perfil
    UNION ALL SELECT 'estado', COUNT(*), 7 FROM estado
) AS revision
ORDER BY tabla;

SELECT origen, COUNT(*) AS filas, COUNT(id_consumidor) AS consumidores_vinculados,
       COUNT(id_empresa) AS empresas_vinculadas, COUNT(id_comuna) AS comunas_vinculadas,
       COUNT(id_clasificacion) AS clasificaciones_vinculadas
FROM reclamo GROUP BY origen ORDER BY origen;

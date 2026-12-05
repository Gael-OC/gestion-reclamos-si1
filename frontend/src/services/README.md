# Servicios de integración con la API

Las llamadas HTTP internas usan `api.ts`; `contratos.ts` describe los campos de
la propuesta REST que consume el frontend. Coordinar cambios con el equipo de
backend. Las páginas y componentes nunca acceden directamente a PostgreSQL.

`VITE_API_URL` es pública. Las variables `VITE_*` nunca deben contener
contraseñas, claves ni la URL de conexión a la base de datos.

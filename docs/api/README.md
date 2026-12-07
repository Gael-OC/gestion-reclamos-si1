# API REST del backend — propuesta de contrato

> **Estado: propuesta.** Rutas, campos, roles, estados y reglas de plazo deben
> confirmarse con el equipo antes de integrarlos (ver `docs/conventions.md`).
> Prototipo académico ficticio; sin relación institucional con SERNAC.

- Base: `http://127.0.0.1:8000/api/v1`. Documentación interactiva en `/docs`.
- Contrato completo en [`openapi.json`](openapi.json), generado con
  `python -m scripts.exportar_openapi` desde `backend/`. Regenerarlo al cambiar la API.
- JSON en UTF-8. Fechas con hora en ISO 8601 UTC (`2026-10-26T18:00:00Z`);
  fechas sin hora como `AAAA-MM-DD`. Los plazos se calculan con la fecha local
  de Chile (`America/Santiago`).

## Autenticación

1. `POST /auth/login` con `{"correo": "...", "contrasena": "..."}`.
2. La respuesta trae `access_token`, `expira_en` y `usuario` (con su `rol`).
3. Enviar `Authorization: Bearer <access_token>` en las demás solicitudes.
   En `/docs`, usar el botón **Authorize** y pegar solo el token.

El token dura 8 horas (`JWT_MINUTOS_EXPIRACION`). No hay renovación ni cierre
de sesión en el servidor: para salir, el frontend descarta el token.

`POST /auth/registro` recibe `nombre`, `correo` y `contrasena` y devuelve la misma
respuesta de acceso que login con código 201. El servidor asigna el rol `cliente`.
El correo es único en todos los perfiles.

### Usuarios de demostración

Para cargar estos usuarios, define `CARGAR_DATOS_DEMO=true` y
`CONTRASENA_DEMO` en `backend/.env`. Todos usan esa contraseña.

| Correo                       | Rol           |
| ---------------------------- | ------------- |
| `admin@reclamos.test`        | administrador |
| `supervisor@reclamos.test`   | supervisor    |
| `funcionario1@reclamos.test` | funcionario   |
| `funcionario2@reclamos.test` | funcionario   |
| `funcionario3@reclamos.test` | funcionario   |

Se cargan además 13 reclamos ficticios con fechas relativas al día actual, de
modo que siempre hay casos en plazo, por vencer, vencidos, cerrados y anulados.
En memoria se reinician con el servidor. En modo SQL se cargan únicamente
cuando la tabla de usuarios está vacía y se conservan entre reinicios.

## Endpoints

| Método | Ruta                         | Roles          | Uso                                                         |
| ------ | ---------------------------- | -------------- | ----------------------------------------------------------- |
| POST   | `/auth/login`                | público        | Iniciar sesión                                              |
| POST   | `/auth/registro`             | público        | Alta y sesión de consumidor                                 |
| GET    | `/auth/me`                   | todos          | Usuario actual y su rol                                     |
| GET    | `/usuarios?rol=&activo=`     | admin, superv. | Listar usuarios (asignables: `rol=funcionario&activo=true`) |
| POST   | `/usuarios`                  | admin          | Crear usuario                                               |
| PATCH  | `/usuarios/{id}`             | admin          | Cambiar nombre, rol, activo o contraseña                    |
| GET    | `/reclamos`                  | todos\*        | Listado paginado con filtros                                |
| POST   | `/reclamos`                  | internos      | Registrar un ingreso interno (queda `ingresado`)           |
| POST   | `/reclamos/portal`           | consumidor    | Registrar un caso propio (queda `ingresado`)                |
| GET    | `/reclamos/{id}`             | todos\*        | Detalle                                                     |
| PATCH  | `/reclamos/{id}`             | gestor o asig. | Corregir datos de un reclamo activo                         |
| POST   | `/reclamos/{id}/estado`      | gestor o asig. | Cambiar estado según el flujo                               |
| POST   | `/reclamos/{id}/asignacion`  | admin, superv. | Asignar o reasignar funcionario                             |
| POST   | `/reclamos/{id}/gestiones`   | gestor o asig. | Registrar una gestión (nota, llamada, oficio)               |
| POST   | `/reclamos/{id}/antecedentes`| consumidor     | Responder con texto a una solicitud abierta de su caso     |
| POST   | `/reclamos/{id}/revision`    | admin, superv. | Confirmar revisión de un aporte en un caso con responsable |
| GET    | `/reclamos/{id}/seguimiento` | todos\*        | Historial cronológico del reclamo                           |
| GET    | `/asignaciones/carga`        | admin, superv. | Reclamos activos por funcionario                            |
| GET    | `/plazos/alertas`            | todos\*        | Activos vencidos o por vencer, por urgencia                 |
| GET    | `/plazos/resumen`            | todos\*        | Conteos a la fecha de corte                                 |

\* El funcionario solo ve los reclamos asignados a él o registrados por él; los
demás responden 404. "Gestor" = administrador o supervisor; "asig." = el
funcionario asignado al reclamo.

El consumidor consulta sus propios casos con los mismos GET de reclamos. Su
historial incluye únicamente eventos comunicables, sin identidad del equipo
interno. Las operaciones de administración pertenecen al administrador.

### Portal y gestiones

- `POST /reclamos/portal` recibe `asunto`, `empresa`, `mercado`, `comuna` y
  `descripcion`. El consumidor proviene de la sesión. Con un UUID `operacion`,
  repetir el envío devuelve el folio existente de ese consumidor.
- `POST /reclamos/{id}/estado` con `estado=pendiente_antecedentes` y `comentario`
  comunica la solicitud al portal. El consumidor responde con `{"contenido":"…"}`
  en `/antecedentes`. El caso regresa a `ingresado` o `en_gestion` y queda marcado
  `antecedentes_recibidos=true`. La asignación o la confirmación de la revisión
  libera el caso de esa cola. Mientras espera un aporte, el caso del portal no
  admite asignación.
- `POST /reclamos/{id}/gestiones` registra una nota privada si recibe solo
  `descripcion`. `accion=analizar` avanza de asignado a en gestión.
  `accion=solicitar_empresa` valida `responder_antes_de` y pasa a espera de empresa.
  `accion=registrar_respuesta` vuelve a gestión. `respondio` indica si la empresa
  respondió y `otra_gestion=true` indica si se debe repetir el contacto. El
  historial distingue ambas decisiones. Si se omite `respondio`, se interpreta
  como respuesta excepto cuando el detalle anterior dice «La empresa no respondió
  a tiempo.». Los registros de contacto con la empresa son internos.
- `estado=cerrado` o `estado=anulado` con `comentario` guarda el resultado,
  la fecha y el evento comunicable. Antes de desactivar o cambiar el perfil de
  un funcionario con casos activos, hay que reasignarlos.

### Filtros de `GET /reclamos`

`estado` (repetible: `?estado=en_gestion&estado=esperando_empresa`),
`funcionario_id`, `sin_asignar=true`, `antecedentes_recibidos` (booleano),
`situacion_plazo` (`en_plazo`,
`por_vencer`, `vencido`; solo activos), `q` (busca en folio, consumidor,
empresa y categoría), `orden` (`fecha_ingreso_desc` por defecto,
`fecha_ingreso_asc`, `fecha_limite_asc`, `fecha_limite_desc`), `pagina` (desde 1)
y `por_pagina` (1–100, por defecto 20).

El folio visible sigue `R-AAAA-NNNNNN`, con el año de ingreso y el identificador
del reclamo completado con ceros. En PostgreSQL, `q` también encuentra los casos
por su referencia anterior `SI1-…` y devuelve el folio actual. Las rutas de
detalle siguen usando el `id` numérico.

Respuesta: `{"items": [...], "total": 13, "pagina": 1, "por_pagina": 20, "paginas": 1}`.

Cada reclamo incluye `funcionario` (`{id, nombre, rol}` o `null`) y `plazo`:

```json
{
  "fecha_limite": "2026-11-15",
  "dias_transcurridos": 0,
  "dias_restantes": 20,
  "situacion": "en_plazo"
}
```

`situacion`: `en_plazo`, `por_vencer`, `vencido`, `cerrado_en_plazo`,
`cerrado_fuera_de_plazo` o `no_aplica` (anulados). `dias_restantes` es `null`
cuando el reclamo terminó.

## Flujo de estados (propuesta)

Los nombres coinciden con `frontend/src/features/reclamos/estados.ts`.

```mermaid
stateDiagram-v2
    [*] --> ingresado
    ingresado --> asignado: asignación
    ingresado --> pendiente_antecedentes
    pendiente_antecedentes --> ingresado: sin funcionario
    pendiente_antecedentes --> en_gestion: con funcionario
    asignado --> en_gestion
    asignado --> pendiente_antecedentes
    en_gestion --> esperando_empresa
    en_gestion --> pendiente_antecedentes
    en_gestion --> cerrado
    esperando_empresa --> en_gestion
    esperando_empresa --> cerrado
    cerrado --> [*]
    anulado --> [*]
```

- Cualquier estado activo puede pasar a `anulado` (solo administrador o supervisor).
- `asignado` solo se alcanza con `POST /reclamos/{id}/asignacion`. Reasignar no
  cambia el estado.
- `en_gestion`, `esperando_empresa` y `cerrado` exigen funcionario asignado.
- `cerrado`, `anulado` y `pendiente_antecedentes` exigen `comentario`. Al cerrar
  o anular, el comentario queda como `resultado` y se registra `fecha_cierre`.
- `cerrado` y `anulado` son finales: no admiten cambios, gestiones ni asignaciones.

Las reglas están en `backend/app/services/flujo_estados.py`.

## Control de plazos (propuesta)

- Plazo: `PLAZO_DIAS` = 20 días corridos desde la fecha local de ingreso. La
  fecha límite se guarda al registrar el reclamo, así que cambiar la
  configuración no altera los reclamos existentes.
- Por vencer: activos con 0 a `DIAS_ALERTA` = 3 días restantes (incluido hoy).
- Vencido: activos cuya fecha límite ya pasó.
- Cerrado en plazo: fecha local de cierre ≤ fecha límite.
- Los anulados no se evalúan (`no_aplica`).

Son las mismas definiciones descritas en `analytics/README.md` (excluir anulados,
días corridos). Las reglas están en `backend/app/services/plazos.py`.

## Errores

| Código | Cuándo                                            | `codigo`                           |
| ------ | ------------------------------------------------- | ---------------------------------- |
| 401    | Sin token, token inválido o usuario desactivado   | `no_autenticado`                   |
| 403    | El rol no permite la acción                       | `permiso_denegado`                 |
| 404    | No existe o no es visible para el usuario         | `no_encontrado`                    |
| 409    | No válido en el estado actual (p. ej. transición) | `conflicto`, `transicion_invalida` |
| 422    | Incumple una regla de negocio                     | `regla_negocio`                    |

Formato: `{"detail": "Mensaje para mostrar", "codigo": "transicion_invalida"}`.
Los errores de validación de campos (422 de FastAPI) mantienen su formato
estándar: `detail` es una lista con la ubicación y el mensaje de cada campo.

## Para cada parte del equipo

### Frontend

- Centralizar las llamadas en `frontend/src/services/` con la base
  `http://127.0.0.1:8000/api/v1` (por ejemplo, en `VITE_API_URL`; es pública,
  nunca guardar secretos ahí). CORS ya permite `http://localhost:5173` y
  `http://127.0.0.1:5173`.
- Los tipos TypeScript se pueden generar desde `openapi.json`, por ejemplo con
  `openapi-typescript`, o escribirse a mano a partir de `/docs`.
- `GET /plazos/resumen`, `GET /plazos/alertas` y `GET /asignaciones/carga`
  cubren los datos operativos del panel. Los KPI mensuales son de Power BI.

### Base de datos

Para usar PostgreSQL, configura `DATABASE_URL`, aplica las migraciones y define
`ALMACENAMIENTO=sql`, como se indica en el [README](../../README.md).
`repositories/postgres.py` implementa las interfaces para usuarios, reclamos
y eventos. Una asignación o un cambio de estado se guarda en la misma
transacción que su evento de seguimiento. El modo de almacenamiento conserva
las mismas rutas, formatos y permisos.

### Power BI

Power BI importa las vistas de PostgreSQL con una cuenta de solo lectura. El
reporte separa el corte operativo de los cierres mensuales y utiliza la fecha
límite guardada en cada caso. Su población considera el origen portal. Los
listados internos también pueden incluir ingresos internos, por lo que los
totales se comparan con la misma población y corte.
[Proyecto y reglas](../../analytics/README.md)

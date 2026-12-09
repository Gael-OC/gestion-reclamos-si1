# Arquitectura del proyecto

Monorepo con una aplicación cliente-servidor de tres capas. Es un prototipo
académico ficticio de la UCN, sin vínculo institucional con SERNAC.

```mermaid
flowchart LR
    F["Frontend: React en el navegador"] -->|"API REST / JSON"| B["Backend: FastAPI"]
    B -->|"SQLAlchemy"| D[(PostgreSQL)]
    P["Power BI Desktop"] -->|"Solo lectura de vistas SQL"| D
```

- **Presentación — frontend:** React, TypeScript, Vite, Tailwind CSS y React Router.
  Presentación e interacción; sin credenciales de PostgreSQL ni reglas de negocio.
  `app/` centraliza rutas; `pages/` contiene vistas; `features/` agrupa el trabajo
  por función; `components/ui/` y `components/layout/` alojan piezas compartidas;
  `services/` centraliza las llamadas a la API.
- **Aplicación — backend:** FastAPI y Pydantic exponen y validan la API.
  `api/v1/` agrupa routers, `schemas/` los contratos de entrada y salida,
  `services/` las reglas de negocio, `repositories/` el acceso a datos y
  `models/` los modelos SQLAlchemy. **Propuesta:** `domain/` contiene las
  entidades y enumeraciones que comparten servicios y repositorios, sin
  depender de FastAPI ni de SQLAlchemy.
- **Datos — PostgreSQL:** persistencia e integridad. SQLAlchemy prepara conexiones;
  Alembic administra los cambios del esquema junto con los modelos acordados.
- **Analítica:** el proyecto PBIP importa el origen operacional mediante vistas
  SQL y una identidad de solo lectura. Un refresco manual recupera el nuevo
  corte operativo y los cierres de cada período.

En modo SQL, el flujo es navegador → API REST JSON → backend → PostgreSQL; la respuesta
regresa por la misma API. El navegador nunca se conecta directamente a la base.
Los procesos frontend y backend se ejecutan en el equipo local; Compose solo
levanta PostgreSQL, publicado en `127.0.0.1`, con un volumen persistente.

## Punto de partida del desarrollo

`/health` comprueba el proceso HTTP sin consultar la base. El flujo interno
puede usar el almacenamiento en memoria o un PostgreSQL migrado con Alembic.

## Recorrido conectado P0

- Hay un solo `AppRouter` para los tres perfiles y siempre usa la API: el
  frontend no tiene datos de muestra propios. Portal y espacio interno guardan
  la sesión en `sessionStorage`.
- `cliente` representa al consumidor. El alta pública asigna este rol en el
  servidor. `id_consumidor` determina la pertenencia del caso, mientras que
  `registrado_por_id` conserva la autoría del ingreso. El alta del portal
  vincula empresa, comuna y clasificación. Las categorías adicionales del
  catálogo se pueden homologar después. La migración reetiqueta como `interno`
  los registros anteriores que no satisfacen el contrato del portal.
- Un aporte en texto se almacena en `antecedente` y crea un evento público.
  Devuelve el caso a `ingresado` si está sin asignar o a `en_gestion` si hay
  responsable. La bandeja de **Antecedentes recibidos** lo retiene hasta
  asignarlo, confirmar la revisión, pedir más información o terminarlo.
- El funcionario registra el análisis, la gestión con la empresa y la respuesta
  o ausencia. El contacto con la empresa ocurre fuera del sistema. Cerrar
  publica el mensaje y registra la fecha y el evento en una transacción. El
  portal elimina responsables y autores internos de la respuesta y consume
  solamente los eventos marcados como comunicables.
- La gestión de accesos pertenece al supervisor. Quien tiene casos activos
  debe reasignarlos antes de que el supervisor cambie su perfil o lo
  desactive. El SQL de la defensa y la carga breve de prueba sirven a
  propósitos distintos. La carga de defensa es repetible y agrega 120 casos
  sintéticos del portal.
- App y Power BI muestran el mismo folio `R-AAAA-NNNNNN`. La migración conserva
  la referencia anterior de la muestra para búsquedas y recargas. El detalle y
  las relaciones del reclamo siguen usando su identificador numérico.
- La vista `analitica.reclamos_operacionales` restringe la población del informe a
  casos del portal y excluye anulados. `analitica.periodos` proporciona meses
  incluso cuando no hay cierres. El panel interno usa el estado actual para
  priorizar y el informe conserva el corte de su última importación.
- Para la defensa, FastAPI y Power BI usan una base temporal de PostgreSQL en
  AWS RDS. FastAPI opera con `si1_app` y las cuentas de Power BI reciben únicamente
  lectura de las vistas analíticas. Las conexiones a RDS exigen TLS. El respaldo
  portátil combina el esquema versionado en Alembic con un volcado de datos.

El contrato de esta integración está en [API](api/README.md) y el orden de
ejecución de la defensa, en [el guion](defensa.md).

## Base del backend (propuesta)

La propuesta incluye endpoints bajo `/api/v1` para login, gestión
de reclamos, asignación de funcionarios, seguimiento y control de plazos. El
contrato, los roles, el flujo de estados y las reglas de plazo están en
[api/README.md](api/README.md) y deben confirmarse con el equipo.

```mermaid
flowchart LR
    R["api/v1: routers"] --> S["services: reglas de negocio"]
    S --> I["repositories/base.py: interfaces"]
    I --> M["memoria.py"]
    I --> Q["postgres.py + models"]
    Q --> D[(PostgreSQL)]
```

- **Autenticación:** JWT firmado con HS256 (PyJWT) y enviado como
  `Authorization: Bearer`. La clave se configura fuera de Git o se genera
  al iniciar el proceso. Las contraseñas se almacenan con scrypt. Los perfiles
  son consumidor, supervisor y funcionario; el supervisor también administra las
  cuentas internas (el BPMN no distingue un rol administrador).
- **Datos intercambiables:** los servicios dependen de `repositories/base.py`.
  `ALMACENAMIENTO` selecciona los repositorios en memoria o PostgreSQL
  en `api/deps.py`. En SQL, autenticación, operación e historial comparten
  una transacción por solicitud. Los cambios se confirman antes de responder
  y se revierten juntos si la operación falla. Las escrituras concurrentes
  bloquean la fila del reclamo antes de validar el estado.
- **Reglas de negocio:** `services/flujo_estados.py` (transiciones),
  `services/plazos.py` (cálculo puro de plazos), `services/permisos.py`
  (acceso por rol). La fecha límite se guarda al registrar el reclamo.
- **Trazabilidad:** cada creación, actualización, asignación, cambio de estado
  y gestión agrega un evento de seguimiento, base para la vista de historial y
  para los tiempos por etapa que pueda usar Power BI.
- **Hora:** se guarda en UTC; los días de plazo se cuentan con la fecha local
  de `America/Santiago` (`core/reloj.py`, reemplazable en las pruebas).
- **Contrato:** `docs/api/openapi.json` se regenera con
  `python -m scripts.exportar_openapi` para que el frontend genere tipos.

### Persistencia del flujo interno (propuesta de implementación)

La migración posterior a `cd41e207cc7d` agrega el folio único, el usuario
registrador, el estado activo de la cuenta y los responsables anterior y
nuevo de cada reasignación. Los reclamos conservan los datos informados al
ingresar el caso, incluidos los nombres del consumidor y la empresa y la
categoría. Las relaciones opcionales con los catálogos se mantienen para una
homologación posterior. Las filas históricas sin folio ni registrador se
preservan fuera de las consultas del flujo interno hasta esa homologación.
La migración interpreta sus fechas de ingreso y cierre como fechas civiles
de Chile. Los eventos previos se interpretan en UTC.

La migración carga los perfiles y estados que usa la API. Cuando está
habilitada, la carga de prueba inserta cuentas y reclamos en una base sin
usuarios y conserva los datos al volver a iniciar la aplicación. Las nuevas
gestiones se guardan como internas hasta acordar qué comparte el portal.

### Frontend conectado (propuesta para la entrega final)

**Aplicada en `feat/recuperar-panel-kpis`; pendiente de revisión del equipo en
el pull request.** Se conserva el diseño de islas de vidrio de los mockups y se
retira la interfaz alternativa de tablas que usaba el modo conectado.

- El login y la restauración de sesión usan `/auth/login` y `/auth/me`. El JWT
  vive en `sessionStorage`; el servidor valida token y rol en cada solicitud y
  la interfaz cierra la sesión ante un 401.
- `features/datos/ReclamosProvider` carga los reclamos que la sesión puede ver
  (`GET /reclamos`, páginas de 100), los conteos al corte
  (`GET /plazos/resumen`) y, para supervisión, los
  funcionarios activos. Las vistas leen de ahí y `features/datos/mapeo.ts`
  traduce nombres y fechas, sin recalcular reglas: estado, plazo y situación
  vienen del backend. Los reclamos históricos se excluyen del panel operativo.
- `features/datos/acciones.ts` agrupa las operaciones del BPMN (asignar y
  reasignar, pedir antecedentes, anular, confirmar revisión, gestiones,
  cerrar, aportar antecedentes y registrar desde el portal). Cada una llama a
  la API y luego vuelve a consultar, de modo que la interfaz muestra lo que
  quedó en PostgreSQL. Si la API rechaza la operación, se muestra su mensaje.
- Las fichas usan `GET /reclamos/{id}` y `/seguimiento`. Las rutas muestran el
  folio `R-AAAA-NNNNNN`; las acciones usan el identificador numérico.
- Las validaciones de la interfaz (motivo y explicación al anular, antecedentes
  pedidos, datos del reclamo, nombre, correo y contraseña de usuarios, fecha de
  respuesta de la empresa, resultado y mensaje al cerrar) ayudan a quien
  escribe; el backend las vuelve a validar.

## Base técnica elegida

Node.js 24 LTS; React 19, React Router 8, Vite 8, Tailwind CSS 4 y TypeScript 6.0.
TypeScript se mantiene en 6.0 por compatibilidad con `typescript-eslint`.
Para la propuesta de sistema de diseño (ver abajo) el frontend usa Motion
(transiciones de selección) y Lucide (íconos). El fondo decorativo usa CSS
estático; no se cargan Three.js, React Three Fiber, drei ni NumberFlow.
Backend con Python 3.12–3.14, FastAPI, Pydantic 2, SQLAlchemy 2.1,
Psycopg 3 y Alembic. Compose utiliza PostgreSQL 18.
Las versiones concretas quedan en `frontend/package-lock.json` y
`backend/requirements.txt`; no se incorporan versiones preliminares.

Se utiliza la integración oficial de [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite),
[React Router declarativo](https://reactrouter.com/start/declarative/installation),
[configuración de FastAPI con Pydantic Settings](https://fastapi.tiangolo.com/advanced/settings/)
y la [imagen oficial de PostgreSQL](https://hub.docker.com/_/postgres).

## Propuestas pendientes de confirmar por el equipo

- URLs provisionales de las vistas, prefijo `/api/v1`, formato de errores,
  contratos JSON, campos, identificadores y mecanismo de autenticación. La
  propuesta del backend está en [api/README.md](api/README.md).
- Modelo de datos, roles, estados, reglas de plazos y asignación. El backend
  propone roles, flujo de estados y plazos (20 días corridos, alerta a 3 días).
  Queda por acordar la homologación de catálogos y el contrato del portal.
- Acceso síncrono a PostgreSQL con Psycopg como punto de partida; revisar si una
  necesidad concreta justifica otro enfoque.
- Definición, fuentes y actualización de los seis KPI; vistas y permisos de lectura.
- Identidad visual y componentes comunes. **Propuesta en revisión:** sistema de
  diseño "islas de vidrio" (glassmorphism sobrio, solo tema claro) sobre un cielo
  gris acero con formas estáticas translúcidas. Sus tokens están en
  `frontend/src/styles/global.css` (`@theme` de Tailwind y utilidades
  `glass-shell`, `glass-panel`, `glass-tile`, `glass-strong`).
  Componentes iniciales: `components/layout/Backdrop` (decoración estática en CSS),
  `components/layout/AppShell` y
  `components/ui/Glass`. Falta que el equipo la confirme.
- Reparto de tareas entre los cinco integrantes y responsables de archivos compartidos.
  Propuesta inicial: Gael y Marianela trabajan los mockups del frontend; los otros
  tres integrantes acuerdan los módulos del backend antes de comenzar.

## Ajuste de rendimiento aplicado

Se reemplazó el fondo WebGL por círculos y un aro estáticos con degradados,
bordes y sombras CSS. La identidad visual sigue siendo una propuesta pendiente
de confirmación del equipo; el ajuste técnico evita renderizar decoración
continuamente en todas las rutas.

El desenfoque se limita a `glass-shell` y `glass-panel`, a 12 px. Los controles
y etiquetas mantienen transparencia sin filtros. Se retiraron los vaivenes,
pulsos y filtros SVG del panel, las entradas escalonadas y los contadores al
montar. Cifras y gráficos se presentan directamente; se conservan transiciones
breves para selección, hover y foco, respetando movimiento reducido.

`Glass` recibe atributos HTML de `section`; ya no recibe propiedades de Motion
ni `float`, `floatDelay` o `enter`.
Los contratos REST y el backend no cambian. La validación y sus límites se
registran en [performance.md](performance.md).

## Interfaz por perfil (propuesta para la entrega final)

**Pendiente de revisión del equipo.** Reemplaza las propuestas de mockups,
vistas por perfil y portal de demostración de etapas anteriores.

- **Web transaccional, Power BI analítico.** La web opera casos: registra cada
  actividad del BPMN y muestra conteos de trabajo para decidir qué hacer hoy
  (bandeja, por vencer, vencidos, sin responsable y carga para asignar). No
  presenta porcentajes, promedios, metas ni tendencias. Power BI evalúa el
  proceso: calcula los seis KPI con los datos que la web registra en PostgreSQL
  y sustenta las conclusiones (enunciado 3 y 4.4); las metas, el semáforo, las
  conclusiones dinámicas y la ficha de cada KPI están implementados en el
  proyecto de Power BI. Por eso se retiró la vista web de Indicadores, los
  anillos de porcentaje y el ranking de carga. El cuadro de responsabilidades y
  la matriz actividad → dato → KPI están en [trazabilidad-kpi.md](trazabilidad-kpi.md).
- **De la actividad al KPI.** Cada acción guarda los campos que usan los
  indicadores:

  | Actividad (BPMN)                      | Dato que registra la web                   | KPI           |
  | ------------------------------------- | ------------------------------------------ | ------------- |
  | Registrar reclamo                     | fecha de ingreso y fecha límite (+20 días) | 1, 2, 3, 4, 6 |
  | Revisar ingreso y asignar             | responsable y estado asignado              | 2, 5          |
  | Pedir antecedentes / recibirlos       | estado pendiente de antecedentes           | 2             |
  | Analizar, pedir y registrar respuesta | estado en gestión o esperando empresa      | 2             |
  | Reasignar                             | nuevo responsable                          | 5             |
  | Informar resultado y cerrar           | fecha de cierre y estado cerrado           | 1, 3          |

- **Rutas.** `/portal/*` (consumidor), `/supervisor`, `/supervisor/bandeja`,
  `/supervisor/equipo`, `/supervisor/usuarios`, `/reclamos` y
  `/reclamos/:folio` (supervisión) y `/funcionario/*`. El README resume cada vista.
- **Código.** `pages/` tiene una página por ruta; `features/` agrupa lo propio
  de cada función (`datos`, `supervision`, `funcionario`, `cliente`,
  `reclamos`) y `components/` lo reutilizable. `features/funcionario/pasos.ts`
  indica el paso siguiente según el estado y el último registro de la empresa;
  las transiciones válidas las controla el backend.
- **Retirado por no tener respaldo en la API o en el enunciado:** escenario de
  datos ficticios del frontend, vista de Indicadores, Configuración,
  recuperación de contraseña, preferencias de aviso y la interfaz alternativa
  de tablas. También `recharts` y `react-is`, que solo usaba Indicadores.
- **Pruebas del frontend.** `npm run check` incluye `scripts/check-logica.mjs`:
  traducción de respuestas, filtros, validación del formulario y pasos del
  funcionario.

Las cuentas de la defensa y su contraseña no se documentan en el repositorio;
ver [el guion de defensa](defensa.md).

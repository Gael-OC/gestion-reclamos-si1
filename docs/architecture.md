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

- `AppRouter` elige la demostración local si `VITE_API_URL` está vacía y el
  recorrido conectado si está definida. En el segundo modo, portal y espacio
  interno usan la misma API y guardan la sesión en `sessionStorage`.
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
- La gestión de accesos pertenece al administrador. Quien tiene casos activos
  debe reasignarlos antes de que el administrador cambie su perfil o lo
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
  Argos. FastAPI opera con `si1_app` y las cuentas de Power BI reciben únicamente
  lectura de las vistas analíticas. Las conexiones a RDS exigen TLS. El respaldo
  portátil combina el esquema versionado en Alembic con un volcado de datos.

Las secciones de propuestas y mockups que siguen describen etapas anteriores.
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
  al iniciar el proceso. Las contraseñas se almacenan con scrypt. Los roles
  propuestos son administrador, supervisor y funcionario.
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

### Integración inicial del frontend interno (propuesta)

`VITE_API_URL` habilita las rutas internas que consumen el contrato publicado.
El login y la restauración de sesión usan `/auth/login` y `/auth/me`.
El JWT vive en `sessionStorage` mientras está vigente. El servidor valida el
token y el rol en cada solicitud. La interfaz cierra la sesión al vencer el
token o recibir un 401 de una consulta protegida.

La bandeja consulta reclamos ingresados sin asignar. El listado y la ficha
usan el ID numérico de la API para operar y muestran el folio al usuario.
Supervisión y administración consultan la carga de funcionarios activos y
registran asignaciones. Después de confirmar, el frontend vuelve a consultar
la ficha y su historial. Funcionarios pueden consultar los casos que la API
les permite ver. Los campos de las vistas internas se toman del contrato,
que sigue sujeto a revisión del equipo.

El portal de clientes y las acciones que todavía requieren acuerdo conservan
su modo de demostración, disponible cuando `VITE_API_URL` está vacía.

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
ni `float`, `floatDelay` o `enter`. `TrendCard` tampoco recibe `enter`.
Los contratos REST y el backend no cambian. La validación y sus límites se
registran en [performance.md](performance.md).

## Propuesta de mockups alineados con los KPI

Para las capturas académicas, el panel operativo resume los seis KPI y la ruta
`/indicadores` los desarrolla en dos vistas: plazos y resolución (KPI 1 y 3) y
pendientes y carga (`?vista=seguimiento`, KPI 2, 4, 5 y 6). Se reutilizan las
superficies, tendencias y componentes del diseño actual, sin dependencias nuevas.

El escenario compartido está en `frontend/src/features/dashboard/mockData.ts`:
septiembre de 2026 para los indicadores mensuales y corte al 26 de octubre de
2026 para los diarios. Los cinco estados activos se presentan completos en
Indicadores; el panel los agrupa en revisión inicial (Ingresado y Pendiente de
antecedentes), gestión interna (Asignado y En gestión) y espera de empresa.
Los listados de alertas son muestras explícitas del total. Las alertas son
subconjuntos de los activos, no categorías sumables al total de pendientes.

Esta es una propuesta visual, no un acuerdo de contratos REST ni una integración
con Power BI. No incorpora reglas de negocio al frontend: las cifras son
respuestas ficticias fijas y las interacciones solo filtran las muestras. Los
cálculos reales, datos de origen y frecuencia de actualización siguen pendientes
de coordinación entre backend y analítica. El control complementario de
trazabilidad no se presenta como un séptimo KPI.

### Legibilidad y componentes de los indicadores

Se subió la escala tipográfica porque el 76 % del texto estaba en 12 px y las
etiquetas de las burbujas se renderizaban a unos 8 px. Ahora el contenido parte
de 13 px (`caption`), los rótulos de eje de 11 px (`axis`) y la cifra principal de
48 px (`hero-number`). Los tamaños están en `rem` y la raíz crece 10 %, 20 % o
50 % desde 1500, 1800 y 2400 px de ancho si el alto lo permite; la variante
`compact` adapta sus límites a esa escala. Las cifras grandes usan números
proporcionales; `tabular-nums` queda para columnas. Es una propuesta de ajuste
a los tokens publicados: si el equipo la confirma, hay que actualizar también el
sistema de diseño publicado.

Nuevos componentes compartidos en `components/ui/`: `BarList` (barras
horizontales de una sola escala, para KPI 2 y KPI 5) y `RingStat` (anillo
estático). La muestra de alertas del panel se filtra con `SegmentedControl`. Los
gráficos de `features/dashboard/` ahora derivan sus rótulos de los datos:
`TrendCard` muestra un punto por mes con su valor al apuntarlo, y `CierresPorMes`
(Recharts) muestra el volumen de cierres que sustenta KPI 1 y KPI 3. Las cifras de apoyo salen
de `mockData.ts` y `npm run check` verifica su coherencia.

### Recharts y color de estados

`features/indicadores/CierresPorMes` usa Recharts 3.10.1 (versión exacta en
`frontend/package.json`) como prueba acotada: barras sin animación, último mes
destacado y tooltip propio. Suma unos 100 kB gzip al JavaScript de la
aplicación; si el equipo no la adopta, se revierte volviendo a `GlassBars` y
quitando `recharts` y `react-is`.

Las píldoras de estado y plazo ya no llevan un degradado teñido ni un borde de
color: son vidrio neutro y el tono vive solo en el ícono o en un punto de 8 px
(`PlazoChip`). El anillo de avance del plazo se retiró.

## Propuesta: vistas separadas por perfil

**Propuesta en revisión.** Las vistas internas se separan en `/supervisor/*` y
`/funcionario/*` según la versión A del canvas de propuestas. El panel y la vista
de Indicadores anteriores quedan reemplazados por `/supervisor` y
`/supervisor/indicadores`; sus rutas antiguas redirigen. El listado de reclamos
(`/reclamos`) no cambia; el registro interno se retiró (ver abajo).

- **Perfil de la sesión:** `features/perfiles/perfiles.ts` mantiene los menús y
  usuarios ficticios internos. El login obtiene el perfil de las credenciales y
  `AppLayout` lo utiliza también en rutas compartidas. El backend deberá validar
  los permisos y la propiedad de cada caso.
- **Páginas:** `pages/supervisor/` (Inicio, Bandeja, Equipo, Detalle del reclamo,
  Indicadores, Usuarios y Configuración) y `pages/funcionario/` (Mis casos,
  Gestión del caso y Cerrados).
- **Funciones:** `features/supervision/` y `features/funcionario/` tienen el
  escenario de prueba y los diálogos de cada perfil; `features/reclamos/detalle/`
  arma la ficha e historial compartidos, y `features/reclamos/plazo.ts` el texto
  y tono del plazo. `features/funcionario/pasos.ts` guía el próximo paso según el
  estado; las transiciones válidas las debe controlar el backend.
- **Componentes compartidos nuevos:** `Dialog` (`<dialog>` nativo), `ChipGroup`,
  `Switch` y `Orb` en `components/ui/`. `LiquidOrbs` acepta tonos de alerta en
  sus burbujas laterales y `GlassBars` una barra activa roja.
- **Fechas:** las vistas por perfil usan el día actual como corte
  (`lib/fechas.ts`) y guardan los plazos como días relativos. Las cifras totales
  siguen saliendo de `features/dashboard/mockData.ts`.
- **Validaciones de demo:** motivo y explicación al anular, antecedentes pedidos,
  nombre y correo únicos al crear usuarios, fecha no anterior a hoy al pedir
  respuesta a la empresa, resultado y mensaje al cerrar. El backend deberá
  repetirlas.
- **Pendiente:** `features/indicadores/` (`CierresPorMes` con Recharts y
  `DeadlineCard`) quedó sin uso. Falta decidir en equipo si se reutiliza o se
  retira junto con `recharts` y `react-is`.

### Ajuste: flujo integrado entre perfiles

**Propuesta en revisión.** Las vistas de supervisor y funcionario leen el mismo
estado de la demo que el portal del cliente (`features/reclamos/demo`), para que
un reclamo recorra el proceso completo sin recargar la página:

- `features/supervision/useBandeja.ts` arma la Bandeja con los reclamos
  Ingresados (incluidos los nuevos del portal) y los pendientes cuyo consumidor
  ya entregó antecedentes. Asignar, pedir antecedentes y anular quedan como
  gestiones del caso; la solicitud de antecedentes llega al portal como
  solicitud y la anulación como resultado. `?caso=` abre un reclamo concreto.
- `features/funcionario/useMisCasos.ts` agrega a Mis casos lo asignado durante
  la demo, calcula el paso siguiente según el estado y suma los cierres a
  Cerrados. Las cifras parten del escenario y se ajustan con esos cambios.
- Los contadores del riel (Bandeja y Mis casos) salen de esos cálculos; se
  quitó la campana de notificaciones porque no tenía función.
- La ficha y el seguimiento parten del caso como se cargó y agregan las
  gestiones posteriores, sin repetir eventos.
- Legibilidad: `--text-axis` sube de 11 a 12 px (actualizar también el sistema
  de diseño publicado si se confirma) y se ajustaron rótulos y textos cortados
  del Inicio, Bandeja y Equipo. El riel queda fijo al desplazarse en el portal.
- Textos: el portal y el formulario de reclamo tratan de «tú»; el espacio
  interno mantiene «usted». El acceso muestra el aviso de proyecto académico.
- Se retiró el registro interno `/reclamos/nuevo` (redirige a la Bandeja): según
  el BPMN el proceso comienza con el ingreso del consumidor en el portal, y
  `ReclamoForm` quedó solo para `/portal/reclamos/nuevo`.
- Portal: el inicio muestra en qué etapa está cada reclamo (un punto por caso)
  en lugar de tres cifras redundantes; Mi cuenta quedó en una sola tarjeta; un
  reclamo anulado ya no se muestra con el ícono de éxito.
- Las vistas del portal ocupan el alto de la pantalla como las internas (inicio,
  listado, nuevo reclamo y Mi cuenta) y escalan con la raíz tipográfica en
  pantallas grandes. «Mis reclamos» usa filas con la etapa en vez de tarjetas, y
  Mi cuenta suma las preferencias de aviso por correo (solo demostración).
- La píldora «En gestión» deja el relleno oscuro y usa el tono de marca, para
  que no destaque más que los estados que piden una acción.

## Propuesta: login y portal del cliente

El acceso está en `/login`. El perfil se detecta con el correo y la contraseña,
y cada usuario entra a su vista correspondiente.

| Perfil      | Usuario                  | Contraseña      |
| ----------- | ------------------------ | --------------- |
| Cliente     | `cliente@demo.local`     | `Reclamos2026!` |
| Cliente     | `valentina@demo.local`   | `Reclamos2026!` |
| Cliente     | `cliente2@demo.local`    | `Reclamos2026!` |
| Supervisor  | `supervisor@demo.local`  | `Reclamos2026!` |
| Funcionario | `funcionario@demo.local` | `Reclamos2026!` |

Son cuentas de ejemplo del frontend; la autenticación con backend sigue pendiente.
El cliente puede registrar reclamos, consultar su seguimiento y aportar antecedentes.
Las notas internas no se muestran en su portal.

Los reclamos y gestiones se reinician al recargar la página. Crear o desactivar
usuarios desde la vista del supervisor todavía no cambia estas credenciales.

# gestion-reclamos-si1

## Descripción académica y ficticia

Proyecto universitario de Sistemas de Información — Universidad Católica del
Norte, 2026. Prototipo ficticio de gestión y seguimiento de reclamos, tomando
como caso de estudio a SERNAC Coquimbo.

**No es una plataforma oficial ni existe relación institucional con SERNAC.**

## Tecnologías utilizadas

- Frontend: React, TypeScript, Vite, Tailwind CSS y React Router; Motion para las transiciones de selección y Lucide para los íconos de la propuesta de sistema de diseño.
- Backend: Python, FastAPI, Pydantic, SQLAlchemy y Alembic.
- Base de datos: PostgreSQL 18 mediante Docker Compose local.
- Analítica: proyecto Power BI en modo Importar con una vista PostgreSQL de solo lectura.

Las dependencias están fijadas en `frontend/package-lock.json` y
`backend/requirements.txt`. La arquitectura se explica en
[docs/architecture.md](docs/architecture.md).

## Estructura general del repositorio

```text
frontend/    Aplicación React, rutas provisionales, estilos y componentes
backend/     API REST (login, reclamos, asignaciones, seguimiento y plazos), Alembic
analytics/   Vistas SQL, comprobaciones de KPI y proyecto editable de Power BI
docs/        Arquitectura, contrato de la API (docs/api/) y acuerdos del grupo
.github/     Plantilla de pull requests
AGENTS.md    Instrucciones de apoyo para asistentes de programación
compose.yaml PostgreSQL para desarrollo local
```

## Requisitos para ejecutarlo

- Git.
- Node.js 24 LTS y npm. Si usas nvm, ejecuta `nvm use` en la raíz.
- Python 3.12, 3.13 o 3.14 con pip y soporte para entornos virtuales.
- Docker con Docker Compose para usar PostgreSQL. El motor de Docker debe estar iniciado.

No se necesita Power BI para ejecutar la aplicación. Puedes usar la API en
memoria o habilitar PostgreSQL para conservar los datos entre reinicios.

## Instalación y ejecución local

### 1. Clonar y preparar el entorno

```bash
git clone https://github.com/Gael-OC/gestion-reclamos-si1.git
cd gestion-reclamos-si1
cp .env.example .env
cp backend/.env.example backend/.env
```

En PowerShell, reemplaza `cp` por `Copy-Item`. Los archivos `.env` se guardan
localmente y Git los ignora. El frontend y la API en memoria pueden arrancar
con los archivos de ejemplo tal como se copian. Las variables con claves y
contraseñas se completan según lo que necesites ejecutar. Puedes generar un
valor nuevo con `python -c "import secrets; print(secrets.token_urlsafe(32))"`.

### 2. PostgreSQL — desde la raíz, cuando se necesite

Define `POSTGRES_PASSWORD` en el `.env` de la raíz. Para conectar la API y Alembic, define
`DATABASE_URL` en `backend/.env` con el mismo usuario, contraseña, puerto y base.
Usa el formato `postgresql+psycopg://USUARIO:CONTRASENA@127.0.0.1:PUERTO/BASE`
y codifica los caracteres especiales de la contraseña para la URL.

```bash
docker compose config --quiet
docker compose up -d --wait
docker compose ps
```

La base queda en `127.0.0.1:5432` y sus datos persisten en un volumen local.
Compose prepara PostgreSQL. Las migraciones crean las tablas y los catálogos
de roles y estados que necesita la API.
Si el puerto está ocupado, cambia `POSTGRES_PORT` y `DATABASE_URL`.
Las variables `POSTGRES_*` se aplican al crear un volumen vacío; cambiarlas
después no cambia usuarios ni contraseñas existentes.

Para detener PostgreSQL conservando los datos:

```bash
docker compose down
```

### 3. Frontend — en una terminal

```bash
cd frontend
npm ci
npm run dev
```

Abre [http://127.0.0.1:5173](http://127.0.0.1:5173). Sin `VITE_API_URL`,
`/login` utiliza las cuentas locales de la demostración. Las vistas están
diseñadas para escritorio: en pantallas de 1100 × 700 px o más caben en la
ventana, y las listas largas se desplazan dentro de su isla. La tipografía parte
de 13 px para el contenido y crece un 10 %, 20 % o 50 % en pantallas desde 1500,
1800 y 2400 px de ancho.

Si el puerto 5173 está ocupado, inicia Vite en otro puerto, por ejemplo:

```bash
npm run dev -- --port 5174
```

Abre entonces [http://127.0.0.1:5174](http://127.0.0.1:5174).

#### Probar el recorrido conectado a la API

Inicia el backend según la sección 4 en modo memoria o PostgreSQL. Para probar
con las cuentas de ejemplo, habilita `CARGAR_DATOS_DEMO` y configura su
contraseña local. Configura Vite desde `frontend/`:

```bash
VITE_API_URL=/api/v1 npm run dev
```

En PowerShell, usa `$env:VITE_API_URL = '/api/v1'` antes de `npm run dev`.
También puedes fijar la variable en `frontend/.env.local` y reiniciar Vite.
En desarrollo, Vite redirige `/api/v1` a `http://127.0.0.1:8000`. Para otra
ubicación del backend, usa la URL completa con `/api/v1` y agrega el origen del
frontend a `CORS_ORIGINS`. Para probar con `--port 5174`, conserva el proxy
relativo o autoriza ese origen en el backend.

Desde el acceso, crea una cuenta de consumidor y registra un reclamo. Entra con
`supervisor@reclamos.test` y la contraseña local para revisarlo desde **Bandeja de trabajo**.
Puedes pedir antecedentes, abrir los recibidos y asignar el caso. El
funcionario lo gestiona desde **Mis casos**. Después de publicar y cerrar, el
consumidor puede recargar y leer el resultado. El administrador accede a
**Usuarios internos** en su menú. Las cuentas se documentan en
[docs/api/README.md](docs/api/README.md).
Para abrir la demostración independiente con datos de muestra, ejecuta Vite
sin definir `VITE_API_URL`. Para ensayar con PostgreSQL, la carga de 120 reclamos y
Power BI, sigue [el guion de defensa](docs/defensa.md).

En el modo conectado, `/portal`, `/supervisor` y `/funcionario` abren
el inicio de cada perfil con sus acciones y un expediente relevante. Los
listados se abren desde **Mis reclamos** (`/portal/reclamos`), **Mis casos**
(`/funcionario/casos`) o el menú de supervisión. **Bandeja de trabajo**
(`/supervisor/bandeja`) reúne ingresos por revisar, antecedentes recibidos y
alertas de plazo. **Todos los reclamos** (`/reclamos`) permite consultar
expedientes de cualquier estado.

#### Rutas de la demostración sin API

| Ruta                            | Vista                                                     |
| ------------------------------- | --------------------------------------------------------- |
| `/login`                        | Acceso; el perfil sale de la cuenta (ver credenciales)    |
| `/portal`                       | Portal del consumidor: registrar y seguir sus reclamos    |
| `/supervisor`                   | Inicio del supervisor: KPI en formas y tareas del día     |
| `/supervisor/bandeja`           | Revisar ingresos: asignar, pedir antecedentes o anular    |
| `/supervisor/equipo`            | Carga por funcionario (KPI 5) y reasignación              |
| `/supervisor/indicadores`       | Los seis KPI                                              |
| `/supervisor/usuarios`          | Administrar usuarios internos                             |
| `/supervisor/configuracion`     | Plazo, aviso de vencimiento, estados y catálogos          |
| `/reclamos`                     | Listado de reclamos                                       |
| `/reclamos/:reclamoId`          | Ficha e historial; por ejemplo, `/reclamos/R-2026-004812` |
| `/funcionario`                  | Mis casos: prioridades, plazos y etapas                   |
| `/funcionario/casos/:reclamoId` | Gestión del caso guiada por el próximo paso               |
| `/funcionario/cerrados`         | Cierres del mes de la funcionaria (KPI 1 y 3)             |

Las rutas anteriores `/dashboard`, `/indicadores`, `/asignaciones` y
`/configuracion` redirigen a sus equivalentes del supervisor, y
`/reclamos/nuevo` a la Bandeja: los reclamos se ingresan desde el portal. Las
acciones sobre reclamos se comparten entre perfiles mientras no se recargue la
página; las credenciales de demo están en
[docs/architecture.md](docs/architecture.md).

### Capturas de los mockups para la presentación

Abrir las rutas de la tabla en una ventana de 1280 × 720 px o mayor. Las fechas
de corte siguen el día actual; los plazos se guardan en días relativos. El caso
de ejemplo completo es `R-2026-004812` (vence hoy): en
`/funcionario/casos/R-2026-004812` puede recorrerse el cierre con su diálogo.

Los 342 activos incluyen 294 asignados y 48 sin asignar. Los 28 próximos a vencer
(0–3 días, incluido hoy) y 19 vencidos son subconjuntos de esos activos. Los
listados son extractos identificados como muestras, no todos los casos contados.
El mes tiene 200 cierres: 174 en plazo (87 %) y 26 fuera de plazo; 3.280 días
acumulados de resolución dan un promedio de 16,4 días. Se excluyen anulados.
Estos valores describen el prototipo y no el desempeño real de SERNAC.

La vista Indicadores de la demo sigue mostrando las cifras del mockup.
Para el análisis conectado a PostgreSQL usa [el proyecto de Power BI](analytics/README.md).

Los tokens de la propuesta de sistema de diseño están en `src/styles/global.css` y los componentes
compartidos iniciales son `Glass` (`components/ui/`) y `Backdrop`
(`components/layout/`); la propuesta aún debe confirmarla el equipo.
El fondo usa formas estáticas en CSS, sin WebGL. Los paneles principales tienen
desenfoque de 12 px; controles y etiquetas usan fondos translúcidos sin desenfoque.
Cifras y gráficos se muestran completos al cargar. Solo las interacciones tienen
transiciones breves, respetando la preferencia de movimiento reducido.
Las variables `VITE_*` son públicas: nunca guardar secretos en el frontend.

### 4. Backend — en otra terminal, desde la raíz

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

En Windows usa `py -3 -m venv .venv` y activa el entorno con
`.venv\Scripts\Activate.ps1` en PowerShell. Comprueba que tu Python esté en el
rango indicado antes de crear el entorno.

Comprueba [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health): debe
responder `{"status":"ok"}`. La documentación automática está en
[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).
`/health` comprueba el servidor, sin consultar la base de datos.

Por defecto la API arranca en memoria. Para probar el flujo con datos ficticios,
configura `CARGAR_DATOS_DEMO=true` y una `CONTRASENA_DEMO` propia
de al menos 16 caracteres en `backend/.env`. En `/docs`, inicia sesión con
`supervisor@reclamos.test`, copia el `access_token` y pégalo en **Authorize**.
Los demás usuarios, endpoints y reglas de plazo están en
[docs/api/README.md](docs/api/README.md).

Si se omite `JWT_SECRET`, el backend genera una clave por proceso y las sesiones
se invalidan al reiniciar. Para conservarlas o usar varios procesos, configura
una clave propia de al menos 32 caracteres en `backend/.env`.

#### Usar PostgreSQL para conservar los datos

Con PostgreSQL iniciado según la sección 2, define `DATABASE_URL` y
`ALMACENAMIENTO=sql` en `backend/.env`. Aplica las migraciones desde `backend/`,
con el entorno virtual activo, antes de iniciar Uvicorn:

```bash
python -m alembic upgrade head
python -m alembic check
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Para probar en una base local vacía, habilita la carga de ejemplo antes del
primer inicio. La carga SQL solo inserta estas cuentas y reclamos cuando
la tabla de usuarios está vacía. Los reinicios conservan las cuentas, los
reclamos y su seguimiento; mantén también `JWT_SECRET` si quieres conservar
las sesiones. Para cargar la muestra académica reproducible en SQL, sigue
[los pasos de preparación de la defensa](docs/defensa.md).

### 5. Verificaciones locales

Desde `frontend/`:

```bash
npm run check
npm run build
```

`check` verifica TypeScript, ESLint, el formato y la coherencia de las cifras
ficticias de los seis KPI. Para aplicar formato:
`npm run format`. Para revisar la compilación local: `npm run preview`.

Desde `backend/`, con el entorno virtual activo:

```bash
python -m ruff check .
python -m ruff format --check .
python -m unittest discover -s tests -v
python -m alembic heads
python -m scripts.exportar_openapi
```

`exportar_openapi` actualiza `docs/api/openapi.json`; ejecutarlo al cambiar
endpoints o esquemas e incluir el archivo en el pull request.

`heads` lista las revisiones disponibles. Al cambiar el modelo de datos,
agrega y revisa la migración correspondiente y ejecuta `alembic check` contra
una base migrada. Las pruebas de PostgreSQL se habilitan con
`TEST_DATABASE_URL` en el entorno. Usa una base local de pruebas y una
cuenta con permisos para crear esquemas. Cada prueba crea y elimina su propio
esquema. Con esa variable configurada, desde `backend/`:

```bash
python -m unittest discover -s tests -p 'test_persistencia_postgres.py' -v
```

## Cómo trabajar con ramas

Trabajamos con una rama por tarea y pull requests hacia `main`. `main` debe
mantenerse funcionando para que todos puedan partir de la misma base y mostrar
los avances del proyecto.

Usar nombres cortos, en minúsculas, sin espacios ni tildes y separados por guiones:

| Prefijo  | Para qué se usa                       | Ejemplo                    |
| -------- | ------------------------------------- | -------------------------- |
| `feat/`  | Agregar una funcionalidad o una vista | `feat/mockup-login`        |
| `fix/`   | Corregir un error                     | `fix/ruta-detalle-reclamo` |
| `docs/`  | Cambiar documentación                 | `docs/guia-instalacion`    |
| `chore/` | Ajustar configuración o dependencias  | `chore/estructura-inicial` |

Para comenzar una tarea, desde la raíz y con el trabajo anterior guardado en su rama:

```bash
git switch main
git pull --ff-only
git switch -c feat/mockup-login
```

Cada integrante crea ramas para sus tareas. Por ejemplo, Gael puede trabajar en
`feat/mockup-login` y Marianela en `feat/mockup-listado-reclamos`. Acordar antes
qué archivos compartidos necesita modificar cada uno.

Al terminar, ejecutar las verificaciones correspondientes, revisar los cambios,
hacer commit en esa rama y subirla. Para el ejemplo anterior:

```bash
git push -u origin feat/mockup-login
```

Si otra persona se suma a la misma tarea y acuerdan compartir su rama, después
de que esté publicada puede obtenerla desde la raíz del repositorio así:

```bash
git fetch origin
git switch --track origin/feat/nombre-de-la-tarea
```

Luego sigue los pasos de instalación y ejecución de esta guía. Antes de subir
cambios, integrar los commits recientes de la rama con `git pull --ff-only` y
coordinar el trabajo sobre los archivos compartidos.

En GitHub, abrir un pull request desde esa rama hacia `main`, completar la
plantilla y pedir revisión a otro integrante. Fusionar cuando esté revisado y
las verificaciones pasen; después eliminar la rama desde GitHub.

Mantener las tareas pequeñas e integrarlas con frecuencia ayuda a reducir
conflictos. Las reglas y los pasos para actualizar una rama están en
[docs/conventions.md](docs/conventions.md). Este flujo se basa en
[GitHub flow](https://docs.github.com/es/get-started/using-github/github-flow).

## Estado actual del desarrollo

La interfaz conectada permite registrar y seguir los casos desde el portal,
revisar y asignar como supervisor, gestionar y cerrar como funcionario, y
administrar cuentas internas. La API conserva autenticación JWT, permisos y
repositorios en memoria o PostgreSQL. El [contrato API](docs/api/README.md) y la
[arquitectura](docs/architecture.md) describen el alcance del flujo. Las
[definiciones de Power BI](analytics/README.md) se ejecutan localmente mediante
una cuenta PostgreSQL de solo lectura.

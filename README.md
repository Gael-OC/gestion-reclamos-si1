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
- Analítica: proyecto Power BI en modo Importar con tres vistas PostgreSQL de solo lectura (`analitica.reclamos_operacionales`, `periodos` y `reclamos_historicos`).

Las dependencias están fijadas en `frontend/package-lock.json` y
`backend/requirements.txt`. La arquitectura se explica en
[docs/architecture.md](docs/architecture.md). Qué hace cada sistema y cómo cada actividad del proceso llega a los KPI de Power BI está en [docs/trazabilidad-kpi.md](docs/trazabilidad-kpi.md).

## Estructura general del repositorio

```text
frontend/    Aplicación React, rutas provisionales, estilos y componentes
backend/     API REST (login, reclamos, asignaciones, seguimiento y plazos), Alembic y scripts SQL (backend/sql)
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

El frontend siempre trabaja con la API: no tiene datos de muestra propios. Inicia
primero el backend (sección 4) y luego Vite:

```bash
cd frontend
npm ci
npm run dev
```

Abre [http://127.0.0.1:5173](http://127.0.0.1:5173). En desarrollo, Vite redirige
`/api/v1` a `http://127.0.0.1:8000`, así que no hace falta configurar nada más.
Para otra ubicación del backend, define `VITE_API_URL` con la URL completa
terminada en `/api/v1` y agrega el origen del frontend a `CORS_ORIGINS`. Las
variables `VITE_*` son públicas: nunca guardes secretos en el frontend.

Si el puerto 5173 está ocupado, usa `npm run dev -- --port 5174` y abre
[http://127.0.0.1:5174](http://127.0.0.1:5174).

Para la defensa con la base de AWS, los botones **Acceso de demostración** se
activan con `VITE_PERFILES_DEMO=true`; el paso a paso está en
[el guion de defensa](docs/defensa.md).

#### Rutas por perfil

| Perfil      | Ruta                            | Vista                                                  |
| ----------- | ------------------------------- | ------------------------------------------------------ |
| Todos       | `/login`, `/registro`           | Acceso y creación de cuenta de consumidor              |
| Consumidor  | `/portal`                       | Dónde están sus reclamos y solicitudes pendientes      |
| Consumidor  | `/portal/reclamos/nuevo`        | Registrar un reclamo (folio y fecha límite de la API)  |
| Consumidor  | `/portal/reclamos/:folio`       | Seguimiento, resultado y aporte de antecedentes        |
| Supervisión | `/supervisor`                   | Pendientes, plazos en riesgo y tareas del día          |
| Supervisión | `/supervisor/bandeja`           | Revisar ingresos: asignar, pedir antecedentes o anular |
| Supervisión | `/supervisor/equipo`            | Carga por funcionario y reasignación                   |
| Supervisión | `/reclamos`, `/reclamos/:folio` | Listado con filtros y ficha con historial              |
| Supervisión | `/supervisor/usuarios`          | Altas, perfiles y acceso de cuentas internas           |
| Funcionario | `/funcionario`                  | Mis casos por plazo, con el paso que sigue             |
| Funcionario | `/funcionario/casos/:folio`     | Gestión guiada: analizar, pedir a la empresa, cerrar   |
| Funcionario | `/funcionario/cerrados`         | Registro de sus cierres, caso por caso                 |

El supervisor también administra las cuentas internas. La web es el sistema
transaccional: registra las actividades del proceso y muestra solo lo necesario
para actuar sobre cada caso. Los seis KPI se calculan en
[el informe de Power BI](analytics/README.md) a partir de esos registros.

Las vistas están diseñadas para escritorio: en pantallas de 1100 × 700 px o más
caben en la ventana y las listas largas se desplazan dentro de su isla. La
tipografía parte de 13 px y crece un 10 %, 20 % o 50 % desde 1500, 1800 y
2400 px de ancho. Los tokens del sistema de diseño están en
`src/styles/global.css`; el fondo usa formas estáticas en CSS, sin WebGL, y las
transiciones respetan la preferencia de movimiento reducido.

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

`check` verifica TypeScript, ESLint, el formato y la lógica de la interfaz
(traducción de respuestas de la API, filtros, validación del formulario y pasos
del funcionario). Para aplicar formato:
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

La interfaz (una sola, conectada a la API para los tres perfiles: consumidor, supervisor y funcionario) permite
registrar y seguir los casos desde el portal, revisar, asignar y reasignar como
supervisor, gestionar y cerrar como funcionario, y administrar cuentas internas. La API conserva autenticación JWT, permisos y
repositorios en memoria o PostgreSQL. El [contrato API](docs/api/README.md) y la
[arquitectura](docs/architecture.md) describen el alcance del flujo. Las
[definiciones de Power BI](analytics/README.md) se ejecutan localmente mediante
una cuenta PostgreSQL de solo lectura.

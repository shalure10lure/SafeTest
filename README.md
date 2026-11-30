# SafeTest

Plataforma web de evaluaciones académicas. El docente arma y publica evaluaciones (con apoyo de IA para generar y corregir preguntas) y el estudiante las rinde y consulta sus resultados.

## Roles

| Rol | Qué hace |
|---|---|
| **Docente** | Gestiona periodos, materias, paralelos, banco de preguntas, evaluaciones, corrección, resultados y estadísticas |
| **Estudiante** | Acepta invitaciones a paralelos, rinde evaluaciones y revisa sus resultados e historial |

No existe un rol de administrador. Un mismo correo no puede ser docente y estudiante a la vez.

## Tecnologías

- **Frontend:** Next.js, React, Tailwind CSS, Vitest
- **Backend:** NestJS, TypeScript, TypeORM, Jest
- **Base de datos:** PostgreSQL
- **Almacenamiento:** MinIO (vía Docker)
- **Autenticación:** JWT, argon2 e inicio de sesión con Google
- **IA:** Gemini (generación y corrección asistida)

## Estructura del proyecto

```text
SafeTest/
├── docker-compose.yml        # PostgreSQL y MinIO
├── backend/safetest-api/     # API REST (NestJS)
└── frontend/                 # Aplicación web (Next.js)
```

Cada carpeta tiene su propio README con más detalle.

## Requisitos

- Node.js y npm
- Docker Desktop
- Git

## Instalación

### 1. Clonar el repositorio

```bash
git clone <URL-DEL-REPOSITORIO>
cd SafeTest
```

### 2. Levantar la base de datos

```bash
docker compose up -d
docker compose ps
```

PostgreSQL queda en `localhost:5433` (base `safetest`, usuario `postgres`, contraseña `postgres`).

### 3. Configurar y ejecutar el backend

```bash
cd backend/safetest-api
npm install
```

Crear `backend/safetest-api/.env` (tomando como base `.env.example`):

```env
PORT=3001

DB_HOST=localhost
DB_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=safetest

FRONTEND_URL=http://localhost:3000

IA_PROVIDER=gemini
GEMINI_API_KEY=
```

> El archivo `.env` no se sube al repositorio. Para pruebas sin consumir la API de Gemini se puede usar `IA_PROVIDER=fake`.

Ejecutar migraciones y arrancar:

```bash
npm run migration:run
npm run start:dev
```

La API queda en `http://localhost:3001`.

### 4. Ejecutar el frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

La aplicación queda en `http://localhost:3000`. Si la API está en otra dirección, definir `NEXT_PUBLIC_API_URL` en `frontend/.env.local`.

## Primeros pasos

1. Abrir `http://localhost:3000` y entrar a **Registrarse**.
2. Elegir el rol (Docente o Estudiante) y completar el formulario.
3. El sistema inicia sesión y lleva al panel del rol: `/docente` o `/estudiante`.

### Datos de prueba (opcional)

Con un docente registrado como `a.rivas@univ.edu`:

```bash
cd backend/safetest-api
npm run seed:asignacion
```

Crea la materia *Matemáticas I*, el periodo *2027-I*, los paralelos A y B y 7 estudiantes de prueba con la contraseña `Estudiante123!`.

## Scripts útiles

| Carpeta | Comando | Descripción |
|---|---|---|
| backend | `npm run start:dev` | Servidor en modo desarrollo |
| backend | `npm run build` | Compila el proyecto |
| backend | `npm test` | Pruebas con Jest |
| backend | `npm run lint` | Revisión con oxlint |
| backend | `npm run migration:run` / `migration:revert` | Aplica o revierte migraciones |
| frontend | `npm run dev` | Servidor en modo desarrollo |
| frontend | `npm run build` | Compila para producción |
| frontend | `npm test` | Pruebas con Vitest |
| frontend | `npm run lint` | Revisión con ESLint |

## Flujo de trabajo

- Cada historia de usuario se desarrolla en su propia rama (por ejemplo `feat/hu-13-crear-evaluacion`).
- Los componentes compartidos (Sidebar, Topbar) se reutilizan para evitar conflictos entre integrantes.
- Los archivos de Postman y los `.env` se mantienen locales.

## Equipo

Proyecto desarrollado por estudiantes de Ingeniería de Sistemas, UCB Cochabamba.

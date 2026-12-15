# 💈 ShearGrid — Plataforma SaaS Multi-Tenant de Agendamiento y Gestión de Negocios

![Node.js](https://img.shields.io/badge/Node.js-20%2B%20%7C%20Docker%2022-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase%20%2B%20RLS-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker%20Compose-Full--Stack-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Multi--Services-000000?style=for-the-badge&logo=vercel&logoColor=white)

**ShearGrid** es una plataforma SaaS **Multi-Tenant** diseñada para la administración integral, gestión de franquicias/sedes, control financiero, flujo de caja, reparto de ingresos y agendamiento automatizado de citas para **barberías, salones de belleza, spas, centros de estética y negocios de bienestar**.

Cuenta con aislamiento estricto de datos por tenant mediante **Row-Level Security (RLS)** en PostgreSQL, control de acceso basado en roles y permisos granulares (**RBAC dinámico**), sincronización bidireccional con **Google Calendar (OAuth 2.0)**, notificaciones transaccionales por correo electrónico con diseño tipo ticket y un entorno **Docker Compose Full-Stack** con recarga en vivo (Hot-Reload).

---

## 📑 Tabla de Contenidos

1. [Arquitectura General](#-arquitectura-general)
2. [Características y Módulos Principales](#-características-y-módulos-principales)
3. [Stack Tecnológico](#-stack-tecnológico)
4. [Estructura del Monorepo](#-estructura-del-monorepo)
5. [Base de Datos y Migraciones](#-base-de-datos-y-migraciones)
6. [Referencia de la API REST](#-referencia-de-la-api-rest)
7. [Mapa de Rutas del Frontend](#-mapa-de-rutas-del-frontend)
8. [Instalación y Configuración Local](#-instalación-y-configuración-local)
9. [Ejecución del Proyecto (Nativo y Docker)](#-ejecución-del-proyecto)
10. [Scripts Disponibles y Pruebas](#-scripts-disponibles-y-pruebas)
11. [Despliegue en Producción (Vercel)](#-despliegue-en-producción-vercel)
12. [Seguridad y Buenas Prácticas](#-seguridad-y-buenas-prácticas)
13. [Solución de Problemas Frecuentes](#-solución-de-problemas-frecuentes)
14. [Autores](#-autores)

---

## 🏗️ Arquitectura General

```mermaid
flowchart LR
    subgraph Cliente["Navegador / Clientes"]
        LP["Landing Pública<br/>/inicio/index.html"]
        PB["Portal de Reservas<br/>/:slug y /:slug/reservar"]
        APP["Panel Administrativo<br/>React 18 + Vite (:3000)"]
    end

    subgraph Backend["API RESTful - Express + TypeScript (:3001)"]
        SEC["Seguridad<br/>Helmet · CORS · Rate Limit · Zod"]
        AUTH["Auth & Contexto<br/>JWT · Tenant Context · RBAC"]
        CORE["Módulos Core<br/>Citas · Caja · Sedes · Servicios · Seguridad"]
        UP["Archivos Estáticos<br/>/uploads (logos, banners, servicios)"]
    end

    subgraph Persistencia["Base de Datos"]
        PG[("PostgreSQL / Supabase<br/>Pooler :6543 / Direct :5432<br/>Row-Level Security")]
    end

    subgraph Integraciones["Servicios Externos"]
        GCAL["Google Calendar API<br/>OAuth 2.0 por Profesional"]
        SMTP["Nodemailer / SMTP<br/>Correos Ticket + Tokens"]
        WA["WhatsApp<br/>Enlaces de contacto y recordatorios"]
    end

    LP --> APP
    PB --> SEC
    APP --> SEC
    SEC --> AUTH --> CORE
    CORE --> PG
    CORE --> UP
    CORE --> GCAL
    CORE --> SMTP
    APP --> WA
```

---

## 🚀 Características y Módulos Principales

### 🌐 1. Portal Público de Agendamiento (`/:slug` y `/:slug/reservar`)
- **Enlace único por negocio:** Cada comercio posee su propia página pública y flujo de reserva mediante slug dinámico (ej. `/urban-fade` y `/urban-fade/reservar`).
- **Landing page comercial:** Página de presentación estática en `/inicio/index.html` junto con páginas legales (`/privacy`, `/terms`) listas para la pantalla de consentimiento de Google OAuth.
- **Soporte Multi-Sede:** Los clientes pueden consultar las sucursales activas (`/:slug/sedes`) y elegir sede antes de agendar.
- **Catálogo interactivo:** Servicios agrupados por categorías, con duración, precio referencial e imágenes.
- **Motor de disponibilidad anti-solapes:** Calcula bloques libres en tiempo real cruzando horarios semanales, citas existentes y bloqueos puntuales, respaldado por restricción de no-solapamiento a nivel de base de datos.
- **Confirmación por correo electrónico tipo ticket:** Envío automático vía SMTP/Nodemailer con enlaces seguros (`/confirmar/:token`) respaldados por tokens UUID.
- **Integración con WhatsApp:** Utilidades para generar mensajes directos de confirmación y seguimiento con clientes.

### 🎨 2. Adaptabilidad Multi-Rubro
ShearGrid adapta automáticamente la terminología de la interfaz (negocio, especialista, placeholders de servicios y categorías) según el rubro configurado por cada tenant:
- **Barbería y Cuidado Masculino** (`BARBERIA`)
- **Salón de Belleza y Peluquería** (`SALON`)
- **Spa y Centro de Bienestar** (`SPA`)
- **Centro de Estética y Cosmética** (`ESTETICA`)
- **Belleza, Bienestar y Servicios General** (`GENERAL`)

### 🏢 3. Gestión de Franquicias y Multi-Sede
- Creación y edición de múltiples sucursales por negocio (`/negocio/franquicia`).
- Carga de logotipo, banner corporativo e imágenes por sede y servicio (`/uploads`).
- Asignación de personal a sedes específicas y consulta pública de sedes activas.

### 💰 4. Módulo de Finanzas: Flujo de Caja y Reparto de Ingresos
- **Caja (`/caja`):** Registro de ingresos y egresos, listado de transacciones y resumen diario consolidado.
- **Reparto de Ingresos (`/caja/reparto` / `/finanzas/reparto`):** Cálculo de comisiones y distribución porcentual entre negocio y profesionales.
- **Reportes exportables en PDF:** Generación de reportes y comprobantes en el cliente con `jsPDF` y `jspdf-autotable`.

### 📅 5. Sincronización con Google Calendar (OAuth 2.0)
- **Vinculación individual:** Cada profesional puede conectar su cuenta personal de Google Calendar desde el panel.
- **Eventos automáticos:** Las citas confirmadas se sincronizan con fecha, hora, cliente, servicio y notas.
- **Renovación transparente:** Almacenamiento persistente de `google_refresh_token` y validación con `state` firmado en el callback OAuth.

### 👥 6. Paneles de Control y RBAC Dinámico
Sistema de permisos configurable desde base de datos (`roles`, `modulos`, `opciones`, `roles_opcion_permisos`):
- **`SUPERADMIN` (Plataforma Global):** Administración de tenants (`/admin/barberias`), sedes por tenant, usuarios globales (`/admin/usuarios`), roles, módulos y matriz de permisos (`/admin/roles`).
- **`ADMIN` / `OWNER` (Dueño / Administrador):** Dashboard con ingresos y citas consolidadas de la sucursal, catálogo de servicios y categorías, personal, horarios globales, bloqueos, caja, reparto de ingresos y configuración de franquicia/perfil.
- **`BARBER` (Especialista / Profesional):** Vista aislada con sus propias citas e ingresos, vinculación con Google Calendar, gestión autónoma de horario semanal (`/mi-horario`) y registro de bloqueos puntuales (`/negocio/bloqueos`).

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Node.js (v20+ / Docker Node 22 Alpine), Express 4.21, TypeScript 5.7, Zod 4, Multer, Helmet, CORS, Express-Rate-Limit, esbuild, `tsx` |
| **Base de Datos** | PostgreSQL (Supabase Transaction Pooler `:6543` & Direct `:5432`), driver `pg` con Pool optimizado (local y serverless) |
| **Frontend** | React 18.3, TypeScript 5.7, Vite 6.0, React Router DOM v6, Lucide React, `jsPDF` + `jspdf-autotable` |
| **Seguridad** | JWT (`jsonwebtoken`) con secreto obligatorio ≥ 32 caracteres, `bcryptjs`, Row-Level Security (RLS), validación de esquemas Zod |
| **Integraciones** | Google Calendar API (`googleapis`), Nodemailer (SMTP), enlaces WhatsApp |
| **DevOps / Deploy** | Docker, Docker Compose (Full-Stack Hot-Reload), Vercel Multi-Services |

---

## 📂 Estructura del Monorepo

```text
ShearGrid/
├── api/                                # Entrypoint Serverless (compatibilidad Vercel)
│   └── index.ts
├── backend/                            # API RESTful (Node.js + Express + TypeScript)
│   ├── api/
│   │   └── index.ts                    # Handler serverless del servicio backend
│   ├── scripts/
│   │   └── stress-and-franchise-test.ts
│   ├── src/
│   │   ├── config/                     # Pool PostgreSQL (db.ts) y validación estricta (env.ts)
│   │   ├── controllers/                # Controladores (auth, admin, barbero, caja, citas, dashboard, negocio, public, sede, seguridad, servicio, etc.)
│   │   ├── database/                   # schema.sql, initDb.ts, migrate.ts, resetAndSeedClean.ts, seed_rbac_superadmin.sql
│   │   ├── middlewares/                # JWT, TenantContext, RBAC, Multer uploads, Helmet/CORS/RateLimit, Zod validation
│   │   ├── models/                     # Consultas parametrizadas (admin, caja, cita, modulo, negocio, sede, seguridad, servicio)
│   │   ├── routes/                     # Definición modular de endpoints Express
│   │   ├── scripts/                    # Utilidades CLI (resetPassword.ts, insert_modulo_caja.ts)
│   │   ├── services/                   # agenda.service, auth.service, email.service, googleCalendar.service, sessionUser.service
│   │   ├── types/                      # Tipos e interfaces TypeScript
│   │   ├── utils/                      # Hash de contraseñas, JWT y helpers de roles
│   │   ├── app.ts                      # Configuración de Express, middlewares y montaje de rutas
│   │   └── server.ts                   # Servidor HTTP local con Graceful Shutdown
│   ├── tests/
│   │   └── multiTenantIsolation.test.ts # Pruebas de aislamiento Multi-Tenant
│   ├── uploads/                        # Almacenamiento local de logos, banners y fotos de servicios
│   ├── Dockerfile                      # Imagen Node 22 Alpine para backend con tsx watch
│   ├── .dockerignore
│   ├── vercel.json
│   └── package.json
├── database/                           # Migraciones SQL y scripts de endurecimiento RLS
│   ├── migrations/
│   │   ├── 20261109_add_google_oauth_to_usuarios.sql
│   │   ├── 20261109_enable_rls_categorias_servicio.sql
│   │   ├── 20261112_citas_sin_solapes.sql
│   │   └── 20261119_rls_policies_and_storage_hardening.sql
│   └── scripts/
│       ├── apply_optimized_rls.js
│       ├── check_rls_policies.js
│       └── setup_reparto_opcion.js
├── frontend/                           # SPA en React 18 + TypeScript + Vite
│   ├── public/
│   │   └── inicio/                     # Landing page estática (/inicio/index.html)
│   ├── src/
│   │   ├── components/                 # DataTable, Modal, SearchableSelect, ServiceImageUploader, RegistrarMiBarberiaModal
│   │   ├── context/                    # AuthContext (sesión JWT y permisos)
│   │   ├── hooks/                      # Hooks personalizados
│   │   ├── layouts/                    # Layouts de aplicación
│   │   ├── pages/                      # Vistas (Dashboard, Agenda, Caja, Reparto, Servicios, Categorías, Franquicia, Personal, Horarios, Bloqueos, Admin*, PublicBooking, BookingFlow, PublicConfirm, Legales)
│   │   ├── router/                     # Exportación del enrutador
│   │   ├── services/                   # Cliente HTTP (api.ts) con inyección de token
│   │   ├── types/                      # Tipos de dominio compartidos
│   │   ├── utils/                      # rubro.ts, whatsapp.ts, fecha.ts, roles.ts
│   │   ├── AppRouter.tsx               # Definición completa de rutas públicas y protegidas
│   │   └── DashboardLayout.tsx         # Shell principal con navegación dinámica por RBAC
│   ├── Dockerfile                      # Imagen Node 22 Alpine para frontend con Vite HMR
│   ├── vercel.json
│   ├── vite.config.ts
│   └── package.json
├── docker-compose.yml                  # Orquestación Full-Stack (backend :3001 + frontend :3000)
├── vercel.json                         # Configuración Multi-Services para despliegue unificado
├── tsconfig.json                       # Configuración base de TypeScript
└── package.json                        # Workspaces de npm y scripts raíz
```

---

## 🗄️ Base de Datos y Migraciones

El esquema relacional base se encuentra en [`backend/src/database/schema.sql`](./backend/src/database/schema.sql) y utiliza PostgreSQL con extensión `pgcrypto` (UUIDs).

### Entidades principales
| Dominio | Tablas |
| :--- | :--- |
| **Multi-Tenant y Sedes** | `tenants`, `sedes` |
| **Seguridad y RBAC** | `roles`, `modulos`, `opciones`, `roles_modulos`, `roles_opcion`, `roles_opcion_permisos`, `usuarios` |
| **Catálogo** | `categorias_servicio`, `servicios` |
| **Agenda y Operación** | `horarios_barbero`, `citas` (con restricción anti-solapes) |
| **Finanzas** | `transacciones_caja` |

### Migraciones y Scripts de Base de Datos
```bash
# Inicializar esquema base desde backend/
npm --prefix backend run db:init

# Ejecutar migraciones
npm --prefix backend run db:migrate

# Reiniciar y poblar con semilla limpia (solo desarrollo)
npm --prefix backend run db:reset-clean

# Verificar / aplicar políticas RLS optimizadas
node database/scripts/check_rls_policies.js
node database/scripts/apply_optimized_rls.js
```

Las migraciones incrementales SQL en [`database/migrations/`](./database/migrations/) incluyen:
- `20261109_add_google_oauth_to_usuarios.sql`: Campos de tokens OAuth 2.0 por usuario.
- `20261109_enable_rls_categorias_servicio.sql`: Activación de RLS para categorías de servicio.
- `20261112_citas_sin_solapes.sql`: Restricción a nivel de base de datos para impedir citas solapadas.
- `20261119_rls_policies_and_storage_hardening.sql`: Endurecimiento de políticas RLS y almacenamiento.

---

## 📡 Referencia de la API REST

Base URL local: `http://localhost:3001` (prefijo principal `/api/v1`).

| Módulo | Prefijo | Endpoints principales | Acceso |
| :--- | :--- | :--- | :--- |
| **Health Check** | `/health`, `/api/health`, `/api/v1/health` | `GET /health` | Público |
| **Autenticación y OAuth** | `/api/v1/auth` *(alias `/auth`, `/api/auth`)* | `POST /login`, `GET /verify/:id`, `GET /google/url`, `GET /google/callback` | Público / JWT |
| **Portal Público** | `/api/v1/public` | `GET /:slug`, `GET /:slug/sedes`, `GET /:slug/disponibilidad`, `POST /:slug/reservar`, `GET /confirmar/:token` | Público (Rate-limited + Zod) |
| **Dashboard y Finanzas** | `/api/v1/dashboard` *(alias `/api/v1/finanzas`)* | `GET /`, `GET /resumen`, `GET /balance` | JWT + Tenant |
| **Agenda y Citas** | `/api/v1/citas` | `GET /`, `POST /`, `PATCH /:id/estado`, `DELETE /:id` | JWT + `MOD_AGENDA` |
| **Barberos / Especialistas** | `/api/v1/barberos` | `GET /`, `GET /:id/disponibilidad`, `POST /:id/bloqueo` | JWT / Público (disponibilidad) |
| **Servicios** | `/api/v1/servicios` | `GET /`, `POST /`, `POST /imagen`, `PUT /:id`, `DELETE /:id` | JWT + `MOD_SERVICIOS` |
| **Categorías de Servicio** | `/api/v1/categorias-servicio` | `GET /`, `POST /`, `PATCH /:id/estado` | JWT + `MOD_SERVICIOS` |
| **Negocio y Sedes** | `/api/v1/negocio` *(alias `/api/v1/negocios`)* | `GET /`, `PUT /`, `POST /registrar-barberia`, `POST /logo`, `POST /banner`, `POST /horarios`, `DELETE /horarios/:id`, `GET/POST/PUT /sedes`, `POST /sedes/:id/personal` | JWT + `MOD_NEGOCIO` |
| **Caja** | `/api/v1/caja` | `GET /transacciones`, `POST /transacciones`, `GET /resumen` | JWT (`SUPERADMIN`, `ADMIN`, `OWNER`, `BARBER`) |
| **Módulos** | `/api/v1/modulos` | `GET /` | JWT |
| **Seguridad y RBAC** | `/api/v1/seguridad` | CRUD `/usuarios`, `/roles`, `/permisos`, `/opciones`, `/modulos` y asignaciones masivas | JWT (`OWNER`/`ADMIN` para usuarios; `SUPERADMIN` global) |
| **Superadmin** | `/api/v1/admin` | CRUD `/tenants`, `/tenants/:id/estado`, `/tenants/:id/logo`, `/tenants/:id/banner`, `/tenants/:id/sedes` | JWT (`SUPERADMIN`) |

---

## 🗺️ Mapa de Rutas del Frontend

### Rutas Públicas
- `/` o `/inicio`: Redirige a la landing estática (`/inicio/index.html`)
- `/login`: Inicio de sesión
- `/privacy` / `/privacidad` y `/terms` / `/terminos`: Políticas de privacidad y términos de uso
- `/:slug`: Perfil público del negocio
- `/:slug/reservar`: Flujo interactivo de agendamiento
- `/confirmar/:token` *(alias `/reservas/confirmar/:token`, `/confirmar-cita/:token`)*: Confirmación de cita por token

### Rutas Protegidas (requieren sesión activa)
- `/dashboard`: Panel principal con métricas según rol
- `/agenda` y `/agenda/nueva`: Gestión de citas
- `/servicios`, `/servicios/nuevo`, `/servicios/:id/editar`, `/servicios/categorias`: Catálogo
- `/caja` y `/caja/reparto` *(alias `/finanzas/reparto`)*: Flujo de caja y reparto por porcentaje
- `/negocio/perfil`, `/negocio/franquicia`, `/negocio/personal`, `/negocio/horarios`, `/mi-horario`, `/negocio/bloqueos`: Operación y configuración
- `/admin/barberias`, `/admin/usuarios`, `/admin/roles`: Administración global (`SUPERADMIN`)

---

## ⚙️ Instalación y Configuración Local

### 1. Prerrequisitos
- **Node.js** >= `20.0.0` (recomendado v22)
- **npm** >= `10.0.0`
- **Docker** y **Docker Compose** *(recomendado para levantar todo el stack en contenedores)*
- Base de datos **PostgreSQL** (Supabase o instancia local)

### 2. Clonar el Repositorio
```bash
git clone <URL_DEL_REPOSITORIO_SHEARGRID>
cd ShearGrid
```

### 3. Configurar Variables de Entorno
Crea el archivo `backend/.env` (también se admite un `.env` en la raíz del proyecto; `backend/.env` tiene prioridad).

Genera primero una clave criptográfica segura para `JWT_SECRET` (obligatorio ≥ 32 caracteres):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Configura `backend/.env`:
```env
# --- Servidor ---
PORT=3001
NODE_ENV=development

# --- Base de Datos PostgreSQL (Supabase o local) ---
DATABASE_URL="postgresql://postgres.xxx:xxx@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require"
DIRECT_URL="postgresql://postgres:xxx@db.xxx.supabase.co:5432/postgres?sslmode=require"

# --- Autenticación JWT (Obligatorio, mínimo 32 caracteres) ---
JWT_SECRET="pega_aqui_tu_clave_aleatoria_generada_con_crypto"
JWT_EXPIRES_IN="7d"

# --- URLs y CORS ---
FRONTEND_URL="http://localhost:3000"
APP_URL="http://localhost:3000"
CORS_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"

# --- Correo Transaccional SMTP (Opcional en dev, requerido para envío de tickets) ---
EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT=465
EMAIL_SECURE=true
EMAIL_USER="tu-correo@gmail.com"
EMAIL_PASS="tu-contrasena-de-aplicacion-gmail"

# --- Google Calendar OAuth 2.0 (Opcional en dev, requerido para sincronización) ---
GOOGLE_CLIENT_ID="tu-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="tu-google-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3001/auth/google/callback"
```

> **Nota importante:** Al arrancar, [`backend/src/config/env.ts`](./backend/src/config/env.ts) valida que `JWT_SECRET` exista, tenga al menos 32 caracteres y no sea la clave por defecto. Si falta, el backend detendrá su inicio para evitar despliegues inseguros.

### 4. Instalar Dependencias (para ejecución nativa)
Desde la raíz del proyecto:
```bash
npm install
```

---

## 🏃 Ejecución del Proyecto

### Opción A: Docker Compose Full-Stack (Recomendado)

[`docker-compose.yml`](./docker-compose.yml) construye y levanta ambos servicios aislados en la red `sheargrid-network` con **Hot-Reload en tiempo real**:
- **`sheargrid-backend`** → `http://localhost:3001` (`tsx watch`)
- **`sheargrid-frontend`** → `http://localhost:3000` (Vite HMR)

```bash
# Construir imágenes y levantar backend + frontend en segundo plano
docker compose up -d --build

# Ver estado de los contenedores
docker compose ps

# Ver logs en tiempo real de ambos servicios (o solo uno)
docker compose logs -f
docker compose logs -f backend
docker compose logs -f frontend

# Detener y eliminar contenedores (conservando el código local)
docker compose down
```

### Opción B: Desarrollo Local Nativo

En dos terminales separadas desde la raíz del proyecto:
```bash
# Terminal 1: Backend en modo watch (puerto 3001)
npm run dev:backend

# Terminal 2: Frontend con Vite (puerto 3000)
npm run dev:frontend
```

### URLs de Acceso Local
- **Landing Page Pública:** `http://localhost:3000/` (redirige a `/inicio/index.html`)
- **Login / Panel Administrativo:** `http://localhost:3000/login`
- **Portal de Reserva Pública:** `http://localhost:3000/<slug-del-negocio>/reservar`
- **Backend API Health Check:** `http://localhost:3001/health`

---

## 📄 Scripts Disponibles y Pruebas

### Desde la raíz del monorepo
| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo del frontend (`:3000`) |
| `npm run dev:backend` | Inicia el backend en modo watch (`tsx watch`, `:3001`) |
| `npm run dev:frontend` | Inicia el frontend con Vite (`:3000`) |
| `npm run build` / `build:frontend` | Compila TypeScript y genera el bundle de producción del frontend (`frontend/dist`) |
| `npm run build:backend` | Compila TypeScript y empaqueta el backend con `esbuild` (`backend/dist`) |
| `npm run build:all` | Compila backend y frontend secuencialmente |
| `npm run start` | Ejecuta el backend compilado (`backend/dist/server.js`) |

### Desde `backend/` (`npm --prefix backend run <script>`)
| Comando | Descripción |
| :--- | :--- |
| `db:init` | Ejecuta el script de inicialización de tablas |
| `db:migrate` | Ejecuta migraciones pendientes |
| `db:reset-clean` | Reinicia la base de datos y carga datos semilla limpios |
| `user:reset-password` | Utilidad CLI para restablecer la contraseña de un usuario |
| `test:multitenant` | Ejecuta la suite de aislamiento multi-tenant ([`backend/tests/multiTenantIsolation.test.ts`](./backend/tests/multiTenantIsolation.test.ts)) |

---

## ☁️ Despliegue en Producción (Vercel)

El repositorio está preparado para **Vercel Multi-Services** mediante [`vercel.json`](./vercel.json), desplegando el frontend de Vite y la API Express en un único proyecto con enrutamiento automático (`/api/*`, `/auth/*`, `/health` y `/uploads/*` hacia `backend`; el resto hacia `frontend`).

### Pasos de despliegue:
1. Importa el repositorio en [vercel.com](https://vercel.com).
2. Vercel detectará automáticamente la configuración de servicios en [`vercel.json`](./vercel.json).
3. En **Settings → Environment Variables**, configura las siguientes variables:
   - `DATABASE_URL` *(recomendado usar el Transaction Pooler de Supabase en puerto `6543`)*
   - `DIRECT_URL` *(conexión directa puerto `5432` para migraciones)*
   - `JWT_SECRET` *(clave criptográfica ≥ 32 caracteres)*
   - `APP_URL` y `FRONTEND_URL` *(URL pública asignada al despliegue)*
   - `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`, `EMAIL_PASS`
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
4. Ejecuta **Deploy**.

---

## 🛡️ Seguridad y Buenas Prácticas

- **Aislamiento Multi-Tenant (RLS + Contexto):** Todas las rutas protegidas pasan por `authenticateToken` y `tenantContext`, forzando el alcance por `tenant_id` derivado del JWT y reforzado con políticas RLS en PostgreSQL.
- **Validación Estricta de Configuración:** [`backend/src/config/env.ts`](./backend/src/config/env.ts) impide arrancar el servidor si `JWT_SECRET` es débil, ausente o coincide con valores por defecto.
- **Protección contra Fuerza Bruta y DoS:** Rate limiting general (`100 req/min` por IP) y estricto en `/auth/login`, `/public/:slug/reservar` y `/public/confirmar/:token` (`10 req/15 min`), además de límite de payload JSON de `100kb`.
- **Validación de Entrada con Zod:** Esquemas estrictos para parámetros, queries y cuerpos en endpoints públicos y de disponibilidad.
- **Endurecimiento HTTP:** Helmet oculta `X-Powered-By`, aplica cabeceras de seguridad y políticas CORS restrictivas con soporte para previews `.vercel.app`.
- **Integridad de Agenda:** Restricción de no-solapamiento en base de datos para evitar reservas duplicadas concurrentes.

---

## 🔧 Solución de Problemas Frecuentes

| Síntoma | Causa probable | Solución |
| :--- | :--- | :--- |
| `Error: [Config] JWT_SECRET no está definido o es inseguro` | Falta `backend/.env` o `JWT_SECRET` tiene menos de 32 caracteres | Crea `backend/.env` y define un `JWT_SECRET` generado con `crypto.randomBytes(48).toString('hex')` |
| Error de conexión SSL con Supabase | Cadena con `sslmode` conflictivo o firewall | Usa la URL del Transaction Pooler (`:6543`); [`backend/src/config/db.ts`](./backend/src/config/db.ts) normaliza automáticamente los parámetros SSL |
| El puerto `3000` o `3001` está en uso | Otro proceso local o contenedor anterior corriendo | Detén el proceso existente o ejecuta `docker compose down` antes de volver a levantar |
| Los cambios en el código no se reflejan en Docker | File-watching en sistemas de archivos montados | `docker-compose.yml` ya activa `CHOKIDAR_USEPOLLING=true` y `WATCHPACK_POLLING=true`; verifica con `docker compose logs -f` |

---

## 👨‍💻 Autores

Desarrollado por **Sebastian Ruiz Chavarro** y **Sergio Munevar**.

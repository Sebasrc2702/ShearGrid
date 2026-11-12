# 💈 BarberFlow — Plataforma Multi-Tenant SaaS para Barberías y Agendamiento

![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Multi--Service-000000?style=for-the-badge&logo=vercel&logoColor=white)

**BarberFlow** es una plataforma SaaS de alto rendimiento diseñada para la administración integral, control de personal, gestión de turnos y agendamiento automatizado de citas para barberías y cadenas de estética masculina.

Cuenta con una arquitectura **Multi-Tenant estricta** con Row-Level Security (RLS), sincronización bidireccional con **Google Calendar**, notificaciones transaccionales por correo electrónico con diseño ticket de alta gama y paneles de control segmentados según el rol del usuario.

---

## 🚀 Características Principales

### 🌐 1. Portal Público de Agendamiento (`/[slug]/reservar`)
- **Enlace Único por Barbería:** Cada sucursal cuenta con su propia URL amigable basada en slug (ej. `/urban-fade/reservar`).
- **Diseño Limpio y Minimalista:** Interfaz optimizada para móviles y escritorio en paleta azul y blanca sobria.
- **Catálogo Interactivo:** Filtrado en tiempo real por categorías (Cortes, Barba, Combos, Tratamientos) con duraciones y precios referenciales.
- **Selector de Profesional:** Asignación inteligente por barbero específico o selección aleatoria del primer profesional disponible.
- **Motor de Disponibilidad en Tiempo Real:** Detección de solapamientos entre turnos semanales, citas agendadas y bloqueos puntuales.
- **Notificaciones Transaccionales Estilo Ticket:** Despacho automático de confirmaciones preliminares por correo (vía SMTP/Nodemailer) con botones de confirmación y cancelación respaldados por tokens UUID seguros.

### 📅 2. Sincronización Automática con Google Calendar
- **OAuth 2.0 por Barbero:** Cada profesional puede vincular de forma individual su cuenta personal de Google Calendar.
- **Creación de Eventos en Tiempo Real:** Las citas confirmadas se insertan automáticamente en la agenda del barbero con fecha, hora, nombre del cliente, servicio y notas.
- **Persistencia Segura de Tokens:** Renovación transparente de accesos mediante `google_refresh_token` encriptado.

### 👥 3. Paneles de Control por Roles (RBAC Relacional)
- **`SUPERADMIN` (Plataforma Global):**
  - Métrica de barberías registradas, usuarios globales y estado de salud multi-tenant.
  - Alta, suspensión y control general de tenants.
- **`ADMIN` / `OWNER` (Dueño de Sucursal):**
  - Vista panorámica de ingresos estimados del día (suma de todos los barberos).
  - Citas programadas de la sucursal y equipo de profesionales en turno.
  - Administración de catálogo de servicios, categorías y subida de logos/banners.
  - Control global de horarios y agenda completa de la barbería.
- **`BARBER` (Profesional en Turno):**
  - Panel privado aislado: visualiza únicamente sus ingresos personales y sus propias citas del día.
  - Botón directo de vinculación con su Google Calendar personal.
  - Gestión autónoma de horarios semanales y registro de pausas/bloqueos puntuales (almuerzo, citas médicas).

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Node.js (v20+), Express 4, TypeScript, Zod, Multer, Helmet, Cors, Express-Rate-Limit |
| **Base de Datos** | PostgreSQL (Supabase Pooler en puerto `6543` & Direct en `5432`), `pg` Pool |
| **Frontend** | React 18, TypeScript, Vite, React Router v6, Lucide React, jsPDF |
| **Seguridad** | JWT con verificación estricta de 32+ caracteres, PBKDF2 / Bcrypt, RLS |
| **Integraciones** | Google Calendar API (`googleapis`), Nodemailer (SMTP Gmail) |
| **DevOps** | Docker, Docker Compose (Hot-reload), Vercel Multi-Services |

---

## 📂 Estructura del Monorepo

```text
BarberFlow/
├── api/                         # Handler Serverless para Vercel
│   └── index.ts
├── backend/                     # API RESTful en Node.js + Express
│   ├── src/
│   │   ├── config/              # Conexión a DB (Pool) y validación de variables (env.ts)
│   │   ├── controllers/         # Lógica de controladores (auth, citas, barberos, dashboard)
│   │   ├── database/            # Scripts DDL (schema.sql), migraciones y semillas
│   │   ├── middlewares/         # Autenticación JWT, RBAC, Multi-Tenant context, uploads y seguridad
│   │   ├── models/              # Modelos de datos y consultas parametrizadas a PostgreSQL
│   │   ├── routes/              # Definición de rutas Express
│   │   ├── services/            # Servicios de correo, autenticación y Google Calendar
│   │   ├── types/               # Definiciones e interfaces TypeScript
│   │   ├── utils/               # Funciones criptográficas y utilidades
│   │   ├── app.ts               # Configuración central de Express
│   │   └── server.ts            # Entrypoint local con Graceful Shutdown
│   ├── uploads/                 # Directorio de almacenamiento para logos y banners
│   ├── Dockerfile               # Imagen Docker optimizada (Node 20 Alpine)
│   ├── .dockerignore
│   ├── .env.example
│   └── package.json
├── database/                    # Migraciones complementarias SQL
│   └── migrations/
├── frontend/                    # SPA construida con React + Vite
│   ├── src/
│   │   ├── components/          # Componentes reutilizables (DataTable, Modal, SearchableSelect)
│   │   ├── context/             # AuthContext para sesión y permisos del usuario
│   │   ├── pages/               # Vistas principales (Dashboard, Agenda, Horarios, Reserva Pública)
│   │   ├── services/            # Cliente de API con interceptor de autenticación
│   │   └── types/               # Tipos de TypeScript compartidos
│   ├── vercel.json              # Configuración SPA para Vercel
│   └── package.json
├── docker-compose.yml           # Orquestación Docker local con Hot-Reload
├── vercel.json                  # Configuración Multi-Service para despliegue en Vercel
├── tsconfig.json                # Configuración global de TypeScript
└── package.json                 # Configuración de Workspaces de npm
```

---

## ⚙️ Instalación y Configuración Local

### 1. Prerrequisitos
- **Node.js** >= `20.0.0`
- **npm** >= `10.0.0`
- **Docker** y **Docker Compose** *(opcional para ejecución en contenedores)*

### 2. Clonar el Repositorio
```bash
git clone https://github.com/Sebasrc2702/BarberFlow.git
cd BarberFlow
```

### 3. Configurar Variables de Entorno
Copia la plantilla de variables al archivo `.env` dentro de `backend/`:

```bash
cp backend/.env.example backend/.env
```

Genera tu clave criptográfica obligatoria para `JWT_SECRET` (mínimo 32 caracteres):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Pega la clave resultante en tu archivo `backend/.env`:
```env
PORT=3001
NODE_ENV=development

DATABASE_URL="postgresql://postgres.xxx:xxx@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require"
DIRECT_URL="postgresql://postgres:xxx@db.xxx.supabase.co:5432/postgres?sslmode=require"

JWT_SECRET="pega_aqui_tu_clave_aleatoria_generada_con_crypto"
JWT_EXPIRES_IN="7d"

APP_URL="http://localhost:5173"
CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"

EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT=465
EMAIL_SECURE=true
EMAIL_USER="tu-correo@gmail.com"
EMAIL_PASS="tu-contrasena-de-aplicacion-gmail"

GOOGLE_CLIENT_ID="tu-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="tu-google-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3001/auth/google/callback"
```

### 4. Instalar Dependencias
Desde la raíz del proyecto (usando npm workspaces):
```bash
npm install
```

---

## 🏃 Ejecución del Proyecto

### Opción A: Desarrollo Local Nativo

En dos terminales separadas (o usando los scripts de la raíz):

```bash
# Terminal 1: Iniciar el backend en modo vigilante (puerto 3001)
npm run dev:backend

# Terminal 2: Iniciar el frontend con Vite (puerto 5173)
npm run dev:frontend
```

Acceso:
- **Frontend / Panel Administrativo:** `http://localhost:5173`
- **Backend / API Health Check:** `http://localhost:3001/health`
- **Página de Reserva Pública Demo:** `http://localhost:5173/prueba/reservar`

---

### Opción B: Ejecución con Docker Compose

El proyecto incluye un entorno Docker optimizado con **Hot-Reload en vivo** y aislamiento de dependencias:

```bash
# Construir y levantar el contenedor en segundo plano
docker compose up -d --build

# Ver los logs del backend en tiempo real
docker compose logs -f backend

# Detener los contenedores
docker compose down
```

> **Nota técnica:** Gracias a la configuración de puertos y volúmenes de `docker-compose.yml`, el backend escucha en los puertos `3001` y `3000`, y cualquier cambio en el código fuente en tu editor se refleja al instante sin reconstruir la imagen.

---

## ☁️ Despliegue en Producción (Vercel)

El proyecto está configurado para la arquitectura **Vercel Multi-Services**, compilando tanto la SPA de Vite como la API Serverless de Express en un solo despliegue.

### Pasos en Vercel:
1. Conecta tu repositorio de GitHub en [vercel.com](https://vercel.com).
2. Vercel detectará el archivo [`vercel.json`](file:///c:/Users/Sebastian%20Ruiz/Documents/Sebastian/BarberFlow/vercel.json) con los servicios `frontend` y `backend`.
3. Ve a **Settings → Environment Variables** y añade las siguientes variables asignadas a **All Services** (o al servicio `backend`):
   - `DATABASE_URL` *(Asegúrate de usar el Transaction Pooler de Supabase con puerto 6543)*
   - `DIRECT_URL`
   - `JWT_SECRET` *(Tu clave aleatoria de más de 32 caracteres generada con `crypto`)*
   - `APP_URL` *(La URL pública que Vercel le asigne a tu proyecto)*
   - Credenciales SMTP (`EMAIL_USER`, `EMAIL_PASS`, etc.)
   - Credenciales Google Cloud OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`)
4. Haz clic en **Deploy**.

---

## 🛡️ Seguridad y Buenas Prácticas

- **Row-Level Security (RLS):** Las consultas hacia la base de datos fuerzan aislamiento por `tenant_id` derivado del JWT del usuario.
- **Validación Estricta al Arrancar:** [`backend/src/config/env.ts`](file:///c:/Users/Sebastian%20Ruiz/Documents/Sebastian/BarberFlow/backend/src/config/env.ts) aborta el inicio del servidor si `JWT_SECRET` no cumple con la longitud mínima o si utiliza la clave insegura por defecto.
- **Rate Limiting:** Protección contra ataques DoS y fuerza bruta en `/api/v1/auth/login` y en los endpoints públicos de reserva (`/api/v1/public/citas`).
- **Encabezados HTTP Endurecidos:** Helmet oculta firmas de software (`X-Powered-By`), aplica HSTS a 1 año y previene ataques de Clickjacking.
- **Políticas CORS Inteligentes:** Permite orígenes locales autorizados y admite automáticamente cualquier subdominio `.vercel.app` para previews y entornos productivos.

---

## 📄 Scripts Disponibles

Desde la raíz del proyecto:
- `npm run build`: Compila el frontend para producción (`frontend/dist`).
- `npm run build:backend`: Compila el backend de TypeScript con esbuild (`backend/dist`).
- `npm run build:all`: Compila ambos proyectos en secuencia.
- `npm run dev:backend`: Ejecuta el backend local con `tsx watch`.
- `npm run dev:frontend`: Ejecuta el servidor de desarrollo de Vite.

---

## 👨‍💻 Autor y Contribuciones

Desarrollado con dedicación por **Sebastian Ruiz Chavarro** y el equipo de ingeniería de **BarberFlow**.

¿Encontraste un error o quieres sugerir una mejora? Abre un *Issue* o envía un *Pull Request*.


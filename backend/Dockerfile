# ==============================================================================
# Dockerfile - BarberFlow Backend (Node.js 22 + Express + TypeScript)
# Optimizado para desarrollo en equipo, recarga en tiempo real y sin avisos EBADENGINE
# ==============================================================================
FROM node:22-alpine

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Instalar dependencias del sistema mínimas necesarias
RUN apk add --no-cache libc6-compat

# Copiar archivos de definición de dependencias primero para aprovechar la caché de capas de Docker
COPY package*.json ./

# Instalar dependencias (incluyendo devDependencies para tsx y desarrollo en caliente)
RUN npm install

# Copiar el resto del código fuente del backend
COPY . .

# Asegurar que existan los directorios de subidas para el mapeo de volúmenes
RUN mkdir -p /app/uploads/logos /app/uploads/banners /app/uploads/servicios

# Exponer el puerto del servidor Express (3001)
EXPOSE 3001

# Variables de entorno por defecto dentro del contenedor
ENV PORT=3001
ENV NODE_ENV=development

# Comando predeterminado: desarrollo en caliente con tsx watch
CMD ["npm", "run", "dev"]

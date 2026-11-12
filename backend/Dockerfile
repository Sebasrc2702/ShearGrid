# ==============================================================================
# Dockerfile - BarberFlow Backend (Node.js + Express + TypeScript)
# Optimizado para desarrollo en equipo y recarga en tiempo real
# ==============================================================================
FROM node:20-alpine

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

# Exponer el puerto del servidor Express
EXPOSE 3000

# Variables de entorno por defecto dentro del contenedor
ENV PORT=3000
ENV NODE_ENV=development

# Comando predeterminado: desarrollo en caliente con tsx watch
CMD ["npm", "run", "dev"]


# ==============================================================================
# Dockerfile - BarberFlow Frontend (Node.js 22 + React + Vite)
# Adaptado para desarrollo local con Hot-Reload (HMR) en Docker
# ==============================================================================
FROM node:22-alpine

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Instalar dependencias del sistema mínimas necesarias
RUN apk add --no-cache libc6-compat

# Copiar archivos de definición de dependencias primero para aprovechar la caché de capas
COPY package*.json ./

# Instalar dependencias dentro del entorno Linux del contenedor
RUN npm install

# Copiar el resto del código fuente del frontend
COPY . .

# Exponer el puerto 3000 para el servidor de desarrollo de Vite
EXPOSE 3000
ENV PORT=3000

# Ejecutar Vite escuchando en todas las interfaces (0.0.0.0) en el puerto 3000
CMD ["npm", "run", "dev"]


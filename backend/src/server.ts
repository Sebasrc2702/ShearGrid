import app from './app';
import dotenv from 'dotenv';

dotenv.config();

const PORT = parseInt(process.env.PORT || '3001', 10);

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`🚀 [Server] Servidor backend iniciado correctamente en el puerto ${PORT}`);
    console.log(`🩺 [Server] Health check disponible en http://localhost:${PORT}/health`);
  });

  // Manejo de señales para cierre ordenado (Graceful Shutdown)
  process.on('SIGTERM', () => {
    console.log('⚠️ [Server] Señal SIGTERM recibida. Cerrando servidor HTTP...');
    server.close(() => {
      console.log('🛑 [Server] Servidor HTTP cerrado con éxito.');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('⚠️ [Server] Señal SIGINT recibida. Cerrando servidor HTTP...');
    server.close(() => {
      console.log('🛑 [Server] Servidor HTTP cerrado con éxito.');
      process.exit(0);
    });
  });
}

export default app;


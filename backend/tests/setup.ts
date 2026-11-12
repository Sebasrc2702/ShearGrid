// Entorno fijo para las pruebas. Debe importarse antes que cualquier módulo de la aplicación.
process.env.JWT_SECRET = 'clave-solo-para-pruebas-0123456789-abcdefghijklmnopqrstuvwxyz';
process.env.JWT_EXPIRES_IN = '7d';
// Dirección inalcanzable a propósito: si una consulta escapara del simulador, fallaría en vez de
// llegar a la base de datos real.
process.env.DATABASE_URL = 'postgresql://pruebas:pruebas@127.0.0.1:1/pruebas';

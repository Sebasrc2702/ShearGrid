import './setup';
import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { pool } from '../src/config/db';
import authRoutes from '../src/routes/auth.routes';
import moduloRoutes from '../src/routes/modulo.routes';
import seguridadRoutes from '../src/routes/seguridad.routes';
import { invalidateSessionUser } from '../src/services/sessionUser.service';
import type { JwtUserPayload } from '../src/types/auth';
import { signToken } from '../src/utils/jwt';

export const USER_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
export const TENANT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

type Row = Record<string, unknown>;
type QueryHandler = (sql: string, params: unknown[]) => { rows: Row[]; rowCount?: number };

export interface QueryCall {
  sql: string;
  params: unknown[];
}

/** Consultas ejecutadas desde el último mockDb(), en orden. */
export const queries: QueryCall[] = [];

let handler: QueryHandler = () => ({ rows: [] });

// Ninguna prueba toca la base de datos real: todas las consultas pasan por este simulador.
async function consultaSimulada(sql: string, params: unknown[] = []) {
  queries.push({ sql, params });
  const result = handler(sql, params);
  return { rows: result.rows, rowCount: result.rowCount ?? result.rows.length };
}
(pool as unknown as { query: unknown }).query = consultaSimulada;
// Las transacciones (pool.connect) usan el mismo simulador; BEGIN/COMMIT quedan registrados en `queries`.
(pool as unknown as { connect: unknown }).connect = async () => ({
  query: consultaSimulada,
  release: () => undefined,
});

/** Fecha (YYYY-MM-DD) de dentro de `dias` días en Bogotá. */
export function fechaFutura(dias: number): string {
  const base = new Date(Date.now() + dias * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
}

/** Reconoce la consulta de jornadas que hace calcularDisponibilidad. */
export function isJornadaLookup(sql: string): boolean {
  return /FROM horarios_barbero/.test(sql) && /dia_semana = ANY/.test(sql);
}

/** Define qué responde la base simulada y reinicia el registro de consultas y la caché de sesión. */
export function mockDb(fn: QueryHandler): void {
  handler = fn;
  queries.length = 0;
  invalidateSessionUser();
}

/** Reconoce la consulta con la que authenticateToken lee el estado actual del usuario. */
export function isSessionLookup(sql: string): boolean {
  return sql.includes('tenant_estado');
}

/** Fila que devuelve la consulta de sesión para un usuario activo de una barbería activa. */
export function sessionRow(overrides: Row = {}): Row {
  return {
    id: USER_ID,
    tenant_id: TENANT_ID,
    id_rol: 3,
    nombre_completo: 'Usuario de Prueba',
    correo: 'prueba@example.com',
    rol: 'BARBER',
    estado: 'ACTIVO',
    tenant_estado: 'ACTIVO',
    ...overrides,
  };
}

/** Base simulada donde el usuario de la sesión tiene los datos indicados y lo demás no devuelve filas. */
export function mockSessionUser(overrides: Row = {}, otherQueries?: QueryHandler): void {
  mockDb((sql, params) => {
    if (isSessionLookup(sql)) return { rows: [sessionRow(overrides)] };
    return otherQueries ? otherQueries(sql, params) : { rows: [] };
  });
}

export function tokenFor(userId: string = USER_ID, claims: Partial<JwtUserPayload> = {}): string {
  return signToken({
    sub: userId,
    tenantId: TENANT_ID,
    rol: 'BARBER',
    idRol: 3,
    nombre: 'Usuario de Prueba',
    correo: 'prueba@example.com',
    ...claims,
  });
}

export function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export interface TestApp {
  url: string;
  close: () => Promise<void>;
}

/** Levanta las rutas de autenticación, seguridad y módulos en un puerto libre. */
export async function startApp(): Promise<TestApp> {
  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  app.use('/seguridad', seguridadRoutes);
  app.use('/modulos', moduloRoutes);

  const server: Server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

import jwt, { SignOptions } from 'jsonwebtoken';
import { JwtUserPayload } from '../types/auth';

const JWT_SECRET: string = process.env.JWT_SECRET || 'barberflow_jwt_secret_production_key_2026';
const JWT_EXPIRES_IN: string = process.env.JWT_EXPIRES_IN || '24h';

export function signToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: JWT_EXPIRES_IN as any,
  };
  return jwt.sign(payload, JWT_SECRET, options);
}

export function verifyToken(token: string): JwtUserPayload {
  return jwt.verify(token, JWT_SECRET) as JwtUserPayload;
}

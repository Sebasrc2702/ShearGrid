export interface JwtUserPayload {
  sub: string;
  tenantId: string | null;
  rol: string;
  idRol: number;
  nombre: string;
  correo: string;
}

export type AccionPermiso = 'crear' | 'editar' | 'consultar' | 'eliminar';

export interface PermisoOpcion {
  opcion_id: number;
  opcion_nombre: string;
  opcion_ruta: string;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_consultar: boolean;
  puede_eliminar: boolean;
}

export interface PermisoModulo {
  codigo: string;
  nombre: string;
  opciones: PermisoOpcion[];
}

export interface LoginResponseDTO {
  token: string;
  usuario: {
    id: string;
    nombre_completo: string;
    correo: string;
    rol: string;
    foto_url: string | null;
    tenant_id: string | null;
    // Campos de compatibilidad con frontend previo
    nombre?: string;
    email?: string;
    id_rol?: number;
    rol_nombre?: string;
    estado?: string;
  };
  permisos: PermisoModulo[];
  redirectTo: string;
  message?: string;
  success?: boolean;
  data?: any;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
      tenantId?: string | null;
    }
  }
}

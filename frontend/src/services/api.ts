/// <reference types="vite/client" />
import { 
  Usuario, 
  Rol,
  RolPermiso,
  ModuloSistema,
  OpcionDetalle,
  Tenant,
  Servicio,
  CategoriaServicio,
  Cita,
  HorarioBarbero,
  DashboardResumen,
  TransaccionCaja,
  ResumenCajaDiario,
  Sede
} from '../types';

const API_BASE_URL: string = (() => {
  const envUrl = (import.meta as any).env?.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string') {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3001/api/v1';
  }
  return '/api/v1';
})();

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  let token = localStorage.getItem('sg_auth_token');
  if (!token) {
    try {
      const saved = localStorage.getItem('sg_active_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.token) {
          token = parsed.token;
          localStorage.setItem('sg_auth_token', parsed.token);
        }
      }
    } catch {
      // ignore parse errors
    }
  }
  return token;
}

function getAuthHeaders(tokenOverride?: string | null): HeadersInit {
  const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

/** Se emite cuando el servidor rechaza la sesión (token vencido, usuario desactivado o eliminado). */
export const SESSION_EXPIRED_EVENT = 'sg:session-expired';

/** Error de la API que conserva el código HTTP de la respuesta. */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function clearStoredSession(): void {
  localStorage.removeItem('sg_auth_token');
  localStorage.removeItem('sg_active_user');
}

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const res = await fetch(url, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  // 401 = la sesión ya no es válida. Solo se recupera iniciando sesión de nuevo:
  // se limpia lo guardado y se avisa a la aplicación para que vuelva al login.
  if (res.status === 401 && typeof window !== 'undefined') {
    clearStoredSession();
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }

  return res;
}

export const api = {
  // ==========================================
  // AUTENTICACIÓN
  // ==========================================

  async login(credenciales: { email: string; password: string }): Promise<{ 
    data: Usuario; 
    usuario: Usuario; 
    token: string; 
    permisos?: any[]; 
    redirectTo?: string; 
    message: string 
  }> {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: credenciales.email,
        email: credenciales.email,
        contrasena: credenciales.password,
        password: credenciales.password,
      }),
    });

    let json: any = null;
    try {
      json = await res.json();
    } catch {
      throw new Error(`El servidor respondió con código ${res.status}. Asegúrate de que el backend esté en ejecución.`);
    }

    if (!res.ok || json.success === false) {
      throw new Error(json?.message || 'Error al iniciar sesión');
    }

    const rawUser = json.data || json.usuario || {};
    const normalizedRol = (rawUser.rol_nombre || rawUser.rol || 'BARBER').toUpperCase();
    const normalizedUser: Usuario = {
      ...rawUser,
      id: rawUser.id,
      nombre: rawUser.nombre_completo || rawUser.nombre || 'Usuario',
      nombre_completo: rawUser.nombre_completo || rawUser.nombre || 'Usuario',
      email: rawUser.correo || rawUser.email || credenciales.email,
      correo: rawUser.correo || rawUser.email || credenciales.email,
      id_rol: rawUser.id_rol,
      rol: normalizedRol,
      rol_nombre: normalizedRol,
      foto_url: rawUser.foto_url || null,
      tenant_id: rawUser.tenant_id || null,
      estado: (rawUser.estado || 'activo').toLowerCase(),
      token: json.token,
      redirectTo: json.redirectTo,
      permisos: json.permisos || [],
    };

    if (json.token) {
      localStorage.setItem('sg_auth_token', json.token);
    }

    return { 
      data: normalizedUser, 
      usuario: normalizedUser, 
      token: json.token, 
      permisos: json.permisos,
      redirectTo: json.redirectTo,
      message: json.message || 'Sesión iniciada con éxito' 
    };
  },

  /**
   * Consulta el estado del usuario de la sesión y renueva su token.
   * Requiere una sesión válida: si el servidor la rechaza lanza ApiError con status 401/403.
   */
  async verifyUser(id: string | number): Promise<{ data: Usuario }> {
    const res = await fetch(`${API_BASE_URL}/auth/verify/${id}`, {
      headers: getAuthHeaders(),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      throw new ApiError(res.status, `El servidor respondió con código ${res.status}. No se pudo verificar el usuario.`);
    }
    if (!res.ok) {
      throw new ApiError(res.status, json?.message || 'No se pudo verificar el estado del usuario');
    }
    const rawUser = json.data || json.usuario || {};
    const refreshedToken = json.token || rawUser.token;
    if (refreshedToken) {
      localStorage.setItem('sg_auth_token', refreshedToken);
    }
    const verifiedRol = (rawUser.rol_nombre || rawUser.rol || 'BARBER').toUpperCase();
    const normalizedUser: Usuario = {
      ...rawUser,
      id: rawUser.id,
      nombre: rawUser.nombre_completo || rawUser.nombre,
      email: rawUser.correo || rawUser.email,
      rol: verifiedRol,
      rol_nombre: verifiedRol,
      estado: (rawUser.estado || 'activo').toLowerCase(),
      ...(refreshedToken ? { token: refreshedToken } : {}),
    };
    return { data: normalizedUser };
  },

  /**
   * Pide al backend la URL de consentimiento de Google Calendar para el usuario de la sesión.
   * `returnTo` es la ruta del panel a la que se vuelve al terminar (por ejemplo "/agenda").
   */
  async getGoogleAuthUrl(returnTo: string): Promise<string> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/auth/google/url?returnTo=${encodeURIComponent(returnTo)}`
    );
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      throw new Error(`El servidor respondió con código ${res.status}. No se pudo iniciar la vinculación con Google.`);
    }
    if (!res.ok || !json?.url) {
      throw new Error(json?.message || 'No se pudo iniciar la vinculación con Google Calendar');
    }
    return json.url;
  },

  // ==========================================
  // MÓDULOS Y OPCIONES
  // ==========================================

  async getModulos(all = false, id_rol?: number): Promise<{ data: ModuloSistema[]; source: 'api' }> {
    const params = new URLSearchParams();
    if (all) params.append('all', 'true');
    if (id_rol) params.append('id_rol', id_rol.toString());

    const qs = params.toString();
    const url = `${API_BASE_URL}/modulos${qs ? `?${qs}` : ''}`;
    const res = await fetchWithAuth(url);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los módulos`);
    }
    const json = await res.json();
    return { data: json.data || [], source: 'api' };
  },

  // ==========================================
  // DASHBOARD GENERAL (SHEARGRID)
  // ==========================================

  async getDashboard(): Promise<{ data: DashboardResumen }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/dashboard`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo cargar el dashboard`);
    }
    const json = await res.json();
    return { data: json.data };
  },

  // ==========================================
  // CATÁLOGO DE SERVICIOS
  // ==========================================

  async getServicios(): Promise<{ data: Servicio[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/servicios`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los servicios`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createServicio(servicio: Partial<Servicio>): Promise<{ data: Servicio; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/servicios`, {
      method: 'POST',
      body: JSON.stringify(servicio),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el servicio');
    }
    return { data: json.data, message: json.message };
  },

  async updateServicio(id: string, servicio: Partial<Servicio>): Promise<{ data: Servicio; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/servicios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(servicio),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el servicio');
    }
    return { data: json.data, message: json.message };
  },

  async deleteServicio(id: string): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/servicios/${id}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al eliminar el servicio');
    }
    return { message: json.message };
  },

  async uploadServicioImagen(file: File): Promise<{ imagen_url: string; message: string }> {
    const formData = new FormData();
    formData.append('imagen', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/servicios/imagen`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir la imagen del servicio');
    }
    return { imagen_url: json.imagen_url, message: json.message };
  },

  // ==========================================
  // CATEGORÍAS DE SERVICIOS (POR TENANT)
  // ==========================================

  async getCategoriasServicio(soloActivas = false): Promise<{ data: CategoriaServicio[] }> {
    const qs = soloActivas ? '?solo_activas=true' : '';
    const res = await fetchWithAuth(`${API_BASE_URL}/categorias-servicio${qs}`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudieron consultar las categorías`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createCategoriaServicio(nombre: string): Promise<{ data: CategoriaServicio; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/categorias-servicio`, {
      method: 'POST',
      body: JSON.stringify({ nombre }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear la categoría de servicio');
    }
    return { data: json.data, message: json.message };
  },

  async toggleCategoriaServicioEstado(id: number, activo?: boolean): Promise<{ data: CategoriaServicio; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/categorias-servicio/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify(typeof activo === 'boolean' ? { activo } : {}),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado de la categoría');
    }
    return { data: json.data, message: json.message };
  },

  // ==========================================
  // GESTIÓN DE BARBERÍA Y NEGOCIO
  // ==========================================

  async getNegocio(): Promise<{ data: Tenant | null; sinBarberia?: boolean; horarios: HorarioBarbero[]; barberos: Usuario[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar la información del negocio`);
    }
    const json = await res.json();
    return {
      data: json.data || null,
      sinBarberia: Boolean(json.sinBarberia || !json.data),
      horarios: json.horarios || [],
      barberos: json.barberos || [],
    };
  },

  async registrarMiBarberia(datos: {
    nombre_comercial: string;
    slug_url: string;
    direccion?: string;
    telefono?: string;
    descripcion?: string;
    logo_url?: string | null;
    banner_url?: string | null;
  }): Promise<{ data: Tenant; token?: string; usuario?: Usuario; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/registrar-barberia`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al registrar tu barbería');
    }
    if (json.token) {
      localStorage.setItem('sg_auth_token', json.token);
    }
    return {
      data: json.data,
      token: json.token,
      usuario: json.usuario,
      message: json.message || '¡Tu barbería ha sido registrada exitosamente!',
    };
  },

  async getSedes(tenantId?: string): Promise<{
    data: Sede[];
    total_sedes?: number;
    max_sedes?: number;
    es_franquicia?: boolean;
    meta?: { total_sedes: number; max_sedes: number; es_franquicia: boolean };
  }> {
    const query = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes${query}`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar las sedes`);
    }
    const json = await res.json();
    return {
      data: json.data || [],
      total_sedes: json.total_sedes ?? json.meta?.total_sedes ?? json.data?.length ?? 1,
      max_sedes: json.max_sedes ?? json.meta?.max_sedes ?? 1,
      es_franquicia: Boolean(json.es_franquicia ?? json.meta?.es_franquicia),
      meta: json.meta,
    };
  },

  async createSede(datos: Partial<Sede> & { tenant_id?: string }): Promise<{ data: Sede; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear la sede');
    }
    return { data: json.data, message: json.message };
  },

  async updateSede(
    id: string,
    datos: Partial<Sede>
  ): Promise<{ data: Sede; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la sede');
    }
    return { data: json.data, message: json.message };
  },

  async uploadSedeImagen(id: string, file: File): Promise<{ data: Sede; imagen_url: string; message: string }> {
    const formData = new FormData();
    formData.append('imagen', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes/${id}/imagen`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir la foto de la sede');
    }
    return { data: json.data, imagen_url: json.imagen_url, message: json.message };
  },

  async assignPersonalToSede(sedeId: string, usuarioIds: string[]): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes/${sedeId}/personal`, {
      method: 'POST',
      body: JSON.stringify({ usuario_ids: usuarioIds }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al asignar el personal a la sede');
    }
    return { message: json.message };
  },

  async reassignUsuarioSede(usuarioId: string, sedeId: string | null): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/sedes/personal/${usuarioId}`, {
      method: 'PUT',
      body: JSON.stringify({ usuario_id: usuarioId, sede_id: sedeId }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al reasignar el especialista');
    }
    return { message: json.message };
  },

  async uploadNegocioOnboardingLogo(file: File): Promise<{ logo_url: string; message: string }> {
    const formData = new FormData();
    formData.append('logo', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/upload/logo`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el logo a Supabase Storage');
    }
    return { logo_url: json.logo_url, message: json.message };
  },

  async uploadNegocioOnboardingBanner(file: File): Promise<{ banner_url: string; message: string }> {
    const formData = new FormData();
    formData.append('banner', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/upload/banner`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el banner a Supabase Storage');
    }
    return { banner_url: json.banner_url, message: json.message };
  },

  async updateNegocio(datos: Partial<Tenant>): Promise<{ data: Tenant; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la configuración de la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async uploadNegocioLogo(file: File): Promise<{ data: Tenant; logo_url: string; message: string }> {
    const formData = new FormData();
    formData.append('logo', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/logo`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el logo de la barbería');
    }
    return { data: json.data, logo_url: json.logo_url, message: json.message };
  },

  async uploadNegocioBanner(file: File): Promise<{ data: Tenant; banner_url: string; message: string }> {
    const formData = new FormData();
    formData.append('banner', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/banner`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el banner de la barbería');
    }
    return { data: json.data, banner_url: json.banner_url, message: json.message };
  },

  async saveHorario(
    horario: Partial<HorarioBarbero> & { dias_semana?: number[] }
  ): Promise<{ data: HorarioBarbero | HorarioBarbero[]; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/horarios`, {
      method: 'POST',
      body: JSON.stringify(horario),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al guardar el horario');
    }
    return { data: json.data, message: json.message };
  },

  async deleteHorario(id: string): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/negocio/horarios/${id}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al eliminar la jornada');
    }
    return { message: json.message };
  },

  // ==========================================
  // AGENDA Y CITAS OPERATIVAS
  // ==========================================

  async getCitas(filtros?: { fecha?: string; barbero_id?: string; estado?: string }): Promise<{ data: Cita[] }> {
    const params = new URLSearchParams();
    if (filtros?.fecha) params.append('fecha', filtros.fecha);
    if (filtros?.barbero_id) params.append('barbero_id', filtros.barbero_id);
    if (filtros?.estado) params.append('estado', filtros.estado);

    const qs = params.toString();
    const res = await fetchWithAuth(`${API_BASE_URL}/citas${qs ? `?${qs}` : ''}`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar la agenda`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createCita(cita: Partial<Cita>): Promise<{ data: Cita; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/citas`, {
      method: 'POST',
      body: JSON.stringify(cita),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al agendar la cita');
    }
    return { data: json.data, message: json.message };
  },

  async updateCitaEstado(id: string, estado: string): Promise<{ data: Cita; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/citas/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado de la cita');
    }
    return { data: json.data, message: json.message };
  },

  async deleteCita(id: string): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/citas/${id}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al cancelar la cita');
    }
    return { message: json.message };
  },

  // ==========================================
  // PLATAFORMA GLOBAL & SUPERADMIN
  // ==========================================

  async getAdminTenants(): Promise<{ data: Tenant[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/admin/tenants`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar las barberías`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async updateTenantEstado(id: string, estado_cuenta: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO'): Promise<{ data: Tenant; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/admin/tenants/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado_cuenta }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado de la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async createTenant(datos: {
    nombre_comercial: string;
    slug_url: string;
    direccion?: string;
    telefono?: string;
    descripcion?: string;
    logo_url?: string | null;
    banner_url?: string | null;
    estado_cuenta?: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO';
    es_franquicia?: boolean;
    max_sedes?: number;
    admin_usuario_id?: string | null;
    admin_nombre?: string | null;
    admin_correo?: string | null;
    admin_contrasena?: string | null;
  }): Promise<{ data: Tenant; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/admin/tenants`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async updateTenant(
    id: string,
    datos: {
      nombre_comercial: string;
      slug_url: string;
      direccion?: string;
      telefono?: string;
      descripcion?: string;
      logo_url?: string | null;
      banner_url?: string | null;
      estado_cuenta?: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO';
      es_franquicia?: boolean;
      max_sedes?: number;
      admin_usuario_id?: string | null;
      admin_nombre?: string | null;
      admin_correo?: string | null;
      admin_contrasena?: string | null;
    }
  ): Promise<{ data: Tenant; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/admin/tenants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async uploadAdminTenantLogo(id: string, file: File): Promise<{ data: Tenant; logo_url: string; message: string }> {
    const formData = new FormData();
    formData.append('logo', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/admin/tenants/${id}/logo`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el logo de la barbería');
    }
    return { data: json.data, logo_url: json.logo_url, message: json.message };
  },

  async uploadAdminLogoFile(file: File): Promise<{ logo_url: string; message: string }> {
    const formData = new FormData();
    formData.append('logo', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/admin/upload/logo`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el logo a Supabase Storage');
    }
    return { logo_url: json.logo_url, message: json.message };
  },

  async uploadAdminBannerFile(file: File): Promise<{ banner_url: string; message: string }> {
    const formData = new FormData();
    formData.append('banner', file);

    const res = await fetchWithAuth(`${API_BASE_URL}/admin/upload/banner`, {
      method: 'POST',
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al subir el banner a Supabase Storage');
    }
    return { banner_url: json.banner_url, message: json.message };
  },

  // ==========================================
  // SEGURIDAD, ROLES Y USUARIOS
  // ==========================================

  async getUsuarios(): Promise<{ data: Usuario[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/usuarios`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los usuarios`);
    }
    const json = await res.json();
    return { data: (json.data || []).map((u: any) => ({
      ...u,
      id: u.id,
      nombre: u.nombre_completo || u.nombre,
      email: u.correo || u.email,
      telefono: u.telefono || null,
      rol_nombre: u.rol || u.rol_nombre,
      estado: (u.estado || 'activo').toLowerCase()
    })) };
  },

  async getRoles(): Promise<{ data: Rol[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los roles`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createRol(datos: { nombre: string; descripcion?: string; clonar_id_rol?: number }): Promise<{ data: Rol; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el rol');
    }
    return { data: json.data, message: json.message };
  },

  async updateRol(id: number, datos: { nombre?: string; descripcion?: string; estado?: string }): Promise<{ data: Rol; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el rol');
    }
    return { data: json.data, message: json.message };
  },

  async getModulosBase(): Promise<{ data: { id: number; nombre: string; codigo: string; orden: number; activo: boolean }[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/modulos`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudieron consultar los módulos`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createModulo(datos: { nombre: string; codigo: string; orden?: number; activo?: boolean }): Promise<{ data: any; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/modulos`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el módulo');
    }
    return { data: json.data, message: json.message };
  },

  async updateModulo(id: number, datos: { nombre?: string; codigo?: string; orden?: number; activo?: boolean }): Promise<{ data: any; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/modulos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el módulo');
    }
    return { data: json.data, message: json.message };
  },

  async getOpcionesSistema(): Promise<{ data: OpcionDetalle[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/opciones`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudieron consultar las opciones del sistema`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createOpcionSistema(datos: { id_modulo: number; nombre: string; ruta: string; activo?: boolean }): Promise<{ data: OpcionDetalle; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/opciones`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear la opción del sistema');
    }
    return { data: json.data, message: json.message };
  },

  async updateOpcionSistema(id: number, datos: { id_modulo?: number; nombre?: string; ruta?: string; activo?: boolean }): Promise<{ data: OpcionDetalle; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/opciones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la opción del sistema');
    }
    return { data: json.data, message: json.message };
  },

  async toggleOpcionSistema(id: number, activo: boolean): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/opciones/${id}/toggle`, {
      method: 'PUT',
      body: JSON.stringify({ activo }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al cambiar el estado de la opción');
    }
    return { message: json.message };
  },

  async updateUsuario(
    id: string | number,
    usuario: Partial<Usuario> & { contrasena?: string }
  ): Promise<{ data: Usuario; message: string }> {
    const nombre = usuario.nombre || usuario.nombre_completo;
    const correo = usuario.email || usuario.correo;
    const contrasena = usuario.contrasena;
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/usuarios/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nombre,
        nombre_completo: nombre,
        email: correo,
        correo,
        ...(usuario.telefono !== undefined ? { telefono: usuario.telefono } : {}),
        ...(contrasena && contrasena.trim() !== '' ? { password: contrasena, contrasena } : {}),
        id_rol: usuario.id_rol,
        tenant_id: usuario.tenant_id,
        estado: usuario.estado ? usuario.estado.toUpperCase() : undefined,
        tipo_comision: usuario.tipo_comision,
        porcentaje_barbero: usuario.porcentaje_barbero,
        porcentaje_negocio: usuario.porcentaje_negocio,
        alquiler_silla_fijo: usuario.alquiler_silla_fijo,
      }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el usuario');
    }
    return { data: json.data, message: json.message };
  },

  async getRolesPermisos(): Promise<{ data: RolPermiso[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/permisos`);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los permisos de roles`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async updatePermiso(id_rol: number, id_opcion: number, permiso: { puede_crear?: boolean; puede_editar?: boolean; puede_consultar?: boolean; puede_eliminar?: boolean }): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/${id_rol}/opciones/${id_opcion}/permisos`, {
      method: 'PUT',
      body: JSON.stringify(permiso),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el permiso');
    }
    return { message: json.message };
  },

  async updateOpcionAsignacion(id_rol: number, id_opcion: number, asignado: boolean): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/${id_rol}/opciones/${id_opcion}/asignacion`, {
      method: 'PUT',
      body: JSON.stringify({ asignado }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la asignación de la opción');
    }
    return { message: json.message };
  },

  async updateModuloAsignacion(id_rol: number, id_modulo: number, asignado: boolean): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/${id_rol}/modulos/${id_modulo}/asignacion`, {
      method: 'PUT',
      body: JSON.stringify({ asignado }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la asignación del módulo');
    }
    return { message: json.message };
  },

  async updateRolAsignaciones(id_rol: number, opciones_ids: number[]): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/roles/${id_rol}/asignaciones`, {
      method: 'PUT',
      body: JSON.stringify({ opciones_ids }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al guardar los módulos y opciones del rol');
    }
    return { message: json.message };
  },

  async toggleUsuarioEstado(id: string | number, estado: string): Promise<{ data: Usuario; message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/usuarios/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado del usuario');
    }
    return { data: json.data, message: json.message };
  },

  async createUsuario(usuario: Partial<Usuario> & { contrasena?: string }): Promise<{ data: Usuario; message: string }> {
    const nombre = usuario.nombre || usuario.nombre_completo;
    const correo = usuario.email || usuario.correo;
    const contrasena = usuario.contrasena;
    if (!contrasena) {
      throw new Error('Debes indicar una contraseña para el usuario.');
    }
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/usuarios`, {
      method: 'POST',
      body: JSON.stringify({
        nombre,
        nombre_completo: nombre,
        email: correo,
        correo: correo,
        ...(usuario.telefono !== undefined ? { telefono: usuario.telefono } : {}),
        password: contrasena,
        contrasena: contrasena,
        id_rol: usuario.id_rol,
        tenant_id: usuario.tenant_id,
        rol: usuario.rol || 'BARBER',
        tipo_comision: usuario.tipo_comision,
        porcentaje_barbero: usuario.porcentaje_barbero,
        porcentaje_negocio: usuario.porcentaje_negocio,
        alquiler_silla_fijo: usuario.alquiler_silla_fijo,
      }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el usuario');
    }
    return { data: json.data, message: json.message };
  },

  async deleteUsuario(id: string | number): Promise<{ message: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seguridad/usuarios/${id}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al desvincular el personal');
    }
    return { message: json.message || 'Personal desvinculado exitosamente' };
  },

  async createBloqueoManual(
    barberoId: string,
    data: {
      tipo?: 'PUNTUAL' | 'RECURRENTE';
      fecha?: string;
      dias_semana?: number[];
      semanas?: number;
      hora_inicio: string;
      hora_fin: string;
      notas?: string;
    }
  ): Promise<any> {
    const res = await fetchWithAuth(`${API_BASE_URL}/barberos/${barberoId}/bloqueo`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al registrar el bloqueo o pausa');
    }
    return json;
  },

  // ==========================================
  // VISTA PÚBLICA & RESERVAS POR SLUG DINÁMICO
  // ==========================================

  async getPublicBarberia(slug: string): Promise<{
    tenant: Tenant;
    sedes?: Sede[];
    servicios: Servicio[];
    barberos: Usuario[];
    horarios: HorarioBarbero[];
    pausas_bloqueos?: {
      id?: string;
      barbero_id: string;
      fecha: string;
      hora_inicio: string;
      hora_fin: string;
      motivo?: string;
    }[];
  }> {
    const res = await fetch(`${API_BASE_URL}/public/${slug}`);
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'No se pudo cargar la información de la barbería');
    }
    return json.data;
  },

  async getPublicSedes(slug: string): Promise<{ data: Sede[] }> {
    const res = await fetch(`${API_BASE_URL}/public/${slug}/sedes`);
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'No se pudo consultar las sedes');
    }
    return { data: json.data || [] };
  },

  async getPublicDisponibilidad(
    slug: string,
    barberoId: string,
    fecha: string,
    duracionMinutos?: number
  ): Promise<{
    disponibles: string[];
    bloqueos?: { hora_inicio: string; hora_fin: string; motivo?: string }[];
    jornada?: { hora_inicio: string; hora_fin: string };
  }> {
    const query = new URLSearchParams({
      barbero_id: barberoId,
      fecha,
      ...(duracionMinutos ? { duracion_minutos: String(duracionMinutos) } : {})
    });
    const res = await fetch(`${API_BASE_URL}/public/${slug}/disponibilidad?${query.toString()}`);
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'No se pudo consultar la disponibilidad de turnos');
    }
    return json.data;
  },

  async reservarCitaPublica(
    slug: string,
    reserva: {
      servicio_id: string;
      barbero_id: string;
      fecha: string;
      hora_inicio: string;
      cliente_nombre: string;
      cliente_telefono: string;
      cliente_correo: string;
      notas?: string;
      sede_id?: string;
    }
  ): Promise<{ success: boolean; message: string; data: any }> {
    const res = await fetch(`${API_BASE_URL}/public/${slug}/reservar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reserva),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al procesar la reserva');
    }
    return json;
  },

  async confirmarReservaPublica(token: string): Promise<{
    success: boolean;
    message: string;
    data: any;
  }> {
    const res = await fetch(`${API_BASE_URL}/public/confirmar/${token}`);
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al validar el enlace de confirmación');
    }
    return json;
  },

  async getCajaTransacciones(filtros?: {
    fecha?: string;
    fechaInicio?: string;
    fechaFin?: string;
    barberoId?: string;
    metodoPago?: string;
    limit?: number;
  }): Promise<TransaccionCaja[]> {
    const params = new URLSearchParams();
    if (filtros?.fecha) params.append('fecha', filtros.fecha);
    if (filtros?.fechaInicio) params.append('fechaInicio', filtros.fechaInicio);
    if (filtros?.fechaFin) params.append('fechaFin', filtros.fechaFin);
    if (filtros?.barberoId) params.append('barberoId', filtros.barberoId);
    if (filtros?.metodoPago) params.append('metodoPago', filtros.metodoPago);
    if (filtros?.limit) params.append('limit', String(filtros.limit));

    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/caja/transacciones${qs}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al obtener transacciones de caja');
    }
    return json.data || [];
  },

  async createCajaTransaccion(data: {
    cita_id?: string | null;
    barbero_id: string;
    servicio_id?: string | null;
    cliente_nombre: string;
    monto_total: number;
    metodo_pago: string;
    notas?: string | null;
    monto_barbero?: number;
    monto_negocio?: number;
    fecha?: string;
  }): Promise<TransaccionCaja> {
    const res = await fetch(`${API_BASE_URL}/caja/transacciones`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al registrar cobro en caja');
    }
    return json.data;
  },

  async getCajaResumenDiario(fecha?: string): Promise<ResumenCajaDiario> {
    const qs = fecha ? `?fecha=${fecha}` : '';
    const res = await fetch(`${API_BASE_URL}/caja/resumen${qs}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al obtener resumen de caja');
    }
    return json.data;
  }
};

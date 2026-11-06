/// <reference types="vite/client" />
import { 
  Usuario, 
  Rol,
  RolPermiso,
  ModuloSistema,
  Tenant,
  Servicio,
  Cita,
  HorarioBarbero,
  DashboardResumen
} from '../types';

const API_BASE_URL =
  (import.meta as any).env?.VITE_API_URL ||
  (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3001/api/v1'
    : '/api/v1');

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('sg_auth_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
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
    const normalizedUser: Usuario = {
      id: rawUser.id,
      nombre: rawUser.nombre_completo || rawUser.nombre || 'Usuario',
      nombre_completo: rawUser.nombre_completo || rawUser.nombre || 'Usuario',
      email: rawUser.correo || rawUser.email || credenciales.email,
      correo: rawUser.correo || rawUser.email || credenciales.email,
      id_rol: rawUser.id_rol,
      rol: rawUser.rol || rawUser.rol_nombre,
      rol_nombre: rawUser.rol || rawUser.rol_nombre,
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

  async register(datos: { nombre: string; email: string; password: string }): Promise<{ data: Usuario; message: string }> {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: datos.nombre,
        nombre_completo: datos.nombre,
        correo: datos.email,
        email: datos.email,
        contrasena: datos.password,
        password: datos.password,
      }),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      throw new Error(`El servidor respondió con código ${res.status}. Error al procesar registro.`);
    }
    if (!res.ok || json.success === false) {
      throw new Error(json?.message || 'Error al registrar el usuario');
    }
    const rawUser = json.data || json.usuario || {};
    const normalizedUser: Usuario = {
      id: rawUser.id,
      nombre: rawUser.nombre_completo || rawUser.nombre || datos.nombre,
      nombre_completo: rawUser.nombre_completo || rawUser.nombre || datos.nombre,
      email: rawUser.correo || rawUser.email || datos.email,
      correo: rawUser.correo || rawUser.email || datos.email,
      id_rol: rawUser.id_rol,
      rol: rawUser.rol || rawUser.rol_nombre,
      rol_nombre: rawUser.rol || rawUser.rol_nombre,
      foto_url: rawUser.foto_url || null,
      tenant_id: rawUser.tenant_id || null,
      estado: (rawUser.estado || 'activo').toLowerCase(),
      token: json.token,
    };
    return { data: normalizedUser, message: json.message };
  },

  async verifyUser(id: string | number): Promise<{ data: Usuario }> {
    const res = await fetch(`${API_BASE_URL}/auth/verify/${id}`, {
      headers: getAuthHeaders(),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      throw new Error(`El servidor respondió con código ${res.status}. No se pudo verificar el usuario.`);
    }
    if (!res.ok) {
      throw new Error(json?.message || 'No se pudo verificar el estado del usuario');
    }
    const rawUser = json.data || json.usuario || {};
    const normalizedUser: Usuario = {
      ...rawUser,
      id: rawUser.id,
      nombre: rawUser.nombre_completo || rawUser.nombre,
      email: rawUser.correo || rawUser.email,
      estado: (rawUser.estado || 'activo').toLowerCase(),
    };
    return { data: normalizedUser };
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
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los módulos`);
    }
    const json = await res.json();
    return { data: json.data || [], source: 'api' };
  },

  // ==========================================
  // DASHBOARD GENERAL (BARBERFLOW)
  // ==========================================

  async getDashboard(): Promise<{ data: DashboardResumen }> {
    const res = await fetch(`${API_BASE_URL}/dashboard`, { headers: getAuthHeaders() });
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
    const res = await fetch(`${API_BASE_URL}/servicios`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los servicios`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createServicio(servicio: Partial<Servicio>): Promise<{ data: Servicio; message: string }> {
    const res = await fetch(`${API_BASE_URL}/servicios`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(servicio),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el servicio');
    }
    return { data: json.data, message: json.message };
  },

  async updateServicio(id: string, servicio: Partial<Servicio>): Promise<{ data: Servicio; message: string }> {
    const res = await fetch(`${API_BASE_URL}/servicios/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(servicio),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el servicio');
    }
    return { data: json.data, message: json.message };
  },

  async deleteServicio(id: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE_URL}/servicios/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al eliminar el servicio');
    }
    return { message: json.message };
  },

  // ==========================================
  // GESTIÓN DE BARBERÍA Y NEGOCIO
  // ==========================================

  async getNegocio(): Promise<{ data: Tenant; horarios: HorarioBarbero[]; barberos: Usuario[] }> {
    const res = await fetch(`${API_BASE_URL}/negocio`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar la información del negocio`);
    }
    const json = await res.json();
    return { data: json.data, horarios: json.horarios || [], barberos: json.barberos || [] };
  },

  async updateNegocio(datos: Partial<Tenant>): Promise<{ data: Tenant; message: string }> {
    const res = await fetch(`${API_BASE_URL}/negocio`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar la configuración de la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async saveHorario(horario: Partial<HorarioBarbero>): Promise<{ data: HorarioBarbero; message: string }> {
    const res = await fetch(`${API_BASE_URL}/negocio/horarios`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(horario),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al guardar el horario');
    }
    return { data: json.data, message: json.message };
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
    const res = await fetch(`${API_BASE_URL}/citas${qs ? `?${qs}` : ''}`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar la agenda`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async createCita(cita: Partial<Cita>): Promise<{ data: Cita; message: string }> {
    const res = await fetch(`${API_BASE_URL}/citas`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(cita),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al agendar la cita');
    }
    return { data: json.data, message: json.message };
  },

  async updateCitaEstado(id: string, estado: string): Promise<{ data: Cita; message: string }> {
    const res = await fetch(`${API_BASE_URL}/citas/${id}/estado`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ estado }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado de la cita');
    }
    return { data: json.data, message: json.message };
  },

  async deleteCita(id: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE_URL}/citas/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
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
    const res = await fetch(`${API_BASE_URL}/admin/tenants`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar las barberías`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async updateTenantEstado(id: string, estado_cuenta: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO'): Promise<{ data: Tenant; message: string }> {
    const res = await fetch(`${API_BASE_URL}/admin/tenants/${id}/estado`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ estado_cuenta }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el estado de la barbería');
    }
    return { data: json.data, message: json.message };
  },

  async createTenant(datos: { nombre_comercial: string; slug_url: string; direccion?: string; telefono?: string }): Promise<{ data: Tenant; message: string }> {
    const res = await fetch(`${API_BASE_URL}/admin/tenants`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(datos),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear la barbería');
    }
    return { data: json.data, message: json.message };
  },

  // ==========================================
  // SEGURIDAD, ROLES Y USUARIOS
  // ==========================================

  async getUsuarios(): Promise<{ data: Usuario[] }> {
    const res = await fetch(`${API_BASE_URL}/seguridad/usuarios`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los usuarios`);
    }
    const json = await res.json();
    return { data: (json.data || []).map((u: any) => ({
      ...u,
      id: u.id,
      nombre: u.nombre_completo || u.nombre,
      email: u.correo || u.email,
      rol_nombre: u.rol || u.rol_nombre,
      estado: (u.estado || 'activo').toLowerCase()
    })) };
  },

  async getRoles(): Promise<{ data: Rol[] }> {
    const res = await fetch(`${API_BASE_URL}/seguridad/roles`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los roles`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async getRolesPermisos(): Promise<{ data: RolPermiso[] }> {
    const res = await fetch(`${API_BASE_URL}/seguridad/roles/permisos`, { headers: getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}: No se pudo consultar los permisos de roles`);
    }
    const json = await res.json();
    return { data: json.data || [] };
  },

  async updatePermiso(id_rol: number, id_opcion: number, permiso: { puede_crear?: boolean; puede_editar?: boolean; puede_consultar?: boolean; puede_eliminar?: boolean }): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE_URL}/seguridad/roles/${id_rol}/opciones/${id_opcion}/permisos`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(permiso),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al actualizar el permiso');
    }
    return { message: json.message };
  },

  async toggleUsuarioEstado(id: string | number, estado: string): Promise<{ data: Usuario; message: string }> {
    const res = await fetch(`${API_BASE_URL}/seguridad/usuarios/${id}/estado`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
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
    const contrasena = usuario.contrasena || 'Barber123*';
    const res = await fetch(`${API_BASE_URL}/seguridad/usuarios`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        nombre,
        nombre_completo: nombre,
        email: correo,
        correo: correo,
        password: contrasena,
        contrasena: contrasena,
        id_rol: usuario.id_rol,
        tenant_id: usuario.tenant_id,
        rol: usuario.rol || 'BARBER'
      }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Error al crear el usuario');
    }
    return { data: json.data, message: json.message };
  },

  async createBloqueoManual(barberoId: string, data: { fecha: string; hora_inicio: string; hora_fin: string; notas?: string }): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/barberos/${barberoId}/bloqueo`, {
      method: 'POST',
      headers: getAuthHeaders(),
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
    servicios: Servicio[];
    barberos: Usuario[];
    horarios: HorarioBarbero[];
  }> {
    const res = await fetch(`${API_BASE_URL}/public/${slug}`);
    const json = await res.json();
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'No se pudo cargar la información de la barbería');
    }
    return json.data;
  },

  async getPublicDisponibilidad(
    slug: string,
    barberoId: string,
    fecha: string,
    duracionMinutos?: number
  ): Promise<{ disponibles: string[]; jornada?: { hora_inicio: string; hora_fin: string } }> {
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
  }
};

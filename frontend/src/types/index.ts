export interface Tenant {
  id: string;
  nombre_comercial: string;
  slug_url: string;
  estado_cuenta: 'ACTIVO' | 'PAUSADO' | 'SUSPENDIDO';
  logo_url?: string | null;
  banner_url?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  descripcion?: string | null;
  es_franquicia?: boolean;
  max_sedes?: number;
  total_sedes?: number | string;
  total_barberos?: number | string;
  total_servicios?: number | string;
  total_citas?: number | string;
  admin_id?: string | null;
  admin_nombre?: string | null;
  admin_correo?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Usuario {
  id: string | number;
  nombre?: string;
  nombre_completo?: string;
  email?: string;
  correo?: string;
  telefono?: string | null;
  id_rol?: number;
  rol?: string;
  rol_nombre?: string;
  foto_url?: string | null;
  tenant_id?: string | null;
  sede_id?: string | null;
  sede_nombre?: string | null;
  google_calendar_connected?: boolean;
  tipo_comision?: 'PORCENTAJE' | 'ALQUILER_FIJO' | string;
  porcentaje_barbero?: number;
  porcentaje_negocio?: number;
  alquiler_silla_fijo?: number;
  estado: string;
  created_at?: string;
  token?: string;
  redirectTo?: string;
  permisos?: PermisoModulo[];
}

export interface Servicio {
  id: string;
  tenant_id: string;
  nombre: string;
  categoria?: string;
  duracion_minutos: number;
  precio_referencial: number;
  descripcion?: string | null;
  icono_estilo?: string;
  imagen_url?: string | null;
  popular: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CategoriaServicio {
  id: number;
  tenant_id: string;
  nombre: string;
  activo: boolean;
  created_at?: string;
}

export interface HorarioBarbero {
  id: string;
  tenant_id: string;
  usuario_id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  pausa_inicio?: string | null;
  pausa_fin?: string | null;
  barbero_nombre?: string;
}

export interface Sede {
  id: string;
  tenant_id: string;
  nombre: string;
  descripcion?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  ciudad?: string | null;
  imagen_url?: string | null;
  es_principal: boolean;
  estado: 'ACTIVO' | 'INACTIVO' | string;
  total_personal?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Cita {
  id: string;
  tenant_id: string;
  sede_id?: string | null;
  sede_nombre?: string | null;
  barbero_id: string;
  barbero_nombre?: string;
  servicio_id?: string | null;
  servicio_nombre?: string;
  precio_servicio?: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'PENDIENTE';
  tipo_evento?: 'CITA_CLIENTE' | 'BLOQUEO_MANUAL';
  google_event_id?: string | null;
  cliente_nombre?: string | null;
  cliente_telefono?: string | null;
  cliente_correo?: string | null;
  token_cancelacion?: string;
  recordatorio_enviado?: boolean;
  notas?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardKPIs {
  citasHoy: number;
  citasConfirmadas: number;
  serviciosActivos: number;
  barberosActivos: number;
  ingresosEstimadosHoy: number;
  estadoCuentaTenant?: string;
  nombreTenant?: string;
  googleCalendarConnected?: boolean;
  estadoBarbero?: string;
  totalTenants?: number;
  tenantsActivos?: number;
  totalUsuarios?: number;
  usuariosActivos?: number;
}

export interface DashboardResumen {
  kpis: DashboardKPIs;
  citasProximas?: Cita[];
  serviciosPopulares?: Servicio[];
  barberosList?: Usuario[];
  ultimosTenants?: any[];
  ultimosUsuarios?: any[];
}

export interface OpcionSistema {
  id: number;
  id_modulo: number;
  nombre: string;
  ruta: string;
  activo?: boolean;
}

export interface ModuloSistema {
  id: number;
  nombre: string;
  codigo: string;
  orden: number;
  opciones: OpcionSistema[];
}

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

export interface Rol {
  id: number;
  nombre: string;
  descripcion?: string;
  estado: string;
}

export interface RolPermiso {
  id_rol: number;
  rol_nombre: string;
  id_modulo?: number;
  modulo_nombre: string;
  modulo_codigo?: string;
  id_opcion: number;
  opcion_nombre: string;
  opcion_ruta?: string;
  asignado?: boolean;
  modulo_asignado?: boolean;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_consultar: boolean;
  puede_eliminar?: boolean;
}

export interface OpcionDetalle {
  id: number;
  id_modulo: number;
  modulo_nombre: string;
  nombre: string;
  ruta: string;
  activo: boolean;
}

export interface TransaccionCaja {
  id: string;
  tenant_id: string;
  sede_id?: string | null;
  cita_id?: string | null;
  barbero_id: string;
  barbero_nombre?: string;
  servicio_id?: string | null;
  servicio_nombre?: string;
  cliente_nombre: string;
  monto_total: number;
  metodo_pago: 'EFECTIVO' | 'NEQUI' | 'TRANSFERENCIA' | 'DATAFONO' | string;
  esquema_comision: string;
  porcentaje_barbero: number;
  monto_barbero: number;
  monto_negocio: number;
  estado: string;
  notas?: string | null;
  fecha: string;
  created_at: string;
}

export interface ResumenMetodoPago {
  metodo: string;
  label: string;
  total: number;
  cantidad: number;
}

export interface LiquidacionBarbero {
  barbero_id: string;
  barbero_nombre: string;
  tipo_comision: string;
  porcentaje_barbero: number;
  porcentaje_negocio: number;
  alquiler_silla_fijo: number;
  total_servicios: number;
  total_facturado: number;
  total_a_pagar_barbero: number;
  ganancia_neta_negocio: number;
}

export interface ResumenCajaDiario {
  fecha: string;
  total_general: number;
  total_efectivo: number;
  total_digital: number;
  total_datafono: number;
  cantidad_transacciones: number;
  desglose_metodos: ResumenMetodoPago[];
  liquidaciones_barberos: LiquidacionBarbero[];
}


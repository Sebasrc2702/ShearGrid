import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { Rol, RolPermiso, OpcionDetalle } from '../types';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useRubroConfig, formatRoleDisplay } from '../utils/rubro';
import {
  Shield,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Check,
  X,
  Plus,
  Edit3,
  Layers,
  ListChecks,
  Sliders,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

function normalizarNombreOpcionVisual(nombre: string, ruta?: string): string {
  const r = (ruta || '').toLowerCase();
  if (r.includes('/negocio/perfil') || nombre.toLowerCase().includes('perfil de barber')) {
    return 'Perfil del negocio';
  }
  if (r.includes('/admin/barberias') || nombre.toLowerCase().includes('barberías registradas')) {
    return 'Negocios Registrados';
  }
  if (r.includes('/caja') || nombre.toLowerCase().includes('caja y liquidación')) {
    return 'Flujo de Caja';
  }
  return nombre;
}

function adaptarDescripcionRol(rol?: Rol | null, profesionalSingular = 'Especialista'): string {
  if (!rol) return 'Configuración de acceso modular y permisos operativos';
  const upper = (rol.nombre || '').toUpperCase();
  if (upper === 'OWNER' || upper === 'ADMIN') {
    return 'Administrador / propietario del negocio (salón, spa, centro de estética o barbería)';
  }
  if (upper === 'BARBER' || upper === 'BARBERO') {
    return `${profesionalSingular} o profesional de atención con acceso a su agenda y disponibilidad`;
  }
  if (!rol.descripcion) {
    return 'Configuración de acceso modular y permisos operativos';
  }
  return rol.descripcion
    .replace(/barberías/gi, 'negocios')
    .replace(/barbería/gi, 'negocio')
    .replace(/barberos/gi, profesionalSingular.toLowerCase() + 's')
    .replace(/barbero/gi, profesionalSingular.toLowerCase());
}

export const AdminRolesPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { rubro } = useRubroConfig(currentUser?.tenant_id);

  const [activeTab, setActiveTab] = useState<'permisos' | 'modulos' | 'opciones'>('permisos');
  const [roles, setRoles] = useState<Rol[]>([]);
  const [permisos, setPermisos] = useState<RolPermiso[]>([]);
  const [modulos, setModulos] = useState<{ id: number; nombre: string; codigo: string; orden: number; activo: boolean }[]>([]);
  const [opciones, setOpciones] = useState<OpcionDetalle[]>([]);
  const [selectedRolId, setSelectedRolId] = useState<number>(2);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Estado Modal Configurar Módulos y Opciones por Rol (Checkboxes desplegables)
  const [isAsignacionModalOpen, setIsAsignacionModalOpen] = useState(false);
  const [draftOpcionesAsignadas, setDraftOpcionesAsignadas] = useState<Set<number>>(new Set());
  const [expandedModulos, setExpandedModulos] = useState<Set<number>>(new Set());
  const [savingAsignaciones, setSavingAsignaciones] = useState(false);

  // Estado Modal Rol
  const [isRolModalOpen, setIsRolModalOpen] = useState(false);
  const [editingRolId, setEditingRolId] = useState<number | null>(null);
  const [rolForm, setRolForm] = useState({
    nombre: '',
    descripcion: '',
    clonar_id_rol: '',
    estado: 'ACTIVO',
  });

  // Estado Modal Módulo
  const [isModuloModalOpen, setIsModuloModalOpen] = useState(false);
  const [editingModuloId, setEditingModuloId] = useState<number | null>(null);
  const [moduloForm, setModuloForm] = useState({
    nombre: '',
    codigo: '',
    orden: 1,
    activo: true,
  });

  // Estado Modal Opción
  const [isOpcionModalOpen, setIsOpcionModalOpen] = useState(false);
  const [editingOpcionId, setEditingOpcionId] = useState<number | null>(null);
  const [opcionForm, setOpcionForm] = useState({
    id_modulo: '',
    nombre: '',
    ruta: '',
    activo: true,
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rolesRes, permsRes, modsRes, opcsRes] = await Promise.all([
        api.getRoles(),
        api.getRolesPermisos(),
        api.getModulosBase().catch(() => ({ data: [] })),
        api.getOpcionesSistema().catch(() => ({ data: [] })),
      ]);
      const rolesFiltrados = (rolesRes.data || []).filter(
        (r) => (r.nombre || '').toUpperCase() !== 'SUPERADMIN' && r.id !== 1
      );
      const permsFiltrados = (permsRes.data || []).filter(
        (p) => (p.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' && p.id_rol !== 1
      );
      setRoles(rolesFiltrados);
      setPermisos(permsFiltrados);
      setModulos(modsRes.data || []);
      setOpciones(opcsRes.data || []);
      if (rolesFiltrados.length > 0 && !rolesFiltrados.some((r) => r.id === selectedRolId)) {
        setSelectedRolId(rolesFiltrados[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar matriz de roles, módulos y opciones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3200);
  };

  const handleTogglePermiso = async (
    id_opcion: number,
    campo: 'puede_crear' | 'puede_editar' | 'puede_consultar' | 'puede_eliminar',
    valorActual: boolean
  ) => {
    try {
      await api.updatePermiso(selectedRolId, id_opcion, { [campo]: !valorActual });
      showSuccess('Permiso granular actualizado correctamente.');
      window.dispatchEvent(new CustomEvent('sg:permisos-updated'));
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar el permiso');
    }
  };

  const rolSeleccionado = roles.find((r) => r.id === selectedRolId);
  const permisosDelRol = useMemo(
    () => permisos.filter((p) => p.id_rol === selectedRolId),
    [permisos, selectedRolId]
  );

  // Agrupación de módulos y sus opciones para el rol seleccionado
  const modulosConOpcionesDelRol = useMemo(() => {
    const map = new Map<
      number,
      {
        id_modulo: number;
        modulo_nombre: string;
        modulo_codigo?: string;
        opciones: RolPermiso[];
      }
    >();

    permisosDelRol.forEach((p) => {
      if (p.id_modulo === undefined) return;
      if (!map.has(p.id_modulo)) {
        map.set(p.id_modulo, {
          id_modulo: p.id_modulo,
          modulo_nombre: p.modulo_nombre,
          modulo_codigo: p.modulo_codigo,
          opciones: [],
        });
      }
      map.get(p.id_modulo)!.opciones.push(p);
    });

    return Array.from(map.values());
  }, [permisosDelRol]);

  // --- Handlers Modal Configurar Módulos y Opciones del Rol ---
  const openAsignacionesModal = () => {
    const inicialmenteAsignadas = new Set<number>();
    const modulosActivos = new Set<number>();

    permisosDelRol.forEach((p) => {
      if (p.asignado !== false) {
        inicialmenteAsignadas.add(p.id_opcion);
        if (p.id_modulo !== undefined) {
          modulosActivos.add(p.id_modulo);
        }
      }
    });

    setDraftOpcionesAsignadas(inicialmenteAsignadas);
    setExpandedModulos(modulosActivos);
    setIsAsignacionModalOpen(true);
  };

  const handleToggleModuloCheckbox = (id_modulo: number, opcionesModulo: RolPermiso[]) => {
    const tieneAlgunaMarcada = opcionesModulo.some((o) => draftOpcionesAsignadas.has(o.id_opcion));

    setDraftOpcionesAsignadas((prev) => {
      const next = new Set(prev);
      if (tieneAlgunaMarcada) {
        // Si estaba marcado, desmarcar todas sus opciones
        opcionesModulo.forEach((o) => next.delete(o.id_opcion));
      } else {
        // Si estaba desmarcado, marcar sus opciones por defecto y desplegarlo
        opcionesModulo.forEach((o) => next.add(o.id_opcion));
      }
      return next;
    });

    setExpandedModulos((prev) => {
      const next = new Set(prev);
      if (tieneAlgunaMarcada) {
        // Al desmarcar el módulo completo, se colapsan sus opciones
        next.delete(id_modulo);
      } else {
        // Al marcar el módulo, se despliegan sus opciones internas
        next.add(id_modulo);
      }
      return next;
    });
  };

  const handleToggleExpandModulo = (id_modulo: number, tieneAlgunaMarcada: boolean) => {
    if (!tieneAlgunaMarcada) return;
    setExpandedModulos((prev) => {
      const next = new Set(prev);
      if (next.has(id_modulo)) {
        next.delete(id_modulo);
      } else {
        next.add(id_modulo);
      }
      return next;
    });
  };

  const handleToggleOpcionCheckbox = (
    id_modulo: number,
    id_opcion: number,
    opcionesModulo: RolPermiso[]
  ) => {
    setDraftOpcionesAsignadas((prev) => {
      const next = new Set(prev);
      if (next.has(id_opcion)) {
        next.delete(id_opcion);
      } else {
        next.add(id_opcion);
      }

      // Si se desmarcaron todas las opciones internas del módulo, colapsar el módulo
      const quedaAlguna = opcionesModulo.some((o) => next.has(o.id_opcion));
      setExpandedModulos((prevExp) => {
        const nextExp = new Set(prevExp);
        if (!quedaAlguna) {
          nextExp.delete(id_modulo);
        } else {
          nextExp.add(id_modulo);
        }
        return nextExp;
      });

      return next;
    });
  };

  const handleSaveAsignacionesModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAsignaciones(true);
    setErrorMsg(null);
    try {
      await api.updateRolAsignaciones(selectedRolId, Array.from(draftOpcionesAsignadas));
      setIsAsignacionModalOpen(false);
      showSuccess('Módulos y opciones asignados al rol actualizados exitosamente.');
      window.dispatchEvent(new CustomEvent('sg:permisos-updated'));
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar la configuración de módulos y opciones');
    } finally {
      setSavingAsignaciones(false);
    }
  };

  // --- Handlers Modal Rol ---
  const openCreateRolModal = () => {
    setEditingRolId(null);
    setRolForm({ nombre: '', descripcion: '', clonar_id_rol: '', estado: 'ACTIVO' });
    setIsRolModalOpen(true);
  };

  const openEditRolModal = (r: Rol) => {
    setEditingRolId(r.id);
    setRolForm({
      nombre: r.nombre || '',
      descripcion: r.descripcion || '',
      clonar_id_rol: '',
      estado: r.estado || 'ACTIVO',
    });
    setIsRolModalOpen(true);
  };

  const handleSaveRol = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editingRolId) {
        await api.updateRol(editingRolId, {
          nombre: rolForm.nombre,
          descripcion: rolForm.descripcion,
          estado: rolForm.estado,
        });
        showSuccess('Rol actualizado exitosamente.');
      } else {
        const res = await api.createRol({
          nombre: rolForm.nombre,
          descripcion: rolForm.descripcion,
          clonar_id_rol: rolForm.clonar_id_rol ? Number(rolForm.clonar_id_rol) : undefined,
        });
        if (res.data?.id) setSelectedRolId(res.data.id);
        showSuccess('Nuevo rol creado y parametrizado exitosamente.');
      }
      setIsRolModalOpen(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el rol');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Handlers Modal Módulo ---
  const openCreateModuloModal = () => {
    setEditingModuloId(null);
    setModuloForm({
      nombre: '',
      codigo: '',
      orden: (modulos.length || 0) + 1,
      activo: true,
    });
    setIsModuloModalOpen(true);
  };

  const openEditModuloModal = (m: { id: number; nombre: string; codigo: string; orden: number; activo: boolean }) => {
    setEditingModuloId(m.id);
    setModuloForm({
      nombre: m.nombre,
      codigo: m.codigo,
      orden: m.orden || 1,
      activo: m.activo !== false,
    });
    setIsModuloModalOpen(true);
  };

  const handleSaveModulo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editingModuloId) {
        await api.updateModulo(editingModuloId, moduloForm);
        showSuccess('Módulo del sistema actualizado exitosamente.');
      } else {
        await api.createModulo(moduloForm);
        showSuccess('Nuevo módulo registrado exitosamente.');
      }
      setIsModuloModalOpen(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el módulo');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Handlers Modal Opción ---
  const openCreateOpcionModal = () => {
    setEditingOpcionId(null);
    setOpcionForm({
      id_modulo: modulos[0]?.id ? String(modulos[0].id) : '',
      nombre: '',
      ruta: '/',
      activo: true,
    });
    setIsOpcionModalOpen(true);
  };

  const openEditOpcionModal = (o: OpcionDetalle) => {
    setEditingOpcionId(o.id);
    setOpcionForm({
      id_modulo: String(o.id_modulo),
      nombre: o.nombre,
      ruta: o.ruta,
      activo: o.activo !== false,
    });
    setIsOpcionModalOpen(true);
  };

  const handleSaveOpcion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editingOpcionId) {
        await api.updateOpcionSistema(editingOpcionId, {
          id_modulo: Number(opcionForm.id_modulo),
          nombre: opcionForm.nombre,
          ruta: opcionForm.ruta,
          activo: opcionForm.activo,
        });
        showSuccess('Opción del sistema actualizada exitosamente.');
      } else {
        await api.createOpcionSistema({
          id_modulo: Number(opcionForm.id_modulo),
          nombre: opcionForm.nombre,
          ruta: opcionForm.ruta,
          activo: opcionForm.activo,
        });
        showSuccess('Nueva opción creada e inicializada en la matriz de permisos.');
      }
      setIsOpcionModalOpen(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar la opción');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOpcion = async (o: OpcionDetalle) => {
    try {
      await api.toggleOpcionSistema(o.id, !o.activo);
      showSuccess(`Opción "${normalizarNombreOpcionVisual(o.nombre, o.ruta)}" ${!o.activo ? 'habilitada' : 'deshabilitada'}.`);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al cambiar estado de la opción');
    }
  };

  const totalOpcionesAsignadasRol = permisosDelRol.filter((p) => p.asignado !== false).length;
  const totalModulosAsignadosRol = modulosConOpcionesDelRol.filter((m) =>
    m.opciones.some((o) => o.asignado !== false)
  ).length;

  const formatRolTitle = (rol?: Rol | null) => {
    if (!rol) return '';
    const display = formatRoleDisplay(rol.nombre, rubro.profesionalSingular);
    if (display.toUpperCase() !== rol.nombre.toUpperCase()) {
      return `${display} (${rol.nombre})`;
    }
    return rol.nombre;
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Roles, Módulos y Opciones (RBAC)</h2>
          <p style={styles.subtitle}>
            Módulo Administración &bull; Parametrización dinámica de roles, visibilidad de módulos y permisos por tipo de negocio
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button onClick={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={15} className={loading ? 'spinning' : ''} />
            Refrescar
          </button>
          <button onClick={openCreateRolModal} style={styles.actionBtnPrimary}>
            <Plus size={15} /> + Nuevo Rol
          </button>
          <button onClick={openCreateModuloModal} style={styles.actionBtnSecondary}>
            <Plus size={15} /> + Nuevo Módulo
          </button>
          <button onClick={openCreateOpcionModal} style={styles.actionBtnSecondary}>
            <Plus size={15} /> + Nueva Opción
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={styles.successBox}>
          <CheckCircle2 size={18} color="#16a34a" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div style={styles.errorBox}>
          <AlertCircle size={18} color="#dc2626" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Pestañas de navegación */}
      <div style={styles.tabsBar}>
        <button
          onClick={() => setActiveTab('permisos')}
          style={{
            ...styles.tabBtn,
            ...(activeTab === 'permisos' ? styles.tabBtnActive : {}),
          }}
        >
          <Shield size={16} />
          Matriz de Roles y Permisos ({roles.length})
        </button>
        <button
          onClick={() => setActiveTab('modulos')}
          style={{
            ...styles.tabBtn,
            ...(activeTab === 'modulos' ? styles.tabBtnActive : {}),
          }}
        >
          <Layers size={16} />
          Módulos del Sistema ({modulos.length})
        </button>
        <button
          onClick={() => setActiveTab('opciones')}
          style={{
            ...styles.tabBtn,
            ...(activeTab === 'opciones' ? styles.tabBtnActive : {}),
          }}
        >
          <ListChecks size={16} />
          Opciones y Rutas ({opciones.length})
        </button>
      </div>

      {/* TAB 1: MATRIZ DE ROLES Y PERMISOS */}
      {activeTab === 'permisos' && (
        <>
          <div style={styles.rolesBar}>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>
              Seleccionar Rol:
            </span>
            <div style={styles.rolesPills}>
              {roles.map((r) => (
                <div key={r.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <button
                    onClick={() => setSelectedRolId(r.id)}
                    style={{
                      ...styles.rolePill,
                      backgroundColor: selectedRolId === r.id ? '#0f172a' : '#f8fafc',
                      color: selectedRolId === r.id ? '#ffffff' : '#334155',
                      borderColor: selectedRolId === r.id ? '#0f172a' : '#e2e8f0',
                    }}
                  >
                    <Shield size={14} />
                    {formatRolTitle(r)}
                  </button>
                  <button
                    onClick={() => openEditRolModal(r)}
                    style={styles.iconEditBtn}
                    title={`Editar rol ${r.nombre}`}
                  >
                    <Edit3 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h3 style={styles.cardTitle}>
                  Permisos y Accesos del Rol:{' '}
                  <span style={{ color: '#2563eb' }}>{formatRolTitle(rolSeleccionado)}</span>
                </h3>
                <p style={styles.cardSubtitle}>
                  {adaptarDescripcionRol(rolSeleccionado, rubro.profesionalSingular)} &bull;{' '}
                  <strong>{totalModulosAsignadosRol}</strong> módulo(s) y{' '}
                  <strong>{totalOpcionesAsignadasRol}</strong> opción(es) habilitadas en su menú.
                </p>
              </div>
              {rolSeleccionado && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={openAsignacionesModal}
                    style={styles.configureModulesBtn}
                  >
                    <Sliders size={15} /> Configurar Módulos y Opciones
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRolModal(rolSeleccionado)}
                    style={styles.smallEditBtn}
                  >
                    <Edit3 size={14} /> Editar Rol
                  </button>
                </div>
              )}
            </div>

            <div style={styles.tableResponsive}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Módulo</th>
                    <th style={styles.th}>Opción del Sistema</th>
                    <th style={{ ...styles.th, textAlign: 'center' }}>Visibilidad en Menú</th>
                    <th style={{ ...styles.th, textAlign: 'center' }}>Consultar</th>
                    <th style={{ ...styles.th, textAlign: 'center' }}>Crear</th>
                    <th style={{ ...styles.th, textAlign: 'center' }}>Editar</th>
                  </tr>
                </thead>
                <tbody>
                  {permisosDelRol.map((p) => {
                    const estaAsignada = p.asignado !== false;
                    const nombreOpcionLimpio = normalizarNombreOpcionVisual(
                      p.opcion_nombre,
                      p.opcion_ruta
                    );
                    return (
                      <tr
                        key={`${p.id_rol}-${p.id_opcion}`}
                        style={{
                          ...styles.tr,
                          backgroundColor: estaAsignada ? '#ffffff' : '#f8fafc',
                          opacity: estaAsignada ? 1 : 0.65,
                        }}
                      >
                        <td style={styles.td}>
                          <span style={styles.moduleTag}>{p.modulo_nombre}</span>
                        </td>
                        <td style={styles.td}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                            <strong>{nombreOpcionLimpio}</strong>
                            {p.opcion_ruta && (
                              <code style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                {p.opcion_ruta}
                              </code>
                            )}
                          </div>
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.26rem 0.65rem',
                              borderRadius: '999px',
                              border: `1px solid ${estaAsignada ? '#86efac' : '#cbd5e1'}`,
                              backgroundColor: estaAsignada ? '#dcfce7' : '#f1f5f9',
                              color: estaAsignada ? '#15803d' : '#64748b',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                            }}
                          >
                            {estaAsignada ? <Check size={13} /> : <X size={13} />}
                            {estaAsignada ? 'Habilitada en Menú' : 'No asignada'}
                          </span>
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <button
                            onClick={() =>
                              handleTogglePermiso(p.id_opcion, 'puede_consultar', p.puede_consultar)
                            }
                            disabled={!estaAsignada}
                            style={{
                              ...styles.permBtn,
                              backgroundColor: p.puede_consultar ? '#dcfce7' : '#fee2e2',
                              color: p.puede_consultar ? '#16a34a' : '#dc2626',
                              cursor: estaAsignada ? 'pointer' : 'not-allowed',
                              opacity: estaAsignada ? 1 : 0.4,
                            }}
                            title={
                              estaAsignada
                                ? 'Cambiar permiso granular de consulta'
                                : 'Habilita primero la opción desde "Configurar Módulos y Opciones"'
                            }
                          >
                            {p.puede_consultar ? <Check size={16} /> : <X size={16} />}
                          </button>
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <button
                            onClick={() =>
                              handleTogglePermiso(p.id_opcion, 'puede_crear', p.puede_crear)
                            }
                            disabled={!estaAsignada}
                            style={{
                              ...styles.permBtn,
                              backgroundColor: p.puede_crear ? '#dcfce7' : '#fee2e2',
                              color: p.puede_crear ? '#16a34a' : '#dc2626',
                              cursor: estaAsignada ? 'pointer' : 'not-allowed',
                              opacity: estaAsignada ? 1 : 0.4,
                            }}
                            title={
                              estaAsignada
                                ? 'Cambiar permiso granular de creación'
                                : 'Habilita primero la opción desde "Configurar Módulos y Opciones"'
                            }
                          >
                            {p.puede_crear ? <Check size={16} /> : <X size={16} />}
                          </button>
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <button
                            onClick={() =>
                              handleTogglePermiso(p.id_opcion, 'puede_editar', p.puede_editar)
                            }
                            disabled={!estaAsignada}
                            style={{
                              ...styles.permBtn,
                              backgroundColor: p.puede_editar ? '#dcfce7' : '#fee2e2',
                              color: p.puede_editar ? '#16a34a' : '#dc2626',
                              cursor: estaAsignada ? 'pointer' : 'not-allowed',
                              opacity: estaAsignada ? 1 : 0.4,
                            }}
                            title={
                              estaAsignada
                                ? 'Cambiar permiso granular de edición'
                                : 'Habilita primero la opción desde "Configurar Módulos y Opciones"'
                            }
                          >
                            {p.puede_editar ? <Check size={16} /> : <X size={16} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: MÓDULOS DEL SISTEMA */}
      {activeTab === 'modulos' && (
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h3 style={styles.cardTitle}>Catálogo de Módulos del Sistema</h3>
              <p style={styles.cardSubtitle}>
                Agrupadores principales del menú lateral en la tabla <code>modulos</code>
              </p>
            </div>
            <button onClick={openCreateModuloModal} style={styles.actionBtnPrimary}>
              <Plus size={15} /> + Nuevo Módulo
            </button>
          </div>

          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>ID</th>
                  <th style={styles.th}>Código</th>
                  <th style={styles.th}>Nombre del Módulo</th>
                  <th style={styles.th}>Orden</th>
                  <th style={styles.th}>Estado</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {modulos.map((m) => (
                  <tr key={m.id} style={styles.tr}>
                    <td style={styles.td}>#{m.id}</td>
                    <td style={styles.td}>
                      <span style={styles.moduleTag}>{m.codigo}</span>
                    </td>
                    <td style={styles.td}>
                      <strong>{m.nombre}</strong>
                    </td>
                    <td style={styles.td}>{m.orden}</td>
                    <td style={styles.td}>
                      <span
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: m.activo !== false ? '#dcfce7' : '#fee2e2',
                          color: m.activo !== false ? '#15803d' : '#b91c1c',
                        }}
                      >
                        {m.activo !== false ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td style={{ ...styles.td, textAlign: 'right' }}>
                      <button onClick={() => openEditModuloModal(m)} style={styles.smallEditBtn}>
                        <Edit3 size={13} /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: OPCIONES Y RUTAS */}
      {activeTab === 'opciones' && (
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h3 style={styles.cardTitle}>Opciones y Vistas del Sistema</h3>
              <p style={styles.cardSubtitle}>
                Rutas operativas vinculadas a cada módulo en la tabla <code>opciones</code>
              </p>
            </div>
            <button onClick={openCreateOpcionModal} style={styles.actionBtnPrimary}>
              <Plus size={15} /> + Nueva Opción
            </button>
          </div>

          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.trHead}>
                  <th style={styles.th}>ID</th>
                  <th style={styles.th}>Módulo</th>
                  <th style={styles.th}>Nombre de Opción</th>
                  <th style={styles.th}>Ruta Frontend</th>
                  <th style={styles.th}>Estado</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {opciones.map((o) => (
                  <tr key={o.id} style={styles.tr}>
                    <td style={styles.td}>#{o.id}</td>
                    <td style={styles.td}>
                      <span style={styles.moduleTag}>{o.modulo_nombre}</span>
                    </td>
                    <td style={styles.td}>
                      <strong>{normalizarNombreOpcionVisual(o.nombre, o.ruta)}</strong>
                    </td>
                    <td style={styles.td}>
                      <code style={{ fontSize: '0.8rem', color: '#2563eb' }}>{o.ruta}</code>
                    </td>
                    <td style={styles.td}>
                      <button
                        onClick={() => handleToggleOpcion(o)}
                        style={{
                          padding: '0.22rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          border: 'none',
                          cursor: 'pointer',
                          backgroundColor: o.activo ? '#dcfce7' : '#fee2e2',
                          color: o.activo ? '#15803d' : '#b91c1c',
                        }}
                      >
                        {o.activo ? 'ACTIVA' : 'INACTIVA'}
                      </button>
                    </td>
                    <td style={{ ...styles.td, textAlign: 'right' }}>
                      <button onClick={() => openEditOpcionModal(o)} style={styles.smallEditBtn}>
                        <Edit3 size={13} /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURAR MÓDULOS Y OPCIONES DEL ROL (CHECKBOXES DESPLEGABLES) */}
      <Modal
        isOpen={isAsignacionModalOpen}
        onClose={() => setIsAsignacionModalOpen(false)}
        title={`Configurar Módulos y Opciones • ${formatRolTitle(rolSeleccionado)}`}
        subtitle="Marca un módulo para desplegar y elegir qué opciones estarán visibles en el menú de este rol, sin alterar sus permisos granulares CRUD."
        icon={<Sliders size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="640px"
      >
        <form onSubmit={handleSaveAsignacionesModal} style={styles.modalForm}>
          <div style={styles.modalHelperBanner}>
            <span>
              Al marcar un módulo se despliegan sus opciones internas. Si desmarcas el módulo completo, se quitan y colapsan todas sus opciones para este perfil.
            </span>
          </div>

          <div style={styles.modulosAccordionList}>
            {modulosConOpcionesDelRol.map((mod, modIdx) => {
              const opcionesMarcadasCount = mod.opciones.filter((o) =>
                draftOpcionesAsignadas.has(o.id_opcion)
              ).length;
              const moduloMarcado = opcionesMarcadasCount > 0;
              const estaDesplegado = moduloMarcado && expandedModulos.has(mod.id_modulo);
              const isLastModulo = modIdx === modulosConOpcionesDelRol.length - 1;

              return (
                <div
                  key={mod.id_modulo}
                  style={{
                    ...styles.moduloAccordionItem,
                    borderColor: moduloMarcado ? '#93c5fd' : '#e2e8f0',
                    backgroundColor: moduloMarcado ? '#f8fafc' : '#ffffff',
                    marginBottom: isLastModulo ? 0 : '0.85rem',
                  }}
                >
                  {/* Cabecera del Módulo con Checkbox Principal */}
                  <div style={styles.moduloAccordionHeader}>
                    <label style={styles.moduloCheckboxLabel}>
                      <input
                        type="checkbox"
                        checked={moduloMarcado}
                        onChange={() => handleToggleModuloCheckbox(mod.id_modulo, mod.opciones)}
                        style={styles.checkboxInput}
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                        <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                          {mod.modulo_nombre}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: '#64748b', lineHeight: 1.25 }}>
                          {moduloMarcado
                            ? `${opcionesMarcadasCount} de ${mod.opciones.length} opción(es) activa(s)`
                            : 'Módulo desactivado para este rol'}
                        </span>
                      </div>
                    </label>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                      <span
                        style={{
                          padding: '0.22rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          backgroundColor: moduloMarcado ? '#dbeafe' : '#f1f5f9',
                          color: moduloMarcado ? '#1d4ed8' : '#64748b',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {opcionesMarcadasCount}/{mod.opciones.length}
                      </span>
                      {moduloMarcado && (
                        <button
                          type="button"
                          onClick={() => handleToggleExpandModulo(mod.id_modulo, moduloMarcado)}
                          style={styles.expandToggleBtn}
                          title={estaDesplegado ? 'Contraer opciones' : 'Desplegar opciones'}
                        >
                          {estaDesplegado ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Lista Desplegable de Opciones Internas del Módulo */}
                  {estaDesplegado && (
                    <div style={styles.opcionesAccordionBody}>
                      {mod.opciones.map((opc, opcIdx) => {
                        const opcionMarcada = draftOpcionesAsignadas.has(opc.id_opcion);
                        const nombreLimpio = normalizarNombreOpcionVisual(
                          opc.opcion_nombre,
                          opc.opcion_ruta
                        );
                        const isLastOpcion = opcIdx === mod.opciones.length - 1;
                        return (
                          <label
                            key={opc.id_opcion}
                            style={{
                              ...styles.opcionCheckboxRow,
                              backgroundColor: opcionMarcada ? '#ffffff' : '#f8fafc',
                              borderColor: opcionMarcada ? '#bfdbfe' : '#e2e8f0',
                              marginBottom: isLastOpcion ? 0 : '0.5rem',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                              <input
                                type="checkbox"
                                checked={opcionMarcada}
                                onChange={() =>
                                  handleToggleOpcionCheckbox(
                                    mod.id_modulo,
                                    opc.id_opcion,
                                    mod.opciones
                                  )
                                }
                                style={styles.checkboxInput}
                              />
                              <span
                                style={{
                                  fontSize: '0.86rem',
                                  fontWeight: opcionMarcada ? 700 : 500,
                                  color: opcionMarcada ? '#0f172a' : '#64748b',
                                  lineHeight: 1.3,
                                  wordBreak: 'break-word',
                                }}
                              >
                                {nombreLimpio}
                              </span>
                            </div>
                            {opc.opcion_ruta && (
                              <code
                                style={{
                                  fontSize: '0.73rem',
                                  color: '#2563eb',
                                  backgroundColor: '#eff6ff',
                                  padding: '0.15rem 0.45rem',
                                  borderRadius: '6px',
                                  border: '1px solid #dbeafe',
                                  flexShrink: 0,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {opc.opcion_ruta}
                              </code>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div style={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setIsAsignacionModalOpen(false)}
              disabled={savingAsignaciones}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={savingAsignaciones} style={styles.submitBtn}>
              <Check size={16} />
              {savingAsignaciones ? 'Guardando cambios...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL CREAR / EDITAR ROL */}
      <Modal
        isOpen={isRolModalOpen}
        onClose={() => setIsRolModalOpen(false)}
        title={editingRolId ? 'Editar Rol del Sistema' : 'Crear Nuevo Rol'}
        subtitle="Gestiona los perfiles de acceso de la plataforma para cualquier tipo de negocio"
        icon={<Shield size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="480px"
      >
        <form onSubmit={handleSaveRol} style={styles.modalForm}>
          <div>
            <label style={styles.label}>Nombre Código del Rol *</label>
            <input
              type="text"
              required
              placeholder="Ej. RECEPCIONISTA, ESPECIALISTA, ADMINISTRADOR"
              value={rolForm.nombre}
              onChange={(e) => setRolForm({ ...rolForm, nombre: e.target.value.toUpperCase() })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Descripción Funcional</label>
            <input
              type="text"
              placeholder="Descripción breve de responsabilidades en el negocio..."
              value={rolForm.descripcion}
              onChange={(e) => setRolForm({ ...rolForm, descripcion: e.target.value })}
              style={styles.input}
            />
          </div>

          {!editingRolId && (
            <div>
              <label style={styles.label}>Clonar Permisos Base Desde (Opcional)</label>
              <select
                value={rolForm.clonar_id_rol}
                onChange={(e) => setRolForm({ ...rolForm, clonar_id_rol: e.target.value })}
                style={styles.input}
              >
                <option value="">-- Inicializar con permisos de consulta básicos --</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatRolTitle(r)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div style={styles.modalFooter}>
            <button type="button" onClick={() => setIsRolModalOpen(false)} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting ? 'Guardando...' : editingRolId ? 'Guardar Rol' : 'Crear Rol'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL CREAR / EDITAR MÓDULO */}
      <Modal
        isOpen={isModuloModalOpen}
        onClose={() => setIsModuloModalOpen(false)}
        title={editingModuloId ? 'Editar Módulo' : 'Registrar Nuevo Módulo'}
        subtitle="Administra los módulos principales en la tabla modulos"
        icon={<Layers size={20} color="#7c3aed" />}
        iconBgColor="#f5f3ff"
        maxWidth="480px"
      >
        <form onSubmit={handleSaveModulo} style={styles.modalForm}>
          <div>
            <label style={styles.label}>Nombre Visible del Módulo *</label>
            <input
              type="text"
              required
              placeholder="Ej. Gestión Operativa"
              value={moduloForm.nombre}
              onChange={(e) => setModuloForm({ ...moduloForm, nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={styles.label}>Código Interno *</label>
              <input
                type="text"
                required
                placeholder="Ej. OPERACION"
                value={moduloForm.codigo}
                onChange={(e) => setModuloForm({ ...moduloForm, codigo: e.target.value.toUpperCase() })}
                style={styles.input}
              />
            </div>

            <div>
              <label style={styles.label}>Orden</label>
              <input
                type="number"
                min={1}
                value={moduloForm.orden}
                onChange={(e) => setModuloForm({ ...moduloForm, orden: Number(e.target.value) })}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={() => setIsModuloModalOpen(false)} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting ? 'Guardando...' : editingModuloId ? 'Guardar Módulo' : 'Crear Módulo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL CREAR / EDITAR OPCIÓN */}
      <Modal
        isOpen={isOpcionModalOpen}
        onClose={() => setIsOpcionModalOpen(false)}
        title={editingOpcionId ? 'Editar Opción del Sistema' : 'Registrar Nueva Opción'}
        subtitle="Añade o modifica rutas de navegación en la tabla opciones"
        icon={<ListChecks size={20} color="#059669" />}
        iconBgColor="#ecfdf5"
        maxWidth="480px"
      >
        <form onSubmit={handleSaveOpcion} style={styles.modalForm}>
          <div>
            <label style={styles.label}>Módulo Padre *</label>
            <select
              required
              value={opcionForm.id_modulo}
              onChange={(e) => setOpcionForm({ ...opcionForm, id_modulo: e.target.value })}
              style={styles.input}
            >
              <option value="">-- Seleccionar módulo --</option>
              {modulos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} ({m.codigo})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.label}>Nombre de la Opción *</label>
            <input
              type="text"
              required
              placeholder="Ej. Agenda de Turnos"
              value={opcionForm.nombre}
              onChange={(e) => setOpcionForm({ ...opcionForm, nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Ruta Frontend *</label>
            <input
              type="text"
              required
              placeholder="Ej. /agenda"
              value={opcionForm.ruta}
              onChange={(e) => setOpcionForm({ ...opcionForm, ruta: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.modalFooter}>
            <button type="button" onClick={() => setIsOpcionModalOpen(false)} style={styles.cancelBtn}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} style={styles.submitBtn}>
              {submitting ? 'Guardando...' : editingOpcionId ? 'Guardar Opción' : 'Crear Opción'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    backgroundColor: '#ffffff',
    padding: '1.25rem 1.5rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  title: {
    fontSize: '1.4rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.9rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0',
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    color: '#334155',
    padding: '0.5rem 1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  successBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    color: '#16a34a',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.9rem',
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    fontSize: '0.9rem',
  },
  rolesBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    backgroundColor: '#ffffff',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    flexWrap: 'wrap',
  },
  rolesPills: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  rolePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.45rem 1rem',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  cardHeader: {
    marginBottom: '1.25rem',
    paddingBottom: '0.75rem',
    borderBottom: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem',
  },
  configureModulesBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 0.95rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(37, 99, 235, 0.2)',
  },
  actionBtnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#2563eb',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 0.9rem',
    borderRadius: '8px',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  actionBtnSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    backgroundColor: '#0f172a',
    border: 'none',
    color: '#ffffff',
    padding: '0.5rem 0.9rem',
    borderRadius: '8px',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabsBar: {
    display: 'flex',
    gap: '0.5rem',
    borderBottom: '1px solid #e2e8f0',
    paddingBottom: '0.5rem',
    flexWrap: 'wrap',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1rem',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: '#ffffff',
  },
  iconEditBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '30px',
    height: '30px',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    color: '#475569',
    cursor: 'pointer',
  },
  smallEditBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.45rem 0.8rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#1e293b',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.9rem',
  },
  modalHelperBanner: {
    padding: '0.7rem 0.9rem',
    borderRadius: '8px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1e40af',
    fontSize: '0.81rem',
    lineHeight: 1.45,
    flexShrink: 0,
  },
  modulosAccordionList: {
    display: 'block',
    maxHeight: '52vh',
    overflowY: 'auto',
    overflowX: 'hidden',
    padding: '0.2rem 0.35rem 0.2rem 0.1rem',
  },
  moduloAccordionItem: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    border: '1.5px solid #e2e8f0',
    borderRadius: '12px',
    position: 'relative',
  },
  moduloAccordionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.85rem 1rem',
    gap: '0.75rem',
    boxSizing: 'border-box',
  },
  moduloCheckboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    cursor: 'pointer',
    flex: 1,
    minWidth: 0,
  },
  checkboxInput: {
    width: '17px',
    height: '17px',
    accentColor: '#2563eb',
    cursor: 'pointer',
    flexShrink: 0,
  },
  expandToggleBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    cursor: 'pointer',
    flexShrink: 0,
  },
  opcionesAccordionBody: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.75rem 1rem 0.85rem 1.75rem',
    borderTop: '1px solid #e2e8f0',
    backgroundColor: '#f1f5f9',
    borderBottomLeftRadius: '10px',
    borderBottomRightRadius: '10px',
  },
  opcionCheckboxRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.65rem',
    flexWrap: 'wrap',
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.6rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    cursor: 'pointer',
  },
  label: {
    display: 'block',
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
  },
  input: {
    width: '100%',
    padding: '0.62rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
    paddingTop: '0.75rem',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    padding: '0.55rem 1rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0 0',
    fontSize: '0.85rem',
    color: '#64748b',
  },
  tableResponsive: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '1px solid #e2e8f0',
  },
  th: {
    padding: '0.75rem 0.6rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748b',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.75rem 0.6rem',
    fontSize: '0.85rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  moduleTag: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  permBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import { Sede, Usuario, Tenant } from '../types';
import { useAuth } from '../context/AuthContext';
import { useRubroConfig } from '../utils/rubro';
import {
  Building2,
  MapPin,
  Phone,
  Plus,
  Edit3,
  Users,
  Camera,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Loader2,
  Sparkles,
  X,
  Save,
  Check,
  UserCheck,
} from 'lucide-react';

const MAX_IMAGE_SIZE_MB = 5;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

export const FranquiciaPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { rubro } = useRubroConfig(currentUser?.tenant_id);
  const profSing = rubro.profesionalSingular || 'Especialista';
  const profPlur = rubro.profesionalPlural || 'Especialistas';

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [personal, setPersonal] = useState<Usuario[]>([]);
  const [totalSedes, setTotalSedes] = useState<number>(1);
  const [maxSedes, setMaxSedes] = useState<number>(1);
  const [esFranquicia, setEsFranquicia] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'sedes' | 'personal'>('sedes');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Estados Modal Crear/Editar Sede
  const [isSedeModalOpen, setIsSedeModalOpen] = useState(false);
  const [editingSede, setEditingSede] = useState<Sede | null>(null);
  const [savingSede, setSavingSede] = useState(false);
  const [selectedSedeFile, setSelectedSedeFile] = useState<File | null>(null);
  const [sedePreviewUrl, setSedePreviewUrl] = useState<string>('');
  const sedeFileInputRef = useRef<HTMLInputElement | null>(null);

  const [sedeFormData, setSedeFormData] = useState({
    nombre: '',
    descripcion: '',
    direccion: '',
    telefono: '',
    ciudad: '',
    imagen_url: '',
    es_principal: false,
    estado: 'ACTIVO' as 'ACTIVO' | 'INACTIVO',
  });

  // Estados Modal Asignación Masiva de Personal por Sede
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [targetSedeForAssign, setTargetSedeForAssign] = useState<Sede | null>(null);
  const [selectedUserIdsForSede, setSelectedUserIdsForSede] = useState<string[]>([]);
  const [savingAssign, setSavingAssign] = useState(false);

  // Estado para reasignación rápida en la pestaña de personal
  const [reassigningUserId, setReassigningUserId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [negocioRes, sedesRes, personalRes] = await Promise.all([
        api.getNegocio().catch(() => ({ data: null })),
        api.getSedes(),
        api.getUsuarios().catch(() => ({ data: [] })),
      ]);

      if (negocioRes?.data) {
        setTenant(negocioRes.data);
      }

      const rawSedes = sedesRes.data || [];
      setSedes(rawSedes);
      setTotalSedes(sedesRes.total_sedes ?? rawSedes.filter((s) => s.estado === 'ACTIVO').length);
      setMaxSedes(sedesRes.max_sedes ?? negocioRes?.data?.max_sedes ?? 1);
      setEsFranquicia(Boolean(sedesRes.es_franquicia ?? negocioRes?.data?.es_franquicia));

      const rawPersonal = (personalRes?.data || []).filter(
        (u) =>
          (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN' &&
          Number(u.id_rol) !== 1
      );
      setPersonal(rawPersonal);
    } catch (err: any) {
      console.error('Error al cargar datos de franquicia:', err);
      setErrorMsg(err.message || 'Error al consultar la configuración de franquicia');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    return () => {
      if (sedePreviewUrl && sedePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(sedePreviewUrl);
      }
    };
  }, [sedePreviewUrl]);

  // Manejo de fotos y archivo
  const validateImageFile = (file: File): boolean => {
    if (!file.type.startsWith('image/') && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrorMsg('Formato no válido. Sube archivos de imagen habituales como PNG, JPG o WEBP.');
      return false;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
      setErrorMsg(`La imagen pesa ${fileSizeMB} MB y supera el límite de ${MAX_IMAGE_SIZE_MB} MB.`);
      return false;
    }
    return true;
  };

  const processSedeFile = (file?: File) => {
    if (!file) return;
    if (!validateImageFile(file)) return;
    setSelectedSedeFile(file);
    const objectUrl = URL.createObjectURL(file);
    setSedePreviewUrl(objectUrl);
  };

  const handleClearSedePhoto = () => {
    setSelectedSedeFile(null);
    setSedePreviewUrl('');
    setSedeFormData((prev) => ({ ...prev, imagen_url: '' }));
  };

  // Apertura modal crear/editar
  const handleOpenAddSede = () => {
    setEditingSede(null);
    setSedeFormData({
      nombre: '',
      descripcion: '',
      direccion: '',
      telefono: '',
      ciudad: '',
      imagen_url: '',
      es_principal: sedes.length === 0,
      estado: 'ACTIVO',
    });
    setSelectedSedeFile(null);
    setSedePreviewUrl('');
    setIsSedeModalOpen(true);
  };

  const handleOpenEditSede = (s: Sede) => {
    setEditingSede(s);
    setSedeFormData({
      nombre: s.nombre || '',
      descripcion: s.descripcion || '',
      direccion: s.direccion || '',
      telefono: s.telefono || '',
      ciudad: s.ciudad || '',
      imagen_url: s.imagen_url || '',
      es_principal: Boolean(s.es_principal),
      estado: (s.estado === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO') as 'ACTIVO' | 'INACTIVO',
    });
    setSelectedSedeFile(null);
    setSedePreviewUrl(s.imagen_url || '');
    setIsSedeModalOpen(true);
  };

  const handleSaveSede = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sedeFormData.nombre.trim()) {
      setErrorMsg('El nombre de la sucursal es obligatorio.');
      return;
    }
    setSavingSede(true);
    setErrorMsg(null);
    try {
      let finalImagenUrl = sedeFormData.imagen_url;

      if (editingSede) {
        await api.updateSede(editingSede.id, {
          nombre: sedeFormData.nombre.trim(),
          descripcion: sedeFormData.descripcion?.trim() || null,
          direccion: sedeFormData.direccion?.trim() || null,
          telefono: sedeFormData.telefono?.trim() || null,
          ciudad: sedeFormData.ciudad?.trim() || null,
          imagen_url: finalImagenUrl || null,
          es_principal: sedeFormData.es_principal,
          estado: sedeFormData.estado,
        });

        if (selectedSedeFile) {
          const uploadRes = await api.uploadSedeImagen(editingSede.id, selectedSedeFile);
          finalImagenUrl = uploadRes.imagen_url;
        }

        setSuccessMsg('Sucursal actualizada exitosamente.');
      } else {
        const createRes = await api.createSede({
          nombre: sedeFormData.nombre.trim(),
          descripcion: sedeFormData.descripcion?.trim() || null,
          direccion: sedeFormData.direccion?.trim() || null,
          telefono: sedeFormData.telefono?.trim() || null,
          ciudad: sedeFormData.ciudad?.trim() || null,
          imagen_url: finalImagenUrl || null,
          es_principal: sedeFormData.es_principal,
          estado: sedeFormData.estado,
        });

        if (selectedSedeFile && createRes.data?.id) {
          await api.uploadSedeImagen(createRes.data.id, selectedSedeFile);
        }

        setSuccessMsg('Nueva sucursal registrada con éxito.');
      }

      setIsSedeModalOpen(false);
      setEditingSede(null);
      setSelectedSedeFile(null);
      setSedePreviewUrl('');
      setTimeout(() => setSuccessMsg(null), 3500);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar la sucursal');
    } finally {
      setSavingSede(false);
    }
  };

  // Apertura modal asignación de personal a una sede
  const handleOpenAssignModal = (s: Sede) => {
    setTargetSedeForAssign(s);
    const assignedIds = personal
      .filter((u) => String(u.sede_id) === String(s.id))
      .map((u) => String(u.id));
    setSelectedUserIdsForSede(assignedIds);
    setIsAssignModalOpen(true);
  };

  const handleToggleUserInSede = (userId: string) => {
    setSelectedUserIdsForSede((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSavePersonalAssignment = async () => {
    if (!targetSedeForAssign) return;
    setSavingAssign(true);
    setErrorMsg(null);
    try {
      await api.assignPersonalToSede(targetSedeForAssign.id, selectedUserIdsForSede);
      setSuccessMsg(`Personal asignado correctamente a ${targetSedeForAssign.nombre}.`);
      setIsAssignModalOpen(false);
      setTargetSedeForAssign(null);
      setTimeout(() => setSuccessMsg(null), 3500);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al asignar el personal a la sede');
    } finally {
      setSavingAssign(false);
    }
  };

  // Reasignación rápida individual desde la tabla de personal
  const handleQuickReassign = async (userId: string, newSedeId: string) => {
    setReassigningUserId(userId);
    setErrorMsg(null);
    try {
      const targetSedeValue = newSedeId === 'TODAS' || !newSedeId ? null : newSedeId;
      await api.reassignUsuarioSede(userId, targetSedeValue);
      setSuccessMsg('Especialista reasignado exitosamente.');
      setTimeout(() => setSuccessMsg(null), 3000);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al reasignar el especialista');
    } finally {
      setReassigningUserId(null);
    }
  };

  // Conteo de personal por sede
  const personalCountBySede = useMemo(() => {
    const map: Record<string, number> = {};
    personal.forEach((u) => {
      if (u.sede_id) {
        map[u.sede_id] = (map[u.sede_id] || 0) + 1;
      }
    });
    return map;
  }, [personal]);

  const cupoAlcanzado = totalSedes >= maxSedes;

  return (
    <div style={styles.container}>
      {/* ============================================================== */}
      {/* 1. CABECERA PRINCIPAL & CUPOS                                   */}
      {/* ============================================================== */}
      <div style={styles.header}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                border: '1px solid #bfdbfe',
              }}
            >
              <Sparkles size={13} />
              {esFranquicia ? 'Franquicia Multi-Sede' : 'Administración Multi-Sede'}
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: cupoAlcanzado ? '#fef3c7' : '#dcfce7',
                color: cupoAlcanzado ? '#b45309' : '#15803d',
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                border: cupoAlcanzado ? '1px solid #fde68a' : '1px solid #bbf7d0',
              }}
            >
              {totalSedes} de {maxSedes} sedes activas
            </span>
          </div>

          <h1 style={styles.title}>Administrar Franquicia & Sedes</h1>
          <p style={styles.subtitle}>
            {tenant?.nombre_comercial ? `${tenant.nombre_comercial} • ` : ''}
            Gestiona de forma centralizada cada uno de tus locales físicos, sus fotos de portada para reservas públicas y la asignación de {profPlur.toLowerCase()}.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            style={styles.refreshBtn}
            title="Refrescar información"
          >
            <RefreshCw size={15} className={loading ? 'spinning' : ''} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddSede}
            disabled={cupoAlcanzado}
            title={cupoAlcanzado ? `Has alcanzado tu límite contratado de ${maxSedes} sedes` : 'Registrar nueva sede'}
            style={{
              ...styles.primaryBtn,
              backgroundColor: cupoAlcanzado ? '#94a3b8' : '#2563eb',
              cursor: cupoAlcanzado ? 'not-allowed' : 'pointer',
            }}
          >
            <Plus size={16} />
            <span>+ Nueva Sucursal</span>
          </button>
        </div>
      </div>

      {/* Alertas */}
      {errorMsg && (
        <div style={styles.errorBox}>
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div style={styles.successBox}>
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. PESTAÑAS DE VISTA: SEDES vs PERSONAL                        */}
      {/* ============================================================== */}
      <div style={styles.tabsContainer}>
        <button
          type="button"
          onClick={() => setActiveTab('sedes')}
          style={{
            ...styles.tabBtn,
            ...(activeTab === 'sedes' ? styles.tabBtnActive : {}),
          }}
        >
          <Building2 size={16} />
          <span>Sucursales & Locales ({sedes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('personal')}
          style={{
            ...styles.tabBtn,
            ...(activeTab === 'personal' ? styles.tabBtnActive : {}),
          }}
        >
          <Users size={16} />
          <span>Distribución de {profPlur} ({personal.length})</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 3. TAB 1: SUCURSALES / SEDES                                    */}
      {/* ============================================================== */}
      {activeTab === 'sedes' && (
        <div>
          {loading ? (
            <div style={styles.loadingContainer}>
              <Loader2 size={32} className="spinning" color="#2563eb" />
              <p style={{ marginTop: '0.75rem', color: '#64748b', fontSize: '0.9rem' }}>
                Cargando sucursales de tu negocio...
              </p>
            </div>
          ) : sedes.length === 0 ? (
            <div style={styles.emptyContainer}>
              <Building2 size={46} color="#94a3b8" />
              <h3 style={{ margin: '0.75rem 0 0.25rem', fontSize: '1.1rem', color: '#0f172a' }}>
                No tienes sucursales registradas
              </h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '0.88rem' }}>
                Haz clic en "+ Nueva Sucursal" para habilitar tu primer local físico.
              </p>
            </div>
          ) : (
            <div style={styles.sedesGrid}>
              {sedes.map((s) => {
                const assignedCount = personalCountBySede[s.id] || s.total_personal || 0;
                const isActiva = (s.estado || '').toUpperCase() === 'ACTIVO';

                return (
                  <div key={s.id} style={styles.sedeCard}>
                    {/* Foto de portada */}
                    <div style={styles.sedeCover}>
                      {s.imagen_url ? (
                        <img src={s.imagen_url} alt={s.nombre} style={styles.sedeCoverImg} />
                      ) : (
                        <div style={styles.sedePlaceholder}>
                          <Building2 size={34} color="#94a3b8" />
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Sin foto de portada</span>
                        </div>
                      )}

                      {/* Badges superiores */}
                      <div style={styles.sedeCoverBadges}>
                        {s.es_principal ? (
                          <span style={styles.principalBadge}>⭐ Sede Principal</span>
                        ) : (
                          <span />
                        )}

                        <span
                          style={{
                            ...styles.statusBadge,
                            backgroundColor: isActiva ? 'rgba(34, 197, 94, 0.92)' : 'rgba(100, 116, 139, 0.92)',
                          }}
                        >
                          {isActiva ? 'ACTIVO' : 'PAUSADO'}
                        </span>
                      </div>
                    </div>

                    {/* Información de la Sede */}
                    <div style={styles.sedeBody}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <h3 style={styles.sedeTitle}>{s.nombre}</h3>
                        <span style={styles.assignedBadge} title={`${assignedCount} ${profPlur.toLowerCase()} asignados`}>
                          <Users size={13} />
                          <span>{assignedCount} {profPlur.toLowerCase()}</span>
                        </span>
                      </div>

                      {s.descripcion && (
                        <p style={styles.sedeDesc}>{s.descripcion}</p>
                      )}

                      <div style={styles.sedeMetaList}>
                        {s.direccion && (
                          <div style={styles.sedeMetaItem}>
                            <MapPin size={14} color="#64748b" style={{ flexShrink: 0 }} />
                            <span>
                              {s.direccion}
                              {s.ciudad ? ` • ${s.ciudad}` : ''}
                            </span>
                          </div>
                        )}

                        {s.telefono && (
                          <div style={styles.sedeMetaItem}>
                            <Phone size={14} color="#64748b" style={{ flexShrink: 0 }} />
                            <span>{s.telefono}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Acciones de la Sede */}
                    <div style={styles.sedeFooter}>
                      <button
                        type="button"
                        onClick={() => handleOpenAssignModal(s)}
                        style={styles.secondaryBtn}
                        title={`Asignar ${profPlur.toLowerCase()} a esta sede`}
                      >
                        <UserCheck size={14} />
                        <span>Asignar Personal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditSede(s)}
                        style={styles.editBtn}
                        title="Editar datos y foto de la sede"
                      >
                        <Edit3 size={14} />
                        <span>Editar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. TAB 2: DISTRIBUCIÓN DE PERSONAL / ESPECIALISTAS             */}
      {/* ============================================================== */}
      {activeTab === 'personal' && (
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={styles.iconCircle}>
              <Users size={22} color="#2563eb" />
            </div>
            <div>
              <h3 style={styles.cardTitle}>Distribución de {profPlur} por Sede</h3>
              <p style={styles.cardSubtitle}>
                Reasigna a cada miembro de tu equipo a un local físico específico o mantenlo disponible para todo el negocio.
              </p>
            </div>
          </div>

          {loading ? (
            <div style={styles.loadingContainer}>
              <Loader2 size={28} className="spinning" color="#2563eb" />
            </div>
          ) : personal.length === 0 ? (
            <div style={styles.emptyContainer}>
              <Users size={40} color="#94a3b8" />
              <p style={{ margin: '0.5rem 0 0', fontWeight: 600, color: '#475569' }}>
                No hay {profPlur.toLowerCase()} registrados en el sistema.
              </p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>{profSing}</th>
                    <th style={styles.th}>Contacto</th>
                    <th style={styles.th}>Rol</th>
                    <th style={styles.th}>Sede Actual</th>
                    <th style={styles.th}>Reasignar Sede</th>
                  </tr>
                </thead>
                <tbody>
                  {personal.map((u) => {
                    const sedeActual = sedes.find((s) => String(s.id) === String(u.sede_id));
                    const isReassigning = reassigningUserId === String(u.id);

                    return (
                      <tr key={u.id} style={styles.tr}>
                        <td style={styles.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={styles.avatarCircle}>
                              {(u.nombre || u.nombre_completo || 'U')[0].toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, color: '#0f172a' }}>
                                {u.nombre || u.nombre_completo || 'Sin nombre'}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                {u.email || u.correo}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td style={styles.td}>
                          <div style={{ fontSize: '0.85rem', color: '#334155' }}>
                            {u.telefono || 'Sin teléfono'}
                          </div>
                        </td>

                        <td style={styles.td}>
                          <span style={styles.roleBadge}>
                            {u.rol || u.rol_nombre || 'BARBER'}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {sedeActual ? (
                            <span style={styles.sedeBadge}>
                              <Building2 size={13} />
                              <span>{sedeActual.nombre}</span>
                            </span>
                          ) : (
                            <span style={styles.sedeGeneralBadge}>
                              Todas las sedes / General
                            </span>
                          )}
                        </td>

                        <td style={styles.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <select
                              value={u.sede_id ? String(u.sede_id) : 'TODAS'}
                              disabled={isReassigning}
                              onChange={(e) => handleQuickReassign(String(u.id), e.target.value)}
                              style={styles.selectSmall}
                            >
                              <option value="TODAS">General (Todas las sedes)</option>
                              {sedes.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.nombre} {s.es_principal ? '(Principal)' : ''}
                                </option>
                              ))}
                            </select>

                            {isReassigning && (
                              <Loader2 size={16} className="spinning" color="#2563eb" />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. MODAL CREAR / EDITAR SEDE                                   */}
      {/* ============================================================== */}
      {isSedeModalOpen && (
        <div style={styles.modalOverlay} onClick={() => !savingSede && setIsSedeModalOpen(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={styles.modalIconWrap}>
                  <Building2 size={20} color="#2563eb" />
                </div>
                <div>
                  <h3 style={styles.modalTitle}>
                    {editingSede ? 'Editar Sucursal' : 'Nueva Sucursal'}
                  </h3>
                  <p style={styles.modalSubtitle}>
                    {editingSede ? 'Modifica los datos y foto de la sede' : 'Registra un nuevo local para tu franquicia'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSedeModalOpen(false)}
                disabled={savingSede}
                style={styles.closeBtn}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSede} style={styles.modalBody}>
              {/* Foto de portada */}
              <div>
                <label style={styles.label}>Foto de Portada del Local (Fachada / Instalaciones)</label>
                <input
                  ref={sedeFileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={(e) => processSedeFile(e.target.files?.[0])}
                  style={{ display: 'none' }}
                />

                <div
                  onClick={() => sedeFileInputRef.current?.click()}
                  style={styles.dropzone}
                >
                  {sedePreviewUrl ? (
                    <div style={{ position: 'relative' }}>
                      <img
                        src={sedePreviewUrl}
                        alt="Vista previa de la sede"
                        style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: '8px' }}
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClearSedePhoto();
                        }}
                        style={styles.trashPhotoBtn}
                      >
                        <Trash2 size={13} />
                        <span>Quitar foto</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: '#64748b' }}>
                      <Camera size={26} color="#2563eb" />
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a' }}>
                        Toca aquí para subir la foto del local
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        Formatos: JPG, PNG o WEBP hasta 5MB (almacenamiento flexible en Supabase)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Nombre de la sede */}
              <div>
                <label style={styles.label}>Nombre de la Sucursal *</label>
                <input
                  type="text"
                  required
                  value={sedeFormData.nombre}
                  onChange={(e) => setSedeFormData({ ...sedeFormData, nombre: e.target.value })}
                  placeholder="Ej. Sede Norte - Unicentro"
                  style={styles.input}
                />
              </div>

              {/* Descripción corta */}
              <div>
                <label style={styles.label}>Descripción Corta o Referencia</label>
                <input
                  type="text"
                  value={sedeFormData.descripcion}
                  onChange={(e) => setSedeFormData({ ...sedeFormData, descripcion: e.target.value })}
                  placeholder="Ej. Local 204, frente a la plazoleta de café. Estacionamiento disponible."
                  style={styles.input}
                />
              </div>

              {/* Dirección y Teléfono */}
              <div style={styles.formRow}>
                <div style={{ flex: 1.2 }}>
                  <label style={styles.label}>Dirección Física</label>
                  <div style={styles.inputIconWrapper}>
                    <MapPin size={16} color="#94a3b8" />
                    <input
                      type="text"
                      value={sedeFormData.direccion}
                      onChange={(e) => setSedeFormData({ ...sedeFormData, direccion: e.target.value })}
                      placeholder="Calle 127 # 15-02"
                      style={styles.inputInner}
                    />
                  </div>
                </div>

                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Teléfono</label>
                  <div style={styles.inputIconWrapper}>
                    <Phone size={16} color="#94a3b8" />
                    <input
                      type="tel"
                      value={sedeFormData.telefono}
                      onChange={(e) => setSedeFormData({ ...sedeFormData, telefono: e.target.value })}
                      placeholder="3101234567"
                      style={styles.inputInner}
                    />
                  </div>
                </div>
              </div>

              {/* Ciudad y Estado */}
              <div style={styles.formRow}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Ciudad</label>
                  <input
                    type="text"
                    value={sedeFormData.ciudad}
                    onChange={(e) => setSedeFormData({ ...sedeFormData, ciudad: e.target.value })}
                    placeholder="Bogotá, Medellín, etc."
                    style={styles.input}
                  />
                </div>

                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Estado de Operación</label>
                  <select
                    value={sedeFormData.estado}
                    onChange={(e) => setSedeFormData({ ...sedeFormData, estado: e.target.value as 'ACTIVO' | 'INACTIVO' })}
                    style={styles.input}
                  >
                    <option value="ACTIVO">ACTIVO (Visible para clientes en reservas)</option>
                    <option value="INACTIVO">INACTIVO (Pausada temporalmente)</option>
                  </select>
                </div>
              </div>

              {/* Checkbox Sede Principal */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                <input
                  type="checkbox"
                  id="es_principal_chk"
                  checked={sedeFormData.es_principal}
                  onChange={(e) => setSedeFormData({ ...sedeFormData, es_principal: e.target.checked })}
                  style={{ width: 16, height: 16, cursor: 'pointer', accentColor: '#2563eb' }}
                />
                <label htmlFor="es_principal_chk" style={{ fontSize: '0.85rem', color: '#334155', cursor: 'pointer', fontWeight: 600 }}>
                  Marcar como Sede Principal del negocio
                </label>
              </div>

              {/* Botones de acción */}
              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setIsSedeModalOpen(false)}
                  disabled={savingSede}
                  style={styles.cancelBtn}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={savingSede}
                  style={styles.submitBtn}
                >
                  {savingSede ? (
                    <>
                      <Loader2 size={16} className="spinning" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>{editingSede ? 'Guardar Cambios' : 'Crear Sucursal'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. MODAL ASIGNACIÓN DE PERSONAL A LA SEDE                      */}
      {/* ============================================================== */}
      {isAssignModalOpen && targetSedeForAssign && (
        <div style={styles.modalOverlay} onClick={() => !savingAssign && setIsAssignModalOpen(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={styles.modalIconWrap}>
                  <Users size={20} color="#2563eb" />
                </div>
                <div>
                  <h3 style={styles.modalTitle}>
                    Asignar Personal a {targetSedeForAssign.nombre}
                  </h3>
                  <p style={styles.modalSubtitle}>
                    Selecciona los {profPlur.toLowerCase()} que atenderán en esta sucursal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                disabled={savingAssign}
                style={styles.closeBtn}
              >
                <X size={18} />
              </button>
            </div>

            <div style={styles.modalBody}>
              {personal.length === 0 ? (
                <p style={{ color: '#64748b', fontSize: '0.88rem' }}>
                  No hay {profPlur.toLowerCase()} registrados en el sistema.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '350px', overflowY: 'auto' }}>
                  {personal.map((u) => {
                    const isSelected = selectedUserIdsForSede.includes(String(u.id));
                    const currentOtherSede =
                      u.sede_id && String(u.sede_id) !== String(targetSedeForAssign.id)
                        ? sedes.find((s) => String(s.id) === String(u.sede_id))
                        : null;

                    return (
                      <div
                        key={u.id}
                        onClick={() => handleToggleUserInSede(String(u.id))}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            style={{ width: 17, height: 17, accentColor: '#2563eb', cursor: 'pointer' }}
                          />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>
                              {u.nombre || u.nombre_completo || 'Sin nombre'}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              {u.email || u.correo} {u.telefono ? ` • ${u.telefono}` : ''}
                            </div>
                          </div>
                        </div>

                        {currentOtherSede && !isSelected && (
                          <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 600 }}>
                            Asignado en: {currentOtherSede.nombre}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  disabled={savingAssign}
                  style={styles.cancelBtn}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={handleSavePersonalAssignment}
                  disabled={savingAssign}
                  style={styles.submitBtn}
                >
                  {savingAssign ? (
                    <>
                      <Loader2 size={16} className="spinning" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      <span>Guardar Asignaciones ({selectedUserIdsForSede.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    maxWidth: '1050px',
    margin: '0 auto',
    width: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    backgroundColor: '#ffffff',
    padding: '1.5rem',
    borderRadius: '14px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  title: {
    fontSize: '1.45rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    fontSize: '0.88rem',
    color: '#64748b',
    margin: '0.35rem 0 0 0',
    lineHeight: 1.45,
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#334155',
    padding: '0.55rem 0.95rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.6rem 1.15rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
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
    fontSize: '0.88rem',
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
    fontSize: '0.88rem',
  },
  tabsContainer: {
    display: 'flex',
    gap: '0.5rem',
    borderBottom: '1px solid #e2e8f0',
    paddingBottom: '0.5rem',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1.1rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#64748b',
    fontWeight: 600,
    fontSize: '0.88rem',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabBtnActive: {
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    fontWeight: 700,
  },
  loadingContainer: {
    padding: '3rem',
    textAlign: 'center',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #f1f5f9',
  },
  emptyContainer: {
    padding: '3rem',
    textAlign: 'center',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #f1f5f9',
  },
  sedesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
    gap: '1.25rem',
  },
  sedeCard: {
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  sedeCover: {
    position: 'relative',
    height: 150,
    backgroundColor: '#f1f5f9',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sedeCoverImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  sedePlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  sedeCoverBadges: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  principalBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.95)',
    color: '#ffffff',
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backdropFilter: 'blur(4px)',
  },
  statusBadge: {
    color: '#ffffff',
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '0.72rem',
    fontWeight: 700,
    backdropFilter: 'blur(4px)',
  },
  sedeBody: {
    padding: '1.15rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.55rem',
    flex: 1,
  },
  sedeTitle: {
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: 750,
    color: '#0f172a',
  },
  assignedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    padding: '2px 7px',
    borderRadius: '6px',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    fontSize: '0.72rem',
    fontWeight: 700,
  },
  sedeDesc: {
    margin: 0,
    fontSize: '0.82rem',
    color: '#64748b',
    lineHeight: 1.45,
  },
  sedeMetaList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
    marginTop: '0.4rem',
  },
  sedeMetaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: '0.8rem',
    color: '#475569',
  },
  sedeFooter: {
    padding: '0.85rem 1.15rem',
    borderTop: '1px solid #f1f5f9',
    backgroundColor: '#fafafa',
    display: 'flex',
    gap: '0.5rem',
  },
  secondaryBtn: {
    flex: 1.2,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    padding: '0.45rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #bfdbfe',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    fontWeight: 600,
    fontSize: '0.8rem',
    cursor: 'pointer',
  },
  editBtn: {
    flex: 0.8,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    padding: '0.45rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    fontWeight: 600,
    fontSize: '0.8rem',
    cursor: 'pointer',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.75rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    marginBottom: '1.25rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #f1f5f9',
  },
  iconCircle: {
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  cardSubtitle: {
    margin: '0.2rem 0 0',
    fontSize: '0.82rem',
    color: '#64748b',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  th: {
    padding: '0.75rem 1rem',
    fontSize: '0.8rem',
    fontWeight: 700,
    color: '#475569',
    borderBottom: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.85rem 1rem',
    fontSize: '0.88rem',
    verticalAlign: 'middle',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.85rem',
  },
  roleBadge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '12px',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  sedeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '3px 8px',
    borderRadius: '6px',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '0.8rem',
    fontWeight: 600,
    border: '1px solid #bbf7d0',
  },
  sedeGeneralBadge: {
    display: 'inline-block',
    padding: '3px 8px',
    borderRadius: '6px',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: '0.78rem',
    border: '1px dashed #cbd5e1',
  },
  selectSmall: {
    padding: '0.4rem 0.65rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    fontSize: '0.82rem',
    color: '#0f172a',
    outline: 'none',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '1rem',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    maxWidth: 540,
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
    border: '1px solid #e2e8f0',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid #f1f5f9',
  },
  modalIconWrap: {
    width: 36,
    height: 36,
    borderRadius: '8px',
    backgroundColor: '#eff6ff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    margin: 0,
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  modalSubtitle: {
    margin: 0,
    fontSize: '0.8rem',
    color: '#64748b',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#94a3b8',
    padding: 4,
    borderRadius: 6,
  },
  modalBody: {
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  dropzone: {
    border: '2px dashed #cbd5e1',
    borderRadius: '10px',
    padding: '1rem',
    textAlign: 'center',
    cursor: 'pointer',
    backgroundColor: '#f8fafc',
    position: 'relative',
    overflow: 'hidden',
  },
  trashPhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    padding: '4px 8px',
    fontSize: '0.75rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    display: 'block',
    fontSize: '0.84rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.4rem',
  },
  input: {
    width: '100%',
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    boxSizing: 'border-box',
    outline: 'none',
  },
  formRow: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  inputIconWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0 0.85rem',
    backgroundColor: '#ffffff',
  },
  inputInner: {
    flex: 1,
    border: 'none',
    padding: '0.65rem 0',
    fontSize: '0.9rem',
    color: '#0f172a',
    outline: 'none',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.75rem',
    paddingTop: '1rem',
    borderTop: '1px solid #f1f5f9',
  },
  cancelBtn: {
    padding: '0.6rem 1.2rem',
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
    gap: '0.5rem',
    padding: '0.6rem 1.3rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
  },
};

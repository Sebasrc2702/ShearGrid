import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { ResumenCajaDiario, LiquidacionBarbero } from '../types';
import { useAuth } from '../context/AuthContext';
import { useRubroConfig } from '../utils/rubro';
import { Modal } from '../components/Modal';
import {
  DollarSign,
  Calendar as CalendarIcon,
  RefreshCw,
  Users,
  PieChart,
  Percent,
  Sliders,
  AlertCircle,
  Building2,
  Receipt,
  UserCheck,
  CheckCircle2,
  Edit3,
  Check,
} from 'lucide-react';

export const RepartoIngresosPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { rubro } = useRubroConfig(currentUser?.tenant_id);

  const [selectedFecha, setSelectedFecha] = useState<string>(hoyEnBogota());
  const [resumen, setResumen] = useState<ResumenCajaDiario | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal para Parametrización Rápida de Esquema por Especialista
  const [isEsquemaModalOpen, setIsEsquemaModalOpen] = useState<boolean>(false);
  const [editingEspecialista, setEditingEspecialista] = useState<LiquidacionBarbero | null>(null);
  const [submittingEsquema, setSubmittingEsquema] = useState<boolean>(false);
  const [formEsquema, setFormEsquema] = useState({
    tipo_comision: 'PORCENTAJE',
    porcentaje_barbero: 60,
    porcentaje_negocio: 40,
    alquiler_silla_fijo: 0,
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);

      const resumenData = await api.getCajaResumenDiario(selectedFecha);
      setResumen(resumenData);
    } catch (err: any) {
      console.error('Error cargando liquidación de ingresos:', err);
      setErrorMsg('No se pudieron cargar los datos de reparto e ingresos del día.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedFecha]);

  const formatCOP = (valor: number): string => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(valor || 0);
  };

  const handleOpenEsquemaModal = (item: LiquidacionBarbero) => {
    setEditingEspecialista(item);
    setFormEsquema({
      tipo_comision: item.tipo_comision || 'PORCENTAJE',
      porcentaje_barbero: item.porcentaje_barbero !== undefined ? Number(item.porcentaje_barbero) : 60,
      porcentaje_negocio: item.porcentaje_negocio !== undefined ? Number(item.porcentaje_negocio) : 40,
      alquiler_silla_fijo: item.alquiler_silla_fijo !== undefined ? Number(item.alquiler_silla_fijo) : 0,
    });
    setIsEsquemaModalOpen(true);
  };

  const handleSaveEsquema = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEspecialista) return;
    setSubmittingEsquema(true);
    setErrorMsg(null);
    try {
      await api.updateUsuario(editingEspecialista.barbero_id, {
        tipo_comision: formEsquema.tipo_comision,
        porcentaje_barbero: Number(formEsquema.porcentaje_barbero),
        porcentaje_negocio: Number(formEsquema.porcentaje_negocio),
        alquiler_silla_fijo: Number(formEsquema.alquiler_silla_fijo),
      });

      setSuccessMsg(`Regla comercial de ${editingEspecialista.barbero_nombre} actualizada exitosamente.`);
      setIsEsquemaModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 4000);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al actualizar la regla comercial del especialista');
    } finally {
      setSubmittingEsquema(false);
    }
  };

  // Cálculo de totales agregados para la vista de reparto
  const totalesReparto = useMemo(() => {
    const list = resumen?.liquidaciones_barberos || [];
    let facturadoTotal = 0;
    let pagarEspecialistasTotal = 0;
    let margenNegocioTotal = 0;
    let totalServicios = 0;
    let especialistasConProduccion = 0;

    list.forEach((b) => {
      const fact = Number(b.total_facturado || 0);
      const pagar = Number(b.total_a_pagar_barbero || 0);
      const margen = Number(b.ganancia_neta_negocio || 0);
      const servicios = Number(b.total_servicios || 0);

      facturadoTotal += fact;
      pagarEspecialistasTotal += pagar;
      margenNegocioTotal += margen;
      totalServicios += servicios;

      if (servicios > 0 || fact > 0) {
        especialistasConProduccion++;
      }
    });

    const porcentajeMargenNegocio =
      facturadoTotal > 0 ? Math.round((margenNegocioTotal / facturadoTotal) * 100) : 0;
    const porcentajeEspecialistas =
      facturadoTotal > 0 ? Math.round((pagarEspecialistasTotal / facturadoTotal) * 100) : 0;

    return {
      facturadoTotal,
      pagarEspecialistasTotal,
      margenNegocioTotal,
      totalServicios,
      especialistasConProduccion,
      totalEspecialistasRegistrados: list.length,
      porcentajeMargenNegocio,
      porcentajeEspecialistas,
    };
  }, [resumen]);

  const liquidacionesFiltradas = useMemo(() => {
    const list = resumen?.liquidaciones_barberos || [];
    if (!filtroTexto.trim()) return list;
    const q = filtroTexto.toLowerCase();
    return list.filter(
      (b) =>
        b.barbero_nombre?.toLowerCase().includes(q) ||
        b.tipo_comision?.toLowerCase().includes(q)
    );
  }, [resumen, filtroTexto]);

  return (
    <div style={styles.container}>
      {/* Barra de Pestañas del Módulo Finanzas */}
      <div style={styles.tabNavContainer}>
        <button
          type="button"
          onClick={() => navigate('/caja')}
          style={styles.tabBtn}
          title="Ver registro diario de movimientos y cobros en caja"
        >
          <DollarSign size={16} />
          <span>Flujo de Caja y Cobros</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/finanzas/reparto')}
          style={{ ...styles.tabBtn, ...styles.tabBtnActive }}
          title="Ver división y proyección de ingresos por porcentaje"
        >
          <PieChart size={16} />
          <span>Reparto por Porcentaje (Liquidación)</span>
        </button>
      </div>

      {/* Header Principal */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Reparto de Ingresos del Día</h2>
          <p style={styles.subtitle}>
            División de facturación y cálculo de porcentajes por {rubro.profesionalSingular.toLowerCase()} en el {rubro.negocioSingular.toLowerCase()}
          </p>
        </div>
        <div style={styles.headerActions}>
          <div style={styles.dateSelectorBox}>
            <CalendarIcon size={16} color="#2563eb" />
            <input
              type="date"
              value={selectedFecha}
              onChange={(e) => setSelectedFecha(e.target.value)}
              style={styles.dateInput}
            />
          </div>
          <button onClick={fetchData} style={styles.refreshBtn} title="Recargar liquidación del día">
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button
            onClick={() => navigate('/negocio/personal')}
            style={styles.configPersonalBtn}
            title="Configurar esquemas de porcentaje en Personal"
          >
            <Users size={16} />
            Reglas de Personal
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

      {/* KPI Cards: Resumen de Reparto */}
      <div style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Total Facturado en Servicios</span>
            <div style={styles.kpiIconBox}>
              <Receipt size={18} color="#2563eb" />
            </div>
          </div>
          <div style={styles.kpiValue}>{formatCOP(totalesReparto.facturadoTotal)}</div>
          <div style={styles.kpiSub}>
            {totalesReparto.totalServicios} servicio(s) atendido(s) el {selectedFecha}
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Total a Pagar a {rubro.profesionalPlural}</span>
            <div style={styles.kpiIconBox}>
              <Users size={18} color="#2563eb" />
            </div>
          </div>
          <div style={{ ...styles.kpiValue, color: '#1d4ed8' }}>
            {formatCOP(totalesReparto.pagarEspecialistasTotal)}
          </div>
          <div style={styles.kpiSub}>
            Participación: <strong>{totalesReparto.porcentajeEspecialistas}%</strong> del total facturado
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Margen Neto para el {rubro.negocioSingular}</span>
            <div style={styles.kpiIconBox}>
              <Building2 size={18} color="#2563eb" />
            </div>
          </div>
          <div style={{ ...styles.kpiValue, color: '#0f172a' }}>
            {formatCOP(totalesReparto.margenNegocioTotal)}
          </div>
          <div style={styles.kpiSub}>
            Margen del negocio: <strong>{totalesReparto.porcentajeMargenNegocio}%</strong> de la producción
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>{rubro.profesionalPlural} con Actividad</span>
            <div style={styles.kpiIconBox}>
              <UserCheck size={18} color="#2563eb" />
            </div>
          </div>
          <div style={styles.kpiValue}>
            {totalesReparto.especialistasConProduccion}
            <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 500, marginLeft: '0.35rem' }}>
              / {totalesReparto.totalEspecialistasRegistrados}
            </span>
          </div>
          <div style={styles.kpiSub}>
            {totalesReparto.especialistasConProduccion > 0
              ? 'Con servicios liquidados hoy'
              : 'Sin cobros asentados hoy'}
          </div>
        </div>
      </div>

      {/* Sección: Tabla y Desglose por Profesional */}
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div>
            <h3 style={styles.sectionTitle}>
              Desglose y Liquidación por {rubro.profesionalSingular}
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
              Reglas aplicadas sobre los cobros registrados en caja para la fecha seleccionada
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <input
              type="text"
              placeholder={`Buscar ${rubro.profesionalSingular.toLowerCase()}...`}
              value={filtroTexto}
              onChange={(e) => setFiltroTexto(e.target.value)}
              style={styles.searchInput}
            />
          </div>
        </div>

        {liquidacionesFiltradas.length === 0 ? (
          <div style={styles.emptyState}>
            <Users size={38} color="#94a3b8" />
            <p style={{ margin: '0.5rem 0 0 0', fontWeight: 600, color: '#475569' }}>
              No se encontraron registros de {rubro.profesionalPlural.toLowerCase()} para {selectedFecha}
            </p>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Los cobros registrados en caja se reflejarán automáticamente en esta vista.
            </span>
          </div>
        ) : (
          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>{rubro.profesionalSingular}</th>
                  <th style={styles.th}>Regla Comercial</th>
                  <th style={{ ...styles.th, textAlign: 'center' }}>Servicios</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Total Facturado</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>A Pagar al Profesional</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Margen del Negocio</th>
                  <th style={styles.th}>Distribución</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {liquidacionesFiltradas.map((item) => {
                  const pctBarbero = item.porcentaje_barbero || 60;
                  const pctNegocio = item.porcentaje_negocio || 40;
                  const esFijo = item.tipo_comision === 'ALQUILER_FIJO';

                  return (
                    <tr key={item.barbero_id} style={styles.tr}>
                      <td style={styles.td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <div style={styles.avatarBox}>
                            {item.barbero_nombre?.charAt(0).toUpperCase() || 'P'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
                              {item.barbero_nombre}
                            </div>
                            <span style={styles.rolBadge}>{rubro.profesionalSingular}</span>
                          </div>
                        </div>
                      </td>

                      <td style={styles.td}>
                        {esFijo ? (
                          <span style={styles.esquemaFijoBadge}>
                            Alquiler Fijo: {formatCOP(item.alquiler_silla_fijo || 0)}
                          </span>
                        ) : (
                          <span style={styles.esquemaPorcentajeBadge}>
                            <Percent size={12} />
                            {pctBarbero}% Profesional &bull; {pctNegocio}% Negocio
                          </span>
                        )}
                      </td>

                      <td style={{ ...styles.td, textAlign: 'center' }}>
                        <span style={styles.serviciosCountBadge}>
                          {item.total_servicios} servicio(s)
                        </span>
                      </td>

                      <td style={{ ...styles.td, textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                        {formatCOP(item.total_facturado)}
                      </td>

                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        <div style={{ fontWeight: 800, color: '#2563eb', fontSize: '0.95rem' }}>
                          {formatCOP(item.total_a_pagar_barbero)}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {esFijo ? 'Ingreso libre de silla' : `${pctBarbero}% del facturado`}
                        </span>
                      </td>

                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {formatCOP(item.ganancia_neta_negocio)}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {esFijo ? 'Ingreso fijo' : `${pctNegocio}% margen`}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <div style={styles.miniProgressWrapper}>
                          <div
                            style={{
                              ...styles.miniProgressFill,
                              width: `${pctBarbero}%`,
                              backgroundColor: '#2563eb',
                            }}
                            title={`Profesional: ${pctBarbero}%`}
                          />
                          <div
                            style={{
                              ...styles.miniProgressFill,
                              width: `${pctNegocio}%`,
                              backgroundColor: '#94a3b8',
                            }}
                            title={`Negocio: ${pctNegocio}%`}
                          />
                        </div>
                        <div style={styles.miniProgressLabels}>
                          <span style={{ color: '#2563eb' }}>{pctBarbero}%</span>
                          <span style={{ color: '#64748b' }}>{pctNegocio}%</span>
                        </div>
                      </td>

                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEsquemaModal(item)}
                          style={styles.actionAjustarBtn}
                          title={`Ajustar regla comercial y porcentaje de ${item.barbero_nombre}`}
                        >
                          <Edit3 size={13} />
                          <span>Ajustar Regla</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal para Parametrizar Regla Comercial del Especialista */}
      <Modal
        isOpen={isEsquemaModalOpen}
        onClose={() => !submittingEsquema && setIsEsquemaModalOpen(false)}
        title={`Parametrizar Regla de ${editingEspecialista?.barbero_nombre}`}
        subtitle={`Define el esquema comercial individual para este ${rubro.profesionalSingular.toLowerCase()}`}
        icon={<Sliders size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="480px"
      >
        <form onSubmit={handleSaveEsquema} style={styles.modalForm}>
          <div>
            <label style={styles.formLabel}>Modalidad Comercial *</label>
            <select
              value={formEsquema.tipo_comision}
              onChange={(e) => setFormEsquema({ ...formEsquema, tipo_comision: e.target.value })}
              style={styles.input}
            >
              <option value="PORCENTAJE">Porcentaje sobre Servicios Realizados</option>
              <option value="ALQUILER_FIJO">Alquiler Fijo de Silla / Espacio</option>
            </select>
          </div>

          {formEsquema.tipo_comision === 'PORCENTAJE' ? (
            <div style={{ display: 'flex', gap: '0.85rem' }}>
              <div style={{ flex: 1 }}>
                <label style={styles.formLabel}>% para {rubro.profesionalSingular} *</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  required
                  value={formEsquema.porcentaje_barbero}
                  onChange={(e) => {
                    const val = Math.min(100, Math.max(0, Number(e.target.value)));
                    setFormEsquema({
                      ...formEsquema,
                      porcentaje_barbero: val,
                      porcentaje_negocio: 100 - val,
                    });
                  }}
                  style={{ ...styles.input, fontWeight: 700 }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={styles.formLabel}>% para {rubro.negocioSingular} *</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  required
                  value={formEsquema.porcentaje_negocio}
                  onChange={(e) => {
                    const val = Math.min(100, Math.max(0, Number(e.target.value)));
                    setFormEsquema({
                      ...formEsquema,
                      porcentaje_negocio: val,
                      porcentaje_barbero: 100 - val,
                    });
                  }}
                  style={{ ...styles.input, fontWeight: 700 }}
                />
              </div>
            </div>
          ) : (
            <div>
              <label style={styles.formLabel}>Tarifa Fija de Alquiler de Silla (COP) *</label>
              <input
                type="number"
                min={0}
                step={5000}
                required
                value={formEsquema.alquiler_silla_fijo}
                onChange={(e) =>
                  setFormEsquema({
                    ...formEsquema,
                    alquiler_silla_fijo: Math.max(0, Number(e.target.value)),
                  })
                }
                style={{ ...styles.input, fontWeight: 700 }}
              />
            </div>
          )}

          <div style={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setIsEsquemaModalOpen(false)}
              disabled={submittingEsquema}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button type="submit" disabled={submittingEsquema} style={styles.submitBtn}>
              <Check size={16} />
              {submittingEsquema ? 'Guardando...' : 'Guardar Regla'}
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
    gap: '1.25rem',
    width: '100%',
  },
  tabNavContainer: {
    display: 'flex',
    gap: '0.5rem',
    borderBottom: '1px solid #e2e8f0',
    paddingBottom: '0.25rem',
  },
  tabBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1rem',
    borderRadius: '8px 8px 0 0',
    border: '1px solid transparent',
    backgroundColor: 'transparent',
    color: '#64748b',
    fontSize: '0.88rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  tabBtnActive: {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderBottomColor: '#ffffff',
    color: '#2563eb',
    fontWeight: 700,
    boxShadow: '0 -2px 4px rgba(0,0,0,0.02)',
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
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
  },
  title: {
    fontSize: '1.35rem',
    fontWeight: 700,
    color: '#0f172a',
    margin: 0,
  },
  subtitle: {
    fontSize: '0.86rem',
    color: '#64748b',
    margin: '0.2rem 0 0 0',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    flexWrap: 'wrap',
  },
  dateSelectorBox: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    padding: '0.35rem 0.65rem',
    borderRadius: '8px',
  },
  dateInput: {
    border: 'none',
    backgroundColor: 'transparent',
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#0f172a',
    outline: 'none',
    cursor: 'pointer',
  },
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 0.95rem',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
    cursor: 'pointer',
  },
  configPersonalBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1rem',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#2563eb',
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
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '1rem',
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.5rem',
  },
  kpiLabel: {
    fontSize: '0.82rem',
    color: '#64748b',
    fontWeight: 600,
  },
  kpiIconBox: {
    width: '34px',
    height: '34px',
    borderRadius: '8px',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: '1.5rem',
    fontWeight: 800,
    color: '#0f172a',
    letterSpacing: '-0.5px',
  },
  kpiSub: {
    fontSize: '0.76rem',
    color: '#64748b',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem',
    borderBottom: '1px solid #f1f5f9',
    paddingBottom: '0.75rem',
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  searchInput: {
    padding: '0.45rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.84rem',
    color: '#0f172a',
    outline: 'none',
    minWidth: '220px',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2.5rem 1rem',
    textAlign: 'center',
  },
  tableResponsive: {
    width: '100%',
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.85rem',
  },
  thRow: {
    borderBottom: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  th: {
    padding: '0.75rem 0.85rem',
    textAlign: 'left',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.85rem 0.85rem',
    verticalAlign: 'middle',
  },
  avatarBox: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#2563eb',
    fontWeight: 800,
    fontSize: '0.82rem',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rolBadge: {
    fontSize: '0.72rem',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: '0.1rem 0.4rem',
    borderRadius: '4px',
    marginTop: '0.15rem',
    display: 'inline-block',
  },
  esquemaPorcentajeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    fontSize: '0.76rem',
    fontWeight: 600,
    color: '#1d4ed8',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '0.2rem 0.55rem',
    borderRadius: '6px',
  },
  esquemaFijoBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    fontSize: '0.76rem',
    fontWeight: 600,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    padding: '0.2rem 0.55rem',
    borderRadius: '6px',
  },
  serviciosCountBadge: {
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#334155',
    backgroundColor: '#f1f5f9',
    padding: '0.2rem 0.5rem',
    borderRadius: '6px',
  },
  miniProgressWrapper: {
    display: 'flex',
    width: '100px',
    height: '6px',
    borderRadius: '3px',
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
  },
  miniProgressLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    width: '100px',
    fontSize: '0.68rem',
    fontWeight: 700,
    marginTop: '0.2rem',
  },
  actionAjustarBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '7px',
    padding: '0.35rem 0.65rem',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#2563eb',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  formLabel: {
    display: 'block',
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
  },
  input: {
    width: '100%',
    padding: '0.6rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    boxSizing: 'border-box',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.5rem',
    paddingTop: '0.85rem',
    borderTop: '1px solid #e2e8f0',
  },
  cancelBtn: {
    padding: '0.55rem 1.15rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '0.85rem',
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.55rem 1.35rem',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: '0.85rem',
  },
};

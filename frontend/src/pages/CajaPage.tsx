import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { TransaccionCaja, ResumenCajaDiario, Usuario, Servicio } from '../types';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { SearchableSelect } from '../components/SearchableSelect';
import {
  DollarSign,
  Calendar as CalendarIcon,
  RefreshCw,
  CreditCard,
  Wallet,
  Users,
  Scissors,
  CheckCircle2,
  AlertCircle,
  Plus,
  Receipt,
  Check,
} from 'lucide-react';

const METODOS_INFO: Record<string, { label: string; icon: string; color: string; bg: string }> = {
  EFECTIVO: { label: 'Efectivo', icon: '💵', color: '#16a34a', bg: '#dcfce7' },
  NEQUI: { label: 'Nequi', icon: '🟣', color: '#9333ea', bg: '#f3e8ff' },
  DAVIPLATA: { label: 'Daviplata', icon: '🔴', color: '#dc2626', bg: '#fee2e2' },
  BRE_B: { label: 'Bre-B', icon: '🔵', color: '#2563eb', bg: '#eff6ff' },
  DATAFONO: { label: 'Datáfono', icon: '💳', color: '#0284c7', bg: '#e0f2fe' },
};

export const CajaPage: React.FC = () => {
  const [selectedFecha, setSelectedFecha] = useState<string>(() => hoyEnBogota());
  const [resumen, setResumen] = useState<ResumenCajaDiario | null>(null);
  const [transacciones, setTransacciones] = useState<TransaccionCaja[]>([]);
  const [barberos, setBarberos] = useState<Usuario[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal para registrar cobro manual directo
  const [isModalCobroOpen, setIsModalCobroOpen] = useState(false);
  const [submittingCobro, setSubmittingCobro] = useState(false);
  const [formCobro, setFormCobro] = useState({
    barbero_id: '',
    servicio_id: '',
    cliente_nombre: '',
    monto_total: 0,
    metodo_pago: 'EFECTIVO',
    notas: '',
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [resumenData, transaccionesData, barberosRes, serviciosRes] = await Promise.all([
        api.getCajaResumenDiario(selectedFecha).catch(() => null),
        api.getCajaTransacciones({ fecha: selectedFecha }).catch(() => []),
        api.getUsuarios().catch(() => ({ data: [] })),
        api.getServicios().catch(() => ({ data: [] })),
      ]);

      setResumen(resumenData);
      setTransacciones(transaccionesData);
      setBarberos(
        (barberosRes.data || []).filter(
          (u) => (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN'
        )
      );
      setServicios(serviciosRes.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar datos financieros de caja');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedFecha]);

  const formatCOP = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const handleOpenCobroModal = () => {
    const firstBarber = barberos[0]?.id ? String(barberos[0].id) : '';
    setFormCobro({
      barbero_id: firstBarber,
      servicio_id: '',
      cliente_nombre: '',
      monto_total: 0,
      metodo_pago: 'EFECTIVO',
      notas: '',
    });
    setIsModalCobroOpen(true);
  };

  const handleSelectServicio = (servId: string) => {
    const s = servicios.find((item) => String(item.id) === String(servId));
    setFormCobro((prev) => ({
      ...prev,
      servicio_id: servId,
      monto_total: s ? Number(s.precio_referencial || 0) : prev.monto_total,
    }));
  };

  const handleSaveCobroManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCobro.barbero_id || !formCobro.cliente_nombre || formCobro.monto_total <= 0) {
      setErrorMsg('Debes seleccionar el barbero, indicar el cliente y un monto válido.');
      return;
    }

    setSubmittingCobro(true);
    setErrorMsg(null);
    try {
      await api.createCajaTransaccion({
        barbero_id: formCobro.barbero_id,
        servicio_id: formCobro.servicio_id || null,
        cliente_nombre: formCobro.cliente_nombre.trim(),
        monto_total: Number(formCobro.monto_total),
        metodo_pago: formCobro.metodo_pago,
        notas: formCobro.notas.trim() || null,
        fecha: selectedFecha,
      });

      setSuccessMsg('Cobro en caja registrado exitosamente.');
      setIsModalCobroOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al asentar cobro en caja');
    } finally {
      setSubmittingCobro(false);
    }
  };

  // Columnas para el Registro Centralizado de Pagos (Historial)
  const columns = useMemo<DataTableColumn<TransaccionCaja>[]>(
    () => [
      {
        key: 'hora',
        header: 'Hora',
        width: '90px',
        render: (t) => {
          const horaText = t.created_at ? new Date(t.created_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '--:--';
          return <span style={{ fontWeight: 600, color: '#64748b', fontSize: '0.85rem' }}>{horaText}</span>;
        },
      },
      {
        key: 'cliente_nombre',
        header: 'Cliente',
        render: (t) => (
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
            {t.cliente_nombre}
          </div>
        ),
      },
      {
        key: 'servicio',
        header: 'Servicio Atendido',
        render: (t) => (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#334155' }}>
            <Scissors size={14} color="#d97706" />
            <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.servicio_nombre || 'Servicio General'}</span>
          </div>
        ),
      },
      {
        key: 'barbero',
        header: 'Barbero Asignado',
        render: (t) => (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#1e293b' }}>
            <Users size={14} color="#2563eb" />
            <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{t.barbero_nombre}</span>
          </div>
        ),
      },
      {
        key: 'metodo_pago',
        header: 'Método de Pago',
        render: (t) => {
          const info = METODOS_INFO[t.metodo_pago.toUpperCase()] || {
            label: t.metodo_pago,
            icon: '💵',
            color: '#475569',
            bg: '#f1f5f9',
          };
          return (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.25rem 0.65rem',
                borderRadius: '6px',
                backgroundColor: info.bg,
                color: info.color,
                fontWeight: 700,
                fontSize: '0.78rem',
              }}
            >
              <span>{info.icon}</span>
              <span>{info.label}</span>
            </span>
          );
        },
      },
      {
        key: 'monto_total',
        header: 'Monto Total',
        align: 'right',
        render: (t) => (
          <strong style={{ fontSize: '0.98rem', color: '#0f172a' }}>
            {formatCOP(t.monto_total)}
          </strong>
        ),
      },
      {
        key: 'desglose',
        header: 'Liquidación (Barbero / Local)',
        align: 'right',
        render: (t) => (
          <div style={{ fontSize: '0.8rem', lineHeight: 1.25 }}>
            <span style={{ color: '#15803d', fontWeight: 600 }}>Barbero: {formatCOP(t.monto_barbero)}</span>
            <br />
            <span style={{ color: '#1e40af', fontWeight: 600 }}>Local: {formatCOP(t.monto_negocio)}</span>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div style={styles.container}>
      {/* Header Principal */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Caja y Liquidación Diaria</h2>
          <p style={styles.subtitle}>
            Módulo Finanzas &bull; Control centralizado de pagos, flujo de caja, cierres diarios y liquidación automática por empleado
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
          <button onClick={fetchData} style={styles.refreshBtn} title="Recargar cifras de caja">
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={handleOpenCobroModal} style={styles.primaryCobroBtn}>
            <Plus size={16} /> + Registrar Cobro en Caja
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

      {/* KPI Cards: Flujo de Caja y Cierre Diario */}
      <div style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Total Recaudado Hoy</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#dcfce7' }}>
              <DollarSign size={20} color="#15803d" />
            </div>
          </div>
          <div style={styles.kpiValue}>{formatCOP(resumen?.total_general || 0)}</div>
          <div style={styles.kpiSub}>
            {resumen?.cantidad_transacciones || 0} servicio(s) cobrado(s)
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Efectivo en Caja Física</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#f0fdf4' }}>
              <span style={{ fontSize: '1.2rem' }}>💵</span>
            </div>
          </div>
          <div style={{ ...styles.kpiValue, color: '#16a34a' }}>
            {formatCOP(resumen?.total_efectivo || 0)}
          </div>
          <div style={styles.kpiSub}>Dinero en billetes y monedas en el local</div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Transferencias Digitales</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#faf5ff' }}>
              <span style={{ fontSize: '1.2rem' }}>🟣</span>
            </div>
          </div>
          <div style={{ ...styles.kpiValue, color: '#9333ea' }}>
            {formatCOP(resumen?.total_digital || 0)}
          </div>
          <div style={styles.kpiSub}>Nequi, Daviplata y Bre-B recibidos</div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Datáfono (Tarjetas)</span>
            <div style={{ ...styles.kpiIconBox, backgroundColor: '#eff6ff' }}>
              <CreditCard size={20} color="#0284c7" />
            </div>
          </div>
          <div style={{ ...styles.kpiValue, color: '#0284c7' }}>
            {formatCOP(resumen?.total_datafono || 0)}
          </div>
          <div style={styles.kpiSub}>Tarjetas débito y crédito procesadas</div>
        </div>
      </div>

      {/* Sección 1: Desglose por Método de Pago (Cierre Detallado) */}
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Wallet size={18} color="#2563eb" />
            <h3 style={styles.sectionTitle}>Desglose de Caja por Método de Pago</h3>
          </div>
          <span style={styles.sectionBadge}>
            Fecha: {selectedFecha}
          </span>
        </div>

        <div style={styles.metodosBreakdownGrid}>
          {(resumen?.desglose_metodos || []).map((m) => {
            const info = METODOS_INFO[m.metodo] || { label: m.label, icon: '💵', color: '#475569', bg: '#f1f5f9' };
            const pct = resumen?.total_general ? Math.round((m.total / resumen.total_general) * 100) : 0;
            return (
              <div key={m.metodo} style={styles.metodoCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span style={{ fontSize: '1.3rem' }}>{info.icon}</span>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>{info.label}</span>
                  </div>
                  <span style={styles.metodoCountBadge}>{m.cantidad} pago(s)</span>
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: info.color, marginTop: '0.5rem' }}>
                  {formatCOP(m.total)}
                </div>
                {/* Barra de progreso visual */}
                <div style={styles.progressBarWrapper}>
                  <div
                    style={{
                      ...styles.progressBarFill,
                      width: `${pct}%`,
                      backgroundColor: info.color,
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                  <span>Participación</span>
                  <strong>{pct}% del total</strong>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sección 2: Liquidación Automática por Barbero */}
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Users size={18} color="#15803d" />
            <h3 style={styles.sectionTitle}>Liquidación Automática por Empleado</h3>
          </div>
          <span style={styles.sectionBadge}>
            Comisiones y reglas contractuales aplicadas
          </span>
        </div>

        {resumen?.liquidaciones_barberos && resumen.liquidaciones_barberos.length > 0 ? (
          <div style={styles.liquidacionesGrid}>
            {resumen.liquidaciones_barberos.map((liq) => {
              return (
                <div key={liq.barbero_id} style={styles.liquidacionCard}>
                  <div style={styles.liqTop}>
                    <div>
                      <h4 style={styles.liqBarberName}>{liq.barbero_nombre}</h4>
                      <span style={styles.liqEsquemaBadge}>
                        {liq.tipo_comision === 'ALQUILER_FIJO'
                          ? `Alquiler Fijo de Silla (${formatCOP(liq.alquiler_silla_fijo)})`
                          : `Comisión ${liq.porcentaje_barbero}% / ${liq.porcentaje_negocio}%`}
                      </span>
                    </div>
                    <div style={styles.liqServiciosCount}>
                      <strong>{liq.total_servicios}</strong>
                      <span>servicios</span>
                    </div>
                  </div>

                  <div style={styles.liqFacturadoBox}>
                    <span style={{ fontSize: '0.8rem', color: '#475569' }}>Facturado por el barbero:</span>
                    <strong style={{ fontSize: '1.15rem', color: '#0f172a' }}>
                      {formatCOP(liq.total_facturado)}
                    </strong>
                  </div>

                  <div style={styles.liqSplitRow}>
                    <div style={styles.liqSplitColBarber}>
                      <span style={{ fontSize: '0.75rem', color: '#15803d', fontWeight: 600 }}>
                        ✂️ A Pagar al Barbero
                      </span>
                      <strong style={{ fontSize: '1.1rem', color: '#15803d' }}>
                        {formatCOP(liq.total_a_pagar_barbero)}
                      </strong>
                    </div>
                    <div style={styles.liqSplitColNegocio}>
                      <span style={{ fontSize: '0.75rem', color: '#1e40af', fontWeight: 600 }}>
                        💈 Ganancia Barbería
                      </span>
                      <strong style={{ fontSize: '1.1rem', color: '#1e40af' }}>
                        {formatCOP(liq.ganancia_neta_negocio)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={styles.emptyLiqBox}>
            <Users size={32} color="#94a3b8" />
            <p style={{ margin: '0.5rem 0 0 0', color: '#64748b' }}>
              No se registran servicios cobrados para los barberos en la fecha seleccionada ({selectedFecha}).
            </p>
          </div>
        )}
      </div>

      {/* Sección 3: Registro Centralizado de Pagos (Historial) */}
      <DataTable<TransaccionCaja>
        title="Historial de Pagos Cobrados"
        subtitle={`${transacciones.length} transacción(es) asentada(s) en caja el ${selectedFecha}`}
        icon={<Receipt size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        data={transacciones}
        columns={columns}
        rowKey={(t) => t.id}
        searchPlaceholder="Buscar por cliente, barbero, servicio o método de pago..."
        searchMatcher={(t, q) =>
          [
            t.cliente_nombre,
            t.barbero_nombre,
            t.servicio_nombre,
            t.metodo_pago,
            t.notas,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        loading={loading}
        emptyIcon={<Receipt size={40} color="#94a3b8" />}
        emptyMessage={`No hay pagos registrados en caja para la fecha ${selectedFecha}.`}
      />

      {/* Modal para Registrar Cobro Manual en Caja */}
      <Modal
        isOpen={isModalCobroOpen}
        onClose={() => setIsModalCobroOpen(false)}
        title="Registrar Cobro Manual en Caja"
        subtitle="Asienta servicios atendidos de paso (walk-ins) o cobros directos"
        icon={<DollarSign size={20} color="#15803d" />}
        iconBgColor="#dcfce7"
        maxWidth="500px"
      >
        <form onSubmit={handleSaveCobroManual} style={styles.modalForm}>
          <div>
            <label style={styles.formLabel}>Barbero que Atendió *</label>
            <SearchableSelect
              required
              value={formCobro.barbero_id}
              onChange={(val) => setFormCobro({ ...formCobro, barbero_id: String(val) })}
              placeholder="Seleccionar barbero..."
              options={barberos.map((b) => ({
                id: String(b.id),
                label: b.nombre_completo || b.nombre || 'Barbero',
                subLabel:
                  b.tipo_comision === 'ALQUILER_FIJO'
                    ? 'Alquiler Fijo de Silla'
                    : `Comisión ${b.porcentaje_barbero ?? 60}% / ${b.porcentaje_negocio ?? 40}%`,
              }))}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Servicio Realizado (Opcional)</label>
            <SearchableSelect
              required={false}
              allowAllOption={true}
              allOptionLabel="Servicio personalizado / Manual"
              value={formCobro.servicio_id}
              onChange={(val) => handleSelectServicio(String(val || ''))}
              placeholder="Seleccionar servicio de la lista o manual..."
              options={servicios.map((s) => ({
                id: String(s.id),
                label: s.nombre,
                subLabel: `${formatCOP(Number(s.precio_referencial))} • ${s.duracion_minutos} min`,
              }))}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Nombre del Cliente *</label>
            <input
              type="text"
              required
              placeholder="Ej. Juan Pérez"
              value={formCobro.cliente_nombre}
              onChange={(e) => setFormCobro({ ...formCobro, cliente_nombre: e.target.value })}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Monto Cobrado (COP) *</label>
            <input
              type="number"
              required
              min="0"
              step="1000"
              value={formCobro.monto_total}
              onChange={(e) => setFormCobro({ ...formCobro, monto_total: Math.max(0, Number(e.target.value)) })}
              style={{ ...styles.input, fontWeight: 700, fontSize: '1.1rem' }}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Método de Pago *</label>
            <div style={styles.metodosGridModal}>
              {['EFECTIVO', 'NEQUI', 'DAVIPLATA', 'BRE_B', 'DATAFONO'].map((metodo) => {
                const info = METODOS_INFO[metodo];
                const isSelected = formCobro.metodo_pago === metodo;
                return (
                  <button
                    key={metodo}
                    type="button"
                    onClick={() => setFormCobro({ ...formCobro, metodo_pago: metodo })}
                    style={{
                      ...styles.metodoBtnModal,
                      borderColor: isSelected ? info.color : '#e2e8f0',
                      backgroundColor: isSelected ? `${info.color}15` : '#f8fafc',
                      color: isSelected ? info.color : '#334155',
                      fontWeight: isSelected ? 700 : 500,
                    }}
                  >
                    <span>{info.icon}</span>
                    <span>{info.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label style={styles.formLabel}>Notas / Observaciones (Opcional)</label>
            <input
              type="text"
              placeholder="Ej. Propina, servicio express..."
              value={formCobro.notas}
              onChange={(e) => setFormCobro({ ...formCobro, notas: e.target.value })}
              style={styles.input}
            />
          </div>

          <div style={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setIsModalCobroOpen(false)}
              disabled={submittingCobro}
              style={styles.cancelBtn}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingCobro || formCobro.monto_total <= 0}
              style={styles.submitBtn}
            >
              <Check size={16} />
              {submittingCobro ? 'Asentando...' : 'Asentar Cobro'}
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
    width: '100%',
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
    fontSize: '0.88rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0',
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
    color: '#475569',
    cursor: 'pointer',
  },
  primaryCobroBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1.15rem',
    backgroundColor: '#15803d',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(21, 128, 61, 0.2)',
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
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: '0.82rem',
    color: '#64748b',
    fontWeight: 600,
  },
  kpiIconBox: {
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: '1.6rem',
    fontWeight: 800,
    color: '#0f172a',
    letterSpacing: '-0.5px',
  },
  kpiSub: {
    fontSize: '0.76rem',
    color: '#94a3b8',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
    borderBottom: '1px solid #f1f5f9',
    paddingBottom: '0.75rem',
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  sectionBadge: {
    fontSize: '0.78rem',
    color: '#64748b',
    backgroundColor: '#f8fafc',
    padding: '0.25rem 0.6rem',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
  },
  metodosBreakdownGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: '0.85rem',
  },
  metodoCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  metodoCountBadge: {
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#475569',
    backgroundColor: '#e2e8f0',
    padding: '0.15rem 0.45rem',
    borderRadius: '4px',
  },
  progressBarWrapper: {
    height: '6px',
    borderRadius: '3px',
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    marginTop: '0.4rem',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: '3px',
    transition: 'width 0.3s ease',
  },
  liquidacionesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '1rem',
  },
  liquidacionCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '1.15rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  liqTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  liqBarberName: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 700,
    color: '#0f172a',
  },
  liqEsquemaBadge: {
    display: 'inline-block',
    fontSize: '0.75rem',
    color: '#475569',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    padding: '0.15rem 0.45rem',
    borderRadius: '4px',
    marginTop: '0.25rem',
    fontWeight: 600,
  },
  liqServiciosCount: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    padding: '0.35rem 0.65rem',
    color: '#1d4ed8',
    fontSize: '0.75rem',
  },
  liqFacturadoBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '0.65rem 0.85rem',
  },
  liqSplitRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.65rem',
  },
  liqSplitColBarber: {
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    borderRadius: '8px',
    padding: '0.65rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.15rem',
  },
  liqSplitColNegocio: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    padding: '0.65rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.15rem',
  },
  emptyLiqBox: {
    padding: '2.5rem 1rem',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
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
  },
  metodosGridModal: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(85px, 1fr))',
    gap: '0.4rem',
  },
  metodoBtnModal: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.2rem',
    padding: '0.55rem 0.35rem',
    borderRadius: '8px',
    border: '1.5px solid',
    cursor: 'pointer',
    fontSize: '0.78rem',
    transition: 'all 0.15s ease',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '1rem',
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
    backgroundColor: '#15803d',
    color: '#ffffff',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: '0.85rem',
  },
};

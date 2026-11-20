import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { hoyEnBogota } from '../utils/fecha';
import { TransaccionCaja, ResumenCajaDiario, Usuario, Servicio } from '../types';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { SearchableSelect } from '../components/SearchableSelect';
import { useAuth } from '../context/AuthContext';
import { useRubroConfig } from '../utils/rubro';
import {
  DollarSign,
  Calendar as CalendarIcon,
  RefreshCw,
  CreditCard,
  Wallet,
  Users,
  PieChart,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  Receipt,
  Check,
  Landmark,
  Banknote,
} from 'lucide-react';

export interface MetodoPagoVisual {
  key: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  color: string;
  bg: string;
  border: string;
  renderLogo: (size?: number) => React.ReactNode;
}

export const METODOS_ORDEN = ['EFECTIVO', 'NEQUI', 'TRANSFERENCIA', 'DATAFONO'] as const;

/**
 * Limpia cualquier referencia residual a "BarberFlow" en nombres de servicios o notas
 * para mantener coherencia de marca con ShearGrid y adaptabilidad a cualquier negocio.
 */
function limpiarMarcaResidual(texto?: string | null): string {
  if (!texto) return '';
  return texto
    .replace(/Combo\s+BarberFlow\s+Deluxe\s*\(Corte\s*\+\s*Barba\)/gi, 'Servicio Integral Deluxe')
    .replace(/BarberFlow/gi, 'ShearGrid');
}

export const METODOS_INFO: Record<string, MetodoPagoVisual> = {
  EFECTIVO: {
    key: 'EFECTIVO',
    label: 'Efectivo',
    shortLabel: 'Efectivo',
    subtitle: 'Billetes y monedas en caja física',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    renderLogo: (size = 28) => (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '8px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#2563eb',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Banknote size={Math.round(size * 0.56)} />
      </div>
    ),
  },
  NEQUI: {
    key: 'NEQUI',
    label: 'Nequi',
    shortLabel: 'Nequi',
    subtitle: 'Billetera digital Nequi',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    renderLogo: (size = 28) => (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '8px',
          backgroundColor: '#2563eb',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          fontSize: Math.round(size * 0.46),
          letterSpacing: '-0.5px',
          flexShrink: 0,
        }}
      >
        N
      </div>
    ),
  },
  TRANSFERENCIA: {
    key: 'TRANSFERENCIA',
    label: 'Transferencia Bancaria',
    shortLabel: 'Transferencia',
    subtitle: 'Bancolombia, Banco Caja Social y otros bancos',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    renderLogo: (size = 28) => (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '8px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#2563eb',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Landmark size={Math.round(size * 0.54)} />
      </div>
    ),
  },
  DATAFONO: {
    key: 'DATAFONO',
    label: 'Datáfono (Tarjetas)',
    shortLabel: 'Datáfono',
    subtitle: 'Tarjetas débito y crédito en punto físico',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    renderLogo: (size = 28) => (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '8px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#2563eb',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <CreditCard size={Math.round(size * 0.54)} />
      </div>
    ),
  },
};

function normalizarClaveMetodo(metodoRaw?: string): 'EFECTIVO' | 'NEQUI' | 'TRANSFERENCIA' | 'DATAFONO' {
  const key = (metodoRaw || 'EFECTIVO').toUpperCase().trim();
  if (key === 'EFECTIVO') return 'EFECTIVO';
  if (key === 'NEQUI') return 'NEQUI';
  if (key === 'DATAFONO') return 'DATAFONO';
  // PSE, DAVIPLATA, BRE_B o cualquier transferencia bancaria se consolidan en TRANSFERENCIA
  return 'TRANSFERENCIA';
}

function resolveMetodoInfo(metodoRaw?: string): MetodoPagoVisual {
  const normalizedKey = normalizarClaveMetodo(metodoRaw);
  return METODOS_INFO[normalizedKey];
}

export const CajaPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { rubro } = useRubroConfig(currentUser?.tenant_id);

  const [selectedFecha, setSelectedFecha] = useState<string>(() => hoyEnBogota());
  const [resumen, setResumen] = useState<ResumenCajaDiario | null>(null);
  const [transacciones, setTransacciones] = useState<TransaccionCaja[]>([]);
  const [especialistas, setEspecialistas] = useState<Usuario[]>([]);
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
      const [resumenData, transaccionesData, usuariosRes, serviciosRes] = await Promise.all([
        api.getCajaResumenDiario(selectedFecha).catch(() => null),
        api.getCajaTransacciones({ fecha: selectedFecha }).catch(() => []),
        api.getUsuarios().catch(() => ({ data: [] })),
        api.getServicios().catch(() => ({ data: [] })),
      ]);

      setResumen(resumenData);
      setTransacciones(
        (transaccionesData || []).map((t) => ({
          ...t,
          metodo_pago: normalizarClaveMetodo(t.metodo_pago),
          servicio_nombre: limpiarMarcaResidual(t.servicio_nombre) || 'Servicio General',
          cliente_nombre: limpiarMarcaResidual(t.cliente_nombre),
          notas: t.notas ? limpiarMarcaResidual(t.notas) : null,
        }))
      );
      setEspecialistas(
        (usuariosRes.data || []).filter(
          (u) => (u.rol || u.rol_nombre || '').toUpperCase() !== 'SUPERADMIN'
        )
      );
      setServicios(
        (serviciosRes.data || []).map((s) => ({
          ...s,
          nombre: limpiarMarcaResidual(s.nombre),
        }))
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al consultar los movimientos de caja');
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
    const firstEspecialista = especialistas[0]?.id ? String(especialistas[0].id) : '';
    setFormCobro({
      barbero_id: firstEspecialista,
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
      setErrorMsg(
        `Debes seleccionar el ${rubro.profesionalSingular.toLowerCase()}, indicar el cliente y un monto válido.`
      );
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
        metodo_pago: normalizarClaveMetodo(formCobro.metodo_pago),
        notas: formCobro.notas.trim() || null,
        fecha: selectedFecha,
      });

      setSuccessMsg('Cobro registrado exitosamente en caja.');
      setIsModalCobroOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar cobro en caja');
    } finally {
      setSubmittingCobro(false);
    }
  };

  // Desglose consolidado con los 4 métodos vigentes: Efectivo, Nequi, Transferencia Bancaria y Datáfono
  const desgloseMetodosNormalizado = useMemo(() => {
    const mapTotales = new Map<string, { total: number; cantidad: number }>();
    METODOS_ORDEN.forEach((k) => mapTotales.set(k, { total: 0, cantidad: 0 }));

    if (transacciones && transacciones.length > 0) {
      transacciones.forEach((t) => {
        const key = normalizarClaveMetodo(t.metodo_pago);
        const prev = mapTotales.get(key) || { total: 0, cantidad: 0 };
        mapTotales.set(key, {
          total: prev.total + Number(t.monto_total || 0),
          cantidad: prev.cantidad + 1,
        });
      });
    } else if (resumen?.desglose_metodos) {
      resumen.desglose_metodos.forEach((m) => {
        const key = normalizarClaveMetodo(m.metodo);
        const prev = mapTotales.get(key) || { total: 0, cantidad: 0 };
        mapTotales.set(key, {
          total: prev.total + Number(m.total || 0),
          cantidad: prev.cantidad + Number(m.cantidad || 0),
        });
      });
    }

    return METODOS_ORDEN.map((key) => {
      const info = METODOS_INFO[key];
      const stats = mapTotales.get(key) || { total: 0, cantidad: 0 };
      return {
        metodo: key,
        info,
        total: stats.total,
        cantidad: stats.cantidad,
      };
    });
  }, [transacciones, resumen]);

  const totalesCalculados = useMemo(() => {
    const porMetodo: Record<string, { total: number; cantidad: number }> = {};
    let general = 0;
    let cantidad = 0;
    desgloseMetodosNormalizado.forEach((item) => {
      porMetodo[item.metodo] = { total: item.total, cantidad: item.cantidad };
      general += item.total;
      cantidad += item.cantidad;
    });
    return {
      totalGeneral: general || resumen?.total_general || 0,
      cantidadTotal: cantidad || resumen?.cantidad_transacciones || 0,
      efectivo: porMetodo.EFECTIVO?.total ?? resumen?.total_efectivo ?? 0,
      nequi: porMetodo.NEQUI?.total ?? 0,
      transferencia: porMetodo.TRANSFERENCIA?.total ?? 0,
      digitalTotal: (porMetodo.NEQUI?.total ?? 0) + (porMetodo.TRANSFERENCIA?.total ?? 0),
      datafono: porMetodo.DATAFONO?.total ?? resumen?.total_datafono ?? 0,
    };
  }, [desgloseMetodosNormalizado, resumen]);

  // Columnas para el Historial de Cobros y Movimientos de Caja (paleta sobria)
  const columns = useMemo<DataTableColumn<TransaccionCaja>[]>(
    () => [
      {
        key: 'hora',
        header: 'Hora',
        width: '90px',
        render: (t) => {
          const horaText = t.created_at
            ? new Date(t.created_at).toLocaleTimeString('es-CO', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '--:--';
          return (
            <span style={{ fontWeight: 600, color: '#64748b', fontSize: '0.85rem' }}>
              {horaText}
            </span>
          );
        },
      },
      {
        key: 'cliente_nombre',
        header: 'Cliente',
        render: (t) => (
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
            {limpiarMarcaResidual(t.cliente_nombre)}
          </div>
        ),
      },
      {
        key: 'servicio',
        header: 'Servicio Atendido',
        render: (t) => (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: '#334155',
            }}
          >
            <Sparkles size={14} color="#2563eb" />
            <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
              {limpiarMarcaResidual(t.servicio_nombre) || 'Servicio General'}
            </span>
          </div>
        ),
      },
      {
        key: 'barbero',
        header: `${rubro.profesionalSingular} Asignado`,
        render: (t) => (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: '#334155',
            }}
          >
            <Users size={14} color="#2563eb" />
            <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>
              {t.barbero_nombre || `${rubro.profesionalSingular} no asignado`}
            </span>
          </div>
        ),
      },
      {
        key: 'metodo_pago',
        header: 'Método de Pago',
        render: (t) => {
          const info = resolveMetodoInfo(t.metodo_pago);
          return (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.25rem 0.65rem',
                borderRadius: '6px',
                backgroundColor: info.bg,
                color: info.color,
                border: `1px solid ${info.border}`,
                fontWeight: 700,
                fontSize: '0.78rem',
              }}
            >
              {info.renderLogo(18)}
              <span>{info.shortLabel}</span>
            </span>
          );
        },
      },
      {
        key: 'notas',
        header: 'Observaciones',
        render: (t) => (
          <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
            {t.notas ? limpiarMarcaResidual(t.notas) : '—'}
          </span>
        ),
      },
      {
        key: 'monto_total',
        header: 'Monto Cobrado',
        align: 'right',
        render: (t) => (
          <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>
            {formatCOP(t.monto_total)}
          </strong>
        ),
      },
    ],
    [rubro.profesionalSingular]
  );

  return (
    <div style={styles.container}>
      {/* Barra de Pestañas del Módulo Finanzas */}
      <div style={styles.tabNavContainer}>
        <button
          type="button"
          onClick={() => navigate('/caja')}
          style={{ ...styles.tabBtn, ...styles.tabBtnActive }}
          title="Ver registro diario de movimientos y cobros en caja"
        >
          <DollarSign size={16} />
          <span>Flujo de Caja y Cobros</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/finanzas/reparto')}
          style={styles.tabBtn}
          title="Ver división y proyección de ingresos por porcentaje"
        >
          <PieChart size={16} />
          <span>Reparto por Porcentaje (Liquidación)</span>
        </button>
      </div>

      {/* Header Principal */}
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Flujo de Caja y Registro de Cobros</h2>
          <p style={styles.subtitle}>
            Módulo Finanzas &bull; Registro diario de ingresos, arqueo por medio de pago y movimientos del {rubro.negocioSingular.toLowerCase()}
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
          <button onClick={fetchData} style={styles.refreshBtn} title="Recargar movimientos de caja">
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

      {/* KPI Cards: Resumen con la Paleta Principal de ShearGrid */}
      <div style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Total Recaudado en el Día</span>
            <div style={styles.kpiIconBox}>
              <DollarSign size={18} color="#2563eb" />
            </div>
          </div>
          <div style={styles.kpiValue}>{formatCOP(totalesCalculados.totalGeneral)}</div>
          <div style={styles.kpiSub}>
            {totalesCalculados.cantidadTotal} movimiento(s) registrado(s)
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Efectivo en Caja Física</span>
            {METODOS_INFO.EFECTIVO.renderLogo(32)}
          </div>
          <div style={styles.kpiValue}>
            {formatCOP(totalesCalculados.efectivo)}
          </div>
          <div style={styles.kpiSub}>Billetes y monedas en el {rubro.negocioSingular.toLowerCase()}</div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Nequi y Transferencias</span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              {METODOS_INFO.NEQUI.renderLogo(26)}
              {METODOS_INFO.TRANSFERENCIA.renderLogo(26)}
            </div>
          </div>
          <div style={styles.kpiValue}>
            {formatCOP(totalesCalculados.digitalTotal)}
          </div>
          <div style={styles.kpiSub}>
            Nequi y transferencias bancarias (Bancolombia, Caja Social, etc.)
          </div>
        </div>

        <div style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Datáfono (Tarjetas)</span>
            {METODOS_INFO.DATAFONO.renderLogo(32)}
          </div>
          <div style={styles.kpiValue}>
            {formatCOP(totalesCalculados.datafono)}
          </div>
          <div style={styles.kpiSub}>Tarjetas débito y crédito procesadas</div>
        </div>
      </div>

      {/* Sección 1: Desglose de Caja por Método de Pago (4 Métodos Vigentes) */}
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Wallet size={18} color="#2563eb" />
            <h3 style={styles.sectionTitle}>Desglose de Caja por Método de Pago</h3>
          </div>
          <span style={styles.sectionBadge}>Fecha: {selectedFecha}</span>
        </div>

        <div style={styles.metodosBreakdownGrid}>
          {desgloseMetodosNormalizado.map(({ metodo, info, total, cantidad }) => {
            const pct = totalesCalculados.totalGeneral
              ? Math.round((total / totalesCalculados.totalGeneral) * 100)
              : 0;
            return (
              <div key={metodo} style={styles.metodoCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    {info.renderLogo(30)}
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem', lineHeight: 1.2 }}>
                        {info.label}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.15rem' }}>
                        {info.subtitle}
                      </div>
                    </div>
                  </div>
                  <span style={styles.metodoCountBadge}>{cantidad} cobro(s)</span>
                </div>

                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginTop: '0.6rem' }}>
                  {formatCOP(total)}
                </div>

                {/* Barra de progreso con el azul principal de ShearGrid */}
                <div style={styles.progressBarWrapper}>
                  <div
                    style={{
                      ...styles.progressBarFill,
                      width: `${pct}%`,
                      backgroundColor: '#2563eb',
                    }}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem',
                    color: '#64748b',
                    marginTop: '0.25rem',
                  }}
                >
                  <span>Participación</span>
                  <strong style={{ color: '#2563eb' }}>{pct}% del total</strong>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sección 2: Historial de Cobros y Movimientos de Caja */}
      <DataTable<TransaccionCaja>
        title="Historial de Cobros y Movimientos de Caja"
        subtitle={`${transacciones.length} movimiento(s) registrado(s) en caja el ${selectedFecha}`}
        icon={<Receipt size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        data={transacciones}
        columns={columns}
        rowKey={(t) => t.id}
        searchPlaceholder={`Buscar por cliente, ${rubro.profesionalSingular.toLowerCase()}, servicio o método de pago...`}
        searchMatcher={(t, q) => {
          const info = resolveMetodoInfo(t.metodo_pago);
          return [
            t.cliente_nombre,
            t.barbero_nombre,
            t.servicio_nombre,
            info.label,
            info.shortLabel,
            t.notas,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q);
        }}
        loading={loading}
        emptyIcon={<Receipt size={40} color="#94a3b8" />}
        emptyMessage={`No hay cobros registrados en caja para la fecha ${selectedFecha}.`}
      />

      {/* Modal para Registrar Cobro Manual en Caja */}
      <Modal
        isOpen={isModalCobroOpen}
        onClose={() => setIsModalCobroOpen(false)}
        title="Registrar Cobro en Caja"
        subtitle={`Asienta servicios atendidos o ingresos directos del ${rubro.negocioSingular.toLowerCase()}`}
        icon={<DollarSign size={20} color="#2563eb" />}
        iconBgColor="#eff6ff"
        maxWidth="520px"
      >
        <form onSubmit={handleSaveCobroManual} style={styles.modalForm}>
          <div>
            <label style={styles.formLabel}>{rubro.profesionalSingular} que Atendió *</label>
            <SearchableSelect
              required
              value={formCobro.barbero_id}
              onChange={(val) => setFormCobro({ ...formCobro, barbero_id: String(val) })}
              placeholder={`Seleccionar ${rubro.profesionalSingular.toLowerCase()}...`}
              options={especialistas.map((b) => ({
                id: String(b.id),
                label: b.nombre_completo || b.nombre || rubro.profesionalSingular,
                subLabel: b.correo || b.email || rubro.profesionalSingular,
              }))}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Servicio Realizado (Opcional)</label>
            <SearchableSelect
              required={false}
              allowAllOption={true}
              allOptionLabel="Servicio personalizado / Cobro manual"
              value={formCobro.servicio_id}
              onChange={(val) => handleSelectServicio(String(val || ''))}
              placeholder="Seleccionar servicio del catálogo o cobro manual..."
              options={servicios.map((s) => ({
                id: String(s.id),
                label: limpiarMarcaResidual(s.nombre),
                subLabel: `${formatCOP(Number(s.precio_referencial))} • ${s.duracion_minutos} min`,
              }))}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Nombre del Cliente *</label>
            <input
              type="text"
              required
              placeholder="Ej. María Gómez / Juan Pérez"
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
              onChange={(e) =>
                setFormCobro({ ...formCobro, monto_total: Math.max(0, Number(e.target.value)) })
              }
              style={{ ...styles.input, fontWeight: 700, fontSize: '1.1rem' }}
            />
          </div>

          <div>
            <label style={styles.formLabel}>Método de Pago *</label>
            <div style={styles.metodosGridModal}>
              {METODOS_ORDEN.map((metodo) => {
                const info = METODOS_INFO[metodo];
                const isSelected = formCobro.metodo_pago === metodo;
                return (
                  <button
                    key={metodo}
                    type="button"
                    onClick={() => setFormCobro({ ...formCobro, metodo_pago: metodo })}
                    style={{
                      ...styles.metodoBtnModal,
                      borderColor: isSelected ? '#2563eb' : '#cbd5e1',
                      backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                      color: isSelected ? '#1d4ed8' : '#475569',
                      fontWeight: isSelected ? 700 : 600,
                      boxShadow: isSelected ? '0 0 0 1px #2563eb' : 'none',
                    }}
                  >
                    {info.renderLogo(26)}
                    <span style={{ textAlign: 'center', lineHeight: 1.15 }}>{info.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label style={styles.formLabel}>Notas / Referencia de Pago (Opcional)</label>
            <input
              type="text"
              placeholder="Ej. Transferencia Bancolombia, Banco Caja Social, comprobante..."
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
              {submittingCobro ? 'Registrando...' : 'Registrar Cobro'}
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
    color: '#334155',
    cursor: 'pointer',
  },
  primaryCobroBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.55rem 1.15rem',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)',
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
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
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
    fontSize: '1.55rem',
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
    color: '#475569',
    backgroundColor: '#f8fafc',
    padding: '0.25rem 0.6rem',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
  },
  metodosBreakdownGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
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
    fontSize: '0.73rem',
    fontWeight: 700,
    color: '#1d4ed8',
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    padding: '0.15rem 0.45rem',
    borderRadius: '4px',
    whiteSpace: 'nowrap',
  },
  progressBarWrapper: {
    height: '6px',
    borderRadius: '3px',
    backgroundColor: '#dbeafe',
    overflow: 'hidden',
    marginTop: '0.45rem',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: '3px',
    transition: 'width 0.3s ease',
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
  metodosGridModal: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '0.5rem',
  },
  metodoBtnModal: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
    padding: '0.65rem 0.4rem',
    borderRadius: '8px',
    border: '1.5px solid',
    cursor: 'pointer',
    fontSize: '0.76rem',
    transition: 'all 0.15s ease',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '0.75rem',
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

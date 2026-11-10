import React, { useMemo, useState, useEffect } from 'react';
import { Search, ChevronLeft, ChevronRight, X, RefreshCw } from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  headerExtra?: React.ReactNode;
  subHeaderBanner?: React.ReactNode;
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string | number;
  rowStyle?: (row: T) => React.CSSProperties | undefined;
  searchPlaceholder?: string;
  searchMatcher?: (row: T, query: string) => boolean;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  loading?: boolean;
  loadingText?: string;
  emptyIcon?: React.ReactNode;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
}

export function DataTable<T>({
  title,
  subtitle,
  icon,
  iconBgColor = '#eff6ff',
  headerExtra,
  subHeaderBanner,
  data,
  columns,
  rowKey,
  rowStyle,
  searchPlaceholder = 'Buscar en la tabla...',
  searchMatcher,
  defaultPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  loading = false,
  loadingText = 'Cargando registros...',
  emptyIcon,
  emptyMessage = 'No se encontraron registros para mostrar.',
  emptyAction,
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Filtrado reactivo por texto de búsqueda
  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data;

    return data.filter((row) => {
      if (searchMatcher) {
        return searchMatcher(row, q);
      }
      // Búsqueda automática sobre valores primitivos del objeto fila
      return Object.values(row as Record<string, unknown>).some((val) => {
        if (val === null || val === undefined) return false;
        if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
          return String(val).toLowerCase().includes(q);
        }
        return false;
      });
    });
  }, [data, searchQuery, searchMatcher]);

  const totalItems = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Ajustar página actual cuando cambia el filtro o el tamaño de página
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const startRecord = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalItems);

  return (
    <div style={styles.card}>
      {/* Cabecera superior con título y buscador reactivo (Lupita) */}
      <div style={styles.topBar}>
        {title ? (
          <div style={styles.titleBlock}>
            {icon && (
              <div style={{ ...styles.iconCircle, backgroundColor: iconBgColor }}>
                {icon}
              </div>
            )}
            <div>
              <h3 style={styles.cardTitle}>{title}</h3>
              {subtitle && <p style={styles.cardSubtitle}>{subtitle}</p>}
            </div>
          </div>
        ) : (
          <div />
        )}

        <div style={styles.controlsRight}>
          {headerExtra}

          <div style={styles.searchWrapper}>
            <Search size={16} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              style={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={styles.clearSearchBtn}
                title="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {subHeaderBanner && <div style={{ marginBottom: '1rem' }}>{subHeaderBanner}</div>}

      {/* Cuerpo de Tabla */}
      {loading ? (
        <div style={styles.emptyBox}>
          <RefreshCw size={24} className="spinning" color="#2563eb" />
          <p style={styles.emptyText}>{loadingText}</p>
        </div>
      ) : paginatedData.length === 0 ? (
        <div style={styles.emptyBox}>
          {emptyIcon}
          <p style={styles.emptyText}>
            {searchQuery.trim()
              ? `No se encontraron resultados para "${searchQuery}".`
              : emptyMessage}
          </p>
          {!searchQuery.trim() && emptyAction}
        </div>
      ) : (
        <div style={styles.tableResponsive}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.trHead}>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    style={{
                      ...styles.th,
                      textAlign: col.align || 'left',
                      width: col.width,
                    }}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  style={{
                    ...styles.tr,
                    ...(rowStyle ? rowStyle(row) : {}),
                  }}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{
                        ...styles.td,
                        textAlign: col.align || 'left',
                      }}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Paginador Inferior Estándar */}
      <div style={styles.paginationFooter}>
        <div style={styles.pageSizeSelector}>
          <span style={styles.paginationLabel}>Mostrar</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            style={styles.selectPageSize}
            aria-label="Registros por página"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span style={styles.paginationLabel}>
            registros &bull; Mostrando <strong>{startRecord}</strong> a <strong>{endRecord}</strong> de{' '}
            <strong>{totalItems}</strong>
          </span>
        </div>

        <div style={styles.paginationButtons}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            style={{
              ...styles.pageBtn,
              ...(currentPage <= 1 ? styles.pageBtnDisabled : {}),
            }}
          >
            <ChevronLeft size={15} />
            <span>Anterior</span>
          </button>

          <span style={styles.pageIndicator}>
            Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            style={{
              ...styles.pageBtn,
              ...(currentPage >= totalPages ? styles.pageBtnDisabled : {}),
            }}
          >
            <span>Siguiente</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
    display: 'flex',
    flexDirection: 'column',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.15rem',
  },
  titleBlock: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
  },
  iconCircle: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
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
    margin: '0.2rem 0 0 0',
    fontSize: '0.8rem',
    color: '#64748b',
  },
  controlsRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
    marginLeft: 'auto',
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0.45rem 0.75rem',
    minWidth: '250px',
  },
  searchInput: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    fontSize: '0.86rem',
    color: '#0f172a',
    width: '100%',
  },
  clearSearchBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    background: 'transparent',
    color: '#94a3b8',
    cursor: 'pointer',
    padding: '2px',
  },
  tableResponsive: {
    width: '100%',
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  trHead: {
    borderBottom: '2px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  th: {
    padding: '0.85rem 0.9rem',
    fontSize: '0.76rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: '#64748b',
    letterSpacing: '0.03em',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '0.9rem',
    fontSize: '0.87rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  emptyBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2.5rem 1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '10px',
    border: '1px dashed #cbd5e1',
    textAlign: 'center',
  },
  emptyText: {
    marginTop: '0.65rem',
    color: '#64748b',
    fontSize: '0.88rem',
  },
  paginationFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    marginTop: '1.15rem',
    paddingTop: '1rem',
    borderTop: '1px solid #f1f5f9',
  },
  pageSizeSelector: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    flexWrap: 'wrap',
  },
  paginationLabel: {
    fontSize: '0.82rem',
    color: '#64748b',
  },
  selectPageSize: {
    padding: '0.3rem 0.55rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: 'none',
  },
  paginationButtons: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
  },
  pageBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.4rem 0.8rem',
    borderRadius: '7px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  pageBtnDisabled: {
    opacity: 0.45,
    cursor: 'not-allowed',
    backgroundColor: '#f8fafc',
  },
  pageIndicator: {
    fontSize: '0.82rem',
    color: '#334155',
    padding: '0 0.25rem',
  },
};

export default DataTable;


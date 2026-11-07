import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

export interface SearchOption {
  id?: string | number;
  value?: string | number;
  label: string;
  sublabel?: string;
  subLabel?: string;
  badge?: string;
  badgeColor?: 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'gray';
  extra?: any;
}

export interface SearchableSelectProps {
  options: SearchOption[];
  value: string | number | undefined | null;
  onChange: (value: any, selectedOption?: SearchOption) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  emptyMessage?: string;
  allowAllOption?: boolean;
  allOptionLabel?: string;
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
}

const getOptValue = (opt: SearchOption): string | number =>
  opt.value !== undefined ? opt.value : opt.id !== undefined ? opt.id : opt.label;

const getOptSublabel = (opt: SearchOption): string | undefined =>
  opt.sublabel ?? opt.subLabel;

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Escribe para buscar o selecciona de la lista...',
  label,
  required = false,
  disabled = false,
  emptyMessage = 'No se encontraron coincidencias en la base de datos',
  allowAllOption = false,
  allOptionLabel = 'Todos',
  style,
  inputStyle,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterText, setFilterText] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sincronizar el texto mostrado con el valor seleccionado cuando no se está escribiendo un filtro
  useEffect(() => {
    if (allowAllOption && (value === '' || value === 'todas' || value === undefined || value === null)) {
      setSearchQuery(allOptionLabel);
      return;
    }

    const selected = options.find((opt) => String(getOptValue(opt)) === String(value));
    if (selected) {
      setSearchQuery(selected.label);
    } else if (!filterText) {
      setSearchQuery('');
    }
  }, [value, options, allowAllOption, allOptionLabel, filterText]);

  // Manejar clic fuera para cerrar el desplegable
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFilterText('');
        setHighlightedIndex(-1);
        const selected = options.find((opt) => String(getOptValue(opt)) === String(value));
        if (allowAllOption && (value === '' || value === 'todas' || value === undefined || value === null)) {
          setSearchQuery(allOptionLabel);
        } else if (selected) {
          setSearchQuery(selected.label);
        } else {
          setSearchQuery('');
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, options, allowAllOption, allOptionLabel]);

  // Normalizar y filtrar opciones en tiempo real según el texto escrito
  const cleanStr = (str: string) =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  const queryClean = cleanStr(filterText);

  const filteredOptions = options.filter((opt) => {
    if (!queryClean) return true;
    const labelMatch = cleanStr(opt.label).includes(queryClean);
    const subText = getOptSublabel(opt);
    const subMatch = subText ? cleanStr(subText).includes(queryClean) : false;
    const badgeMatch = opt.badge ? cleanStr(opt.badge).includes(queryClean) : false;
    return labelMatch || subMatch || badgeMatch;
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    setFilterText(val);
    setIsOpen(true);
    setHighlightedIndex(0);
  };

  const handleFocus = () => {
    if (disabled) return;
    setFilterText('');
    setIsOpen(true);
  };

  const handleSelectOption = (opt: SearchOption) => {
    setFilterText('');
    setSearchQuery(opt.label);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onChange(getOptValue(opt), opt);
  };

  const handleSelectAll = () => {
    setFilterText('');
    setSearchQuery(allOptionLabel);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onChange(allowAllOption ? (typeof value === 'number' ? 0 : 'todas') : '');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFilterText('');
    setSearchQuery('');
    setIsOpen(true);
    setHighlightedIndex(0);
    onChange(allowAllOption ? (typeof value === 'number' ? 0 : 'todas') : '');
    inputRef.current?.focus();
  };

  // Navegación con teclado (Flechas Arriba/Abajo, Enter y Escape)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(0);
      } else {
        setHighlightedIndex((prev) =>
          filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : -1
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(Math.max(0, filteredOptions.length - 1));
      } else {
        setHighlightedIndex((prev) =>
          filteredOptions.length > 0
            ? (prev - 1 + filteredOptions.length) % filteredOptions.length
            : -1
        );
      }
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        e.preventDefault();
        handleSelectOption(filteredOptions[highlightedIndex]);
      } else if (isOpen && filteredOptions.length === 1) {
        e.preventDefault();
        handleSelectOption(filteredOptions[0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setFilterText('');
      setHighlightedIndex(-1);
    }
  };

  const getBadgeStyle = (color?: string): React.CSSProperties => {
    switch (color) {
      case 'green':
        return { backgroundColor: '#ecfdf5', color: '#065f46', borderColor: '#a7f3d0' };
      case 'red':
        return { backgroundColor: '#fee2e2', color: '#991b1b', borderColor: '#fca5a5' };
      case 'amber':
        return { backgroundColor: '#fffbeb', color: '#92400e', borderColor: '#fde68a' };
      case 'purple':
        return { backgroundColor: '#f5f3ff', color: '#6b21a8', borderColor: '#ddd6fe' };
      case 'blue':
      default:
        return { backgroundColor: '#eff6ff', color: '#1e40af', borderColor: '#bfdbfe' };
    }
  };

  return (
    <div ref={containerRef} style={{ ...styles.container, ...style }}>
      {label && (
        <label style={styles.label}>
          {label} {required && <span style={styles.requiredAsterisk}>*</span>}
        </label>
      )}

      <div style={styles.inputWrapper}>
        <div style={styles.searchIconBox}>
          <Search size={15} color="#94a3b8" />
        </div>

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          value={searchQuery}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          required={required && !value}
          style={{
            ...styles.input,
            backgroundColor: disabled ? '#f8fafc' : '#ffffff',
            borderColor: isOpen ? '#2563eb' : '#cbd5e1',
            cursor: disabled ? 'not-allowed' : 'text',
            ...inputStyle,
          }}
          autoComplete="off"
        />

        <div style={styles.rightIconsBox}>
          {searchQuery && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              style={styles.clearBtn}
              title="Limpiar búsqueda"
            >
              <X size={14} color="#94a3b8" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (disabled) return;
              const nextOpen = !isOpen;
              setIsOpen(nextOpen);
              setFilterText('');
              if (nextOpen) {
                inputRef.current?.focus();
              }
            }}
            style={styles.chevronBtn}
            tabIndex={-1}
          >
            <ChevronDown
              size={15}
              color="#64748b"
              style={{
                transform: isOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.15s ease',
              }}
            />
          </button>
        </div>
      </div>

      {/* Menú Desplegable Flotante con Búsqueda en Tiempo Real */}
      {isOpen && (
        <div style={styles.dropdownMenu} role="listbox">
          {allowAllOption && (
            <div
              onClick={handleSelectAll}
              style={{
                ...styles.dropdownItem,
                fontWeight: 600,
                color: '#2563eb',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <span>{allOptionLabel}</span>
              {(value === '' || value === 'todas' || value === 0) && (
                <Check size={14} color="#2563eb" style={{ marginLeft: 'auto' }} />
              )}
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div style={styles.emptyMessage}>
              <span>{emptyMessage}</span>
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const optVal = getOptValue(opt);
              const subText = getOptSublabel(opt);
              const isSelected = String(optVal) === String(value);
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  key={String(optVal)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelectOption(opt)}
                  style={{
                    ...styles.dropdownItem,
                    backgroundColor: isSelected
                      ? '#eff6ff'
                      : isHighlighted
                      ? '#f8fafc'
                      : 'transparent',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.88rem',
                          fontWeight: isSelected ? 700 : 500,
                          color: isSelected ? '#1d4ed8' : '#1e293b',
                        }}
                      >
                        {opt.label}
                      </span>

                      {opt.badge && (
                        <span
                          style={{
                            ...styles.badge,
                            ...getBadgeStyle(opt.badgeColor),
                          }}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </div>

                    {subText && <span style={styles.sublabel}>{subText}</span>}
                  </div>

                  {isSelected && (
                    <Check size={15} color="#2563eb" style={{ marginLeft: '0.5rem', flexShrink: 0 }} />
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
    display: 'block',
  },
  requiredAsterisk: {
    color: '#dc2626',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  },
  searchIconBox: {
    position: 'absolute',
    left: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 1,
  },
  input: {
    width: '100%',
    padding: '0.62rem 2.3rem 0.62rem 2.15rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    outline: 'none',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
    boxSizing: 'border-box',
  },
  rightIconsBox: {
    position: 'absolute',
    right: '0.45rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.2rem',
    zIndex: 1,
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '0.2rem',
    display: 'flex',
    alignItems: 'center',
    borderRadius: '4px',
  },
  chevronBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '0.2rem',
    display: 'flex',
    alignItems: 'center',
  },
  dropdownMenu: {
    position: 'absolute',
    top: 'calc(100% + 4px)',
    left: 0,
    right: 0,
    maxHeight: '240px',
    overflowY: 'auto',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '10px',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
    zIndex: 60,
    padding: '0.35rem 0',
  },
  dropdownItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.6rem 0.9rem',
    cursor: 'pointer',
    transition: 'background-color 0.12s ease',
    fontSize: '0.88rem',
  },
  badge: {
    fontSize: '0.7rem',
    fontWeight: 600,
    padding: '0.15rem 0.45rem',
    borderRadius: '4px',
    border: '1px solid transparent',
  },
  sublabel: {
    fontSize: '0.75rem',
    color: '#64748b',
    marginTop: '0.15rem',
  },
  emptyMessage: {
    padding: '0.9rem',
    textAlign: 'center',
    fontSize: '0.84rem',
    color: '#94a3b8',
    fontStyle: 'italic',
  },
};

export default SearchableSelect;

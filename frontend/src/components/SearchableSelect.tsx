import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

export interface SearchOption {
  value: string | number;
  label: string;
  sublabel?: string;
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

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Escribe para buscar...',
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
  const [isTyping, setIsTyping] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sincronizar el texto mostrado con el valor seleccionado
  useEffect(() => {
    if (allowAllOption && (value === '' || value === 'todas' || value === undefined || value === null)) {
      setSearchQuery(allOptionLabel);
      return;
    }

    const selected = options.find((opt) => String(opt.value) === String(value));
    if (selected) {
      setSearchQuery(selected.label);
    } else if (!isTyping) {
      setSearchQuery('');
    }
  }, [value, options, allowAllOption, allOptionLabel, isTyping]);

  // Manejar clic fuera para cerrar el desplegable
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsTyping(false);
        // Restaurar el label de la opción seleccionada si se cerró sin seleccionar
        const selected = options.find((opt) => String(opt.value) === String(value));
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

  // Filtrar opciones según el texto escrito
  const cleanStr = (str: string) =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  const queryClean = cleanStr(isTyping ? searchQuery : '');

  const filteredOptions = options.filter((opt) => {
    if (!queryClean) return true;
    const labelMatch = cleanStr(opt.label).includes(queryClean);
    const subMatch = opt.sublabel ? cleanStr(opt.sublabel).includes(queryClean) : false;
    const badgeMatch = opt.badge ? cleanStr(opt.badge).includes(queryClean) : false;
    return labelMatch || subMatch || badgeMatch;
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setIsTyping(true);
    setIsOpen(true);
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsTyping(true);
    setIsOpen(true);
  };

  const handleSelectOption = (opt: SearchOption) => {
    setIsTyping(false);
    setSearchQuery(opt.label);
    setIsOpen(false);
    onChange(opt.value, opt);
  };

  const handleSelectAll = () => {
    setIsTyping(false);
    setSearchQuery(allOptionLabel);
    setIsOpen(false);
    onChange(allowAllOption ? (typeof value === 'number' ? 0 : 'todas') : '');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsTyping(false);
    setSearchQuery('');
    setIsOpen(false);
    onChange(allowAllOption ? (typeof value === 'number' ? 0 : 'todas') : '');
    inputRef.current?.focus();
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
          value={searchQuery}
          onChange={handleInputChange}
          onFocus={handleFocus}
          placeholder={placeholder}
          disabled={disabled}
          required={required && !value}
          style={{
            ...styles.input,
            backgroundColor: disabled ? '#f8fafc' : '#ffffff',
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
              setIsOpen(!isOpen);
              if (!isOpen) {
                setIsTyping(true);
                inputRef.current?.focus();
              }
            }}
            style={styles.chevronBtn}
            tabIndex={-1}
          >
            <ChevronDown size={15} color="#64748b" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
          </button>
        </div>
      </div>

      {/* Menú Desplegable Flotante */}
      {isOpen && (
        <div style={styles.dropdownMenu}>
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
            filteredOptions.map((opt) => {
              const isSelected = String(opt.value) === String(value);

              return (
                <div
                  key={opt.value}
                  onClick={() => handleSelectOption(opt)}
                  style={{
                    ...styles.dropdownItem,
                    backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: '0.86rem',
                        fontWeight: isSelected ? 700 : 500,
                        color: isSelected ? '#1d4ed8' : '#1e293b',
                      }}>
                        {opt.label}
                      </span>

                      {opt.badge && (
                        <span style={{
                          ...styles.badge,
                          ...getBadgeStyle(opt.badgeColor),
                        }}>
                          {opt.badge}
                        </span>
                      )}
                    </div>

                    {opt.sublabel && (
                      <span style={styles.sublabel}>
                        {opt.sublabel}
                      </span>
                    )}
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
    fontSize: '0.82rem',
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
    left: '0.65rem',
    display: 'flex',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 1,
  },
  input: {
    width: '100%',
    padding: '0.5rem 2.2rem 0.5rem 2.1rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '0.86rem',
    color: '#0f172a',
    outline: 'none',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
    boxSizing: 'border-box',
  },
  rightIconsBox: {
    position: 'absolute',
    right: '0.4rem',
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
    maxHeight: '230px',
    overflowY: 'auto',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
    zIndex: 50,
    padding: '0.35rem 0',
  },
  dropdownItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.55rem 0.85rem',
    cursor: 'pointer',
    transition: 'background-color 0.12s ease',
    fontSize: '0.85rem',
  },
  badge: {
    fontSize: '0.7rem',
    fontWeight: 600,
    padding: '0.15rem 0.4rem',
    borderRadius: '4px',
    border: '1px solid transparent',
  },
  sublabel: {
    fontSize: '0.74rem',
    color: '#64748b',
    marginTop: '0.15rem',
  },
  emptyMessage: {
    padding: '0.85rem',
    textAlign: 'center',
    fontSize: '0.82rem',
    color: '#94a3b8',
    fontStyle: 'italic',
  },
};

export default SearchableSelect;

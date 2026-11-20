import { useState, useEffect, useCallback } from 'react';
import { Tenant } from '../types';

export type RubroNegocioId = 'GENERAL' | 'SALON' | 'SPA' | 'ESTETICA' | 'BARBERIA';

export interface RubroConfig {
  id: RubroNegocioId;
  nombreRubro: string;
  negocioSingular: string;
  negocioPlural: string;
  profesionalSingular: string;
  profesionalPlural: string;
  badgePublico: string;
  placeholderServicio: string;
  placeholderCategoria: string;
  placeholderDescripcionNegocio: string;
  placeholderNotasCita: string;
}

export const RUBROS_CATALOGO: Record<RubroNegocioId, RubroConfig> = {
  GENERAL: {
    id: 'GENERAL',
    nombreRubro: 'Belleza, Bienestar y Servicios (General)',
    negocioSingular: 'Negocio',
    negocioPlural: 'Negocios',
    profesionalSingular: 'Especialista',
    profesionalPlural: 'Especialistas',
    badgePublico: 'Belleza & Bienestar',
    placeholderServicio: 'Ej. Corte & Styling, Limpieza Facial, Masaje Relajante',
    placeholderCategoria: 'Ej. Cabello, Estética Facial, Spa & Bienestar, Manicura...',
    placeholderDescripcionNegocio:
      'Redacta la presentación de tu negocio (ej. especialidad en cuidado personal, estética, salón de belleza, spa o barbería y atención personalizada)...',
    placeholderNotasCita:
      'Ej. Preferencias del cliente, indicaciones especiales para el servicio o tratamiento...',
  },
  SALON: {
    id: 'SALON',
    nombreRubro: 'Salón de Belleza y Peluquería',
    negocioSingular: 'Salón de Belleza',
    negocioPlural: 'Salones de Belleza',
    profesionalSingular: 'Estilista',
    profesionalPlural: 'Estilistas',
    badgePublico: 'Salón de Belleza',
    placeholderServicio: 'Ej. Corte y Cepillado, Balayage, Hidratación Capilar',
    placeholderCategoria: 'Ej. Colorimetría, Cortes, Tratamientos Capilares, Manicura...',
    placeholderDescripcionNegocio:
      'Redacta la presentación de tu salón de belleza (ej. especialistas en colorimetría, estilismo, cuidado capilar y atención personalizada)...',
    placeholderNotasCita:
      'Ej. Largo del cabello, tono deseado, tratamiento previo o preferencias de estilismo...',
  },
  SPA: {
    id: 'SPA',
    nombreRubro: 'Spa y Centro de Bienestar',
    negocioSingular: 'Spa',
    negocioPlural: 'Spas',
    profesionalSingular: 'Especialista',
    profesionalPlural: 'Especialistas',
    badgePublico: 'Spa & Bienestar',
    placeholderServicio: 'Ej. Masaje Relajante con Piedras Calientes, Ritual Facial Hidratante',
    placeholderCategoria: 'Ej. Masajes Terapéuticos, Rituales de Spa, Hidroterapia, Facial...',
    placeholderDescripcionNegocio:
      'Redacta la presentación de tu spa (ej. experiencias de relajación, bienestar integral, terapias corporales y cuidado personalizado)...',
    placeholderNotasCita:
      'Ej. Nivel de presión preferido en masaje, sensibilidad cutánea o aromaterapia...',
  },
  ESTETICA: {
    id: 'ESTETICA',
    nombreRubro: 'Centro de Estética y Cosmética',
    negocioSingular: 'Centro de Estética',
    negocioPlural: 'Centros de Estética',
    profesionalSingular: 'Cosmetóloga',
    profesionalPlural: 'Cosmetólogas',
    badgePublico: 'Estética & Cosmética',
    placeholderServicio: 'Ej. Limpieza Facial Profunda, Diseño de Cejas, Drenaje Linfático',
    placeholderCategoria: 'Ej. Estética Facial, Estética Corporal, Cejas y Pestañas, Depilación...',
    placeholderDescripcionNegocio:
      'Redacta la presentación de tu centro de estética (ej. tratamientos faciales y corporales, dermoestética, cuidado de la piel y atención profesional)...',
    placeholderNotasCita:
      'Ej. Tipo de piel, alergias conocidas o zona específica a tratar...',
  },
  BARBERIA: {
    id: 'BARBERIA',
    nombreRubro: 'Barbería y Cuidado Masculino',
    negocioSingular: 'Barbería',
    negocioPlural: 'Barberías',
    profesionalSingular: 'Barbero',
    profesionalPlural: 'Barberos',
    badgePublico: 'Barbería',
    placeholderServicio: 'Ej. Corte Clásico & Fade, Perfilado de Barba con Toalla Caliente',
    placeholderCategoria: 'Ej. Cortes, Barba, Cuidado Facial, Rituales...',
    placeholderDescripcionNegocio:
      'Redacta la presentación de tu barbería (ej. cortes clásicos y modernos, diseño de barba y atención personalizada)...',
    placeholderNotasCita:
      'Ej. Prefiere degradado medio, perfilado con navaja y lavado al final...',
  },
};

export const ETIQUETAS_PERSONAL_OPCIONES: { singular: string; plural: string }[] = [
  { singular: 'Especialista', plural: 'Especialistas' },
  { singular: 'Estilista', plural: 'Estilistas' },
  { singular: 'Cosmetóloga', plural: 'Cosmetólogas' },
  { singular: 'Barbero', plural: 'Barberos' },
  { singular: 'Terapeuta', plural: 'Terapeutas' },
  { singular: 'Profesional', plural: 'Profesionales' },
];

const STORAGE_KEY_PREFIX = 'sg_rubro_config_';
const STORAGE_KEY_GLOBAL = 'sg_rubro_config_default';
export const RUBRO_UPDATED_EVENT = 'sg:rubro-updated';

interface StoredRubroPreferences {
  rubroId: RubroNegocioId;
  profesionalSingular?: string;
  profesionalPlural?: string;
}

function getStorageKey(tenantId?: string | null): string {
  return tenantId ? `${STORAGE_KEY_PREFIX}${tenantId}` : STORAGE_KEY_GLOBAL;
}

/**
 * Infiere un rubro visual de respaldo a partir del nombre o descripción del negocio
 * cuando aún no se ha guardado una preferencia explícita en el navegador.
 * Por defecto retorna 'GENERAL' (Especialista / Negocio).
 */
export function inferRubroFromTenant(tenant?: Partial<Tenant> | null): RubroNegocioId {
  if (!tenant) return 'GENERAL';
  const text = `${tenant.nombre_comercial || ''} ${tenant.descripcion || ''} ${tenant.slug_url || ''}`.toLowerCase();
  if (text.includes('estética') || text.includes('estetica') || text.includes('cosmética') || text.includes('cosmetica') || text.includes('facial')) {
    return 'ESTETICA';
  }
  if (text.includes('spa') || text.includes('masaje') || text.includes('wellness') || text.includes('bienestar')) {
    return 'SPA';
  }
  if (text.includes('salón') || text.includes('salon') || text.includes('peluquería') || text.includes('peluqueria') || text.includes('beauty')) {
    return 'SALON';
  }
  return 'GENERAL';
}

export function getRubroConfig(
  tenantId?: string | null,
  tenant?: Partial<Tenant> | null
): RubroConfig {
  if (typeof window === 'undefined') {
    return RUBROS_CATALOGO.GENERAL;
  }

  const raw =
    (tenantId && localStorage.getItem(getStorageKey(tenantId))) ||
    localStorage.getItem(STORAGE_KEY_GLOBAL);

  if (raw) {
    try {
      const parsed: StoredRubroPreferences = JSON.parse(raw);
      const base = RUBROS_CATALOGO[parsed.rubroId] || RUBROS_CATALOGO.GENERAL;
      return {
        ...base,
        profesionalSingular: parsed.profesionalSingular || base.profesionalSingular,
        profesionalPlural: parsed.profesionalPlural || base.profesionalPlural,
      };
    } catch {
      // ignore invalid JSON
    }
  }

  const inferredId = inferRubroFromTenant(tenant);
  const base = RUBROS_CATALOGO[inferredId] || RUBROS_CATALOGO.GENERAL;
  return {
    ...base,
    // Mantener 'Especialista' como etiqueta general predeterminada si es GENERAL
    profesionalSingular: inferredId === 'GENERAL' ? 'Especialista' : base.profesionalSingular,
    profesionalPlural: inferredId === 'GENERAL' ? 'Especialistas' : base.profesionalPlural,
  };
}

export function saveRubroConfig(
  prefs: {
    rubroId: RubroNegocioId;
    profesionalSingular?: string;
    profesionalPlural?: string;
  },
  tenantId?: string | null
): RubroConfig {
  const base = RUBROS_CATALOGO[prefs.rubroId] || RUBROS_CATALOGO.GENERAL;
  const matchEtiqueta = ETIQUETAS_PERSONAL_OPCIONES.find(
    (e) => e.singular.toLowerCase() === (prefs.profesionalSingular || '').toLowerCase()
  );

  const finalPrefs: StoredRubroPreferences = {
    rubroId: base.id,
    profesionalSingular: prefs.profesionalSingular || base.profesionalSingular,
    profesionalPlural:
      prefs.profesionalPlural || matchEtiqueta?.plural || base.profesionalPlural,
  };

  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(finalPrefs);
    localStorage.setItem(STORAGE_KEY_GLOBAL, serialized);
    if (tenantId) {
      localStorage.setItem(getStorageKey(tenantId), serialized);
    }
    window.dispatchEvent(new CustomEvent(RUBRO_UPDATED_EVENT, { detail: finalPrefs }));
  }

  return getRubroConfig(tenantId);
}

/**
 * Convierte códigos internos de rol de base de datos ('BARBER', 'OWNER', 'SUPERADMIN')
 * en etiquetas legibles y comerciales para la interfaz sin modificar la base de datos.
 */
export function formatRoleDisplay(
  rawRole?: string | null,
  profesionalSingular = 'Especialista'
): string {
  const upper = String(rawRole || '').trim().toUpperCase();
  if (upper === 'SUPERADMIN') return 'Superadministrador';
  if (upper === 'OWNER' || upper === 'ADMIN') return 'Administrador';
  if (upper === 'BARBER' || upper === 'BARBERO' || !upper) return profesionalSingular || 'Especialista';
  return rawRole || profesionalSingular || 'Especialista';
}

export function useRubroConfig(
  tenantId?: string | null,
  tenant?: Partial<Tenant> | null
): {
  rubro: RubroConfig;
  updateRubro: (prefs: {
    rubroId: RubroNegocioId;
    profesionalSingular?: string;
    profesionalPlural?: string;
  }) => void;
} {
  const [rubro, setRubro] = useState<RubroConfig>(() => getRubroConfig(tenantId, tenant));

  useEffect(() => {
    setRubro(getRubroConfig(tenantId, tenant));
  }, [tenantId, tenant?.nombre_comercial, tenant?.descripcion]);

  useEffect(() => {
    const handleUpdate = () => {
      setRubro(getRubroConfig(tenantId, tenant));
    };
    window.addEventListener(RUBRO_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(RUBRO_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [tenantId, tenant?.nombre_comercial, tenant?.descripcion]);

  const updateRubro = useCallback(
    (prefs: {
      rubroId: RubroNegocioId;
      profesionalSingular?: string;
      profesionalPlural?: string;
    }) => {
      const updated = saveRubroConfig(prefs, tenantId);
      setRubro(updated);
    },
    [tenantId]
  );

  return { rubro, updateRubro };
}

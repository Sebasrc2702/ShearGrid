import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from './DashboardLayout';
import { 
  DashboardPage, 
  ServiciosPage, 
  ServicioFormPage,
  CategoriasServicioPage,
  AgendaPage, 
  CitaFormPage,
  NegocioPage,
  FranquiciaPage,
  PersonalPage,
  HorariosPage,
  BloqueosPage,
  AdminTenantsPage, 
  AdminUsuariosPage,
  AdminRolesPage,
  AuthPage,
  PublicBookingPage,
  BookingFlowPage,
  PublicConfirmPage,
  PrivacyPolicy,
  TermsConditions,
  CajaPage,
  RepartoIngresosPage,
} from './pages';
import { useAuth } from './context/AuthContext';

/**
 * Página de presentación estática (frontend/public/inicio): se carga fuera de React.
 * Se usa la ruta con index.html porque el servidor de desarrollo de Vite no resuelve "/inicio/".
 */
const LANDING_URL = '/inicio/index.html';

const GoToLanding: React.FC = () => {
  useEffect(() => {
    window.location.replace(LANDING_URL);
  }, []);
  return null;
};

const ProtectedLayout: React.FC = () => {
  const { currentUser, logout } = useAuth();

  if (!currentUser || (currentUser.estado || '').toLowerCase() !== 'activo') {
    if (currentUser && (currentUser.estado || '').toLowerCase() !== 'activo') {
      logout();
    }
    return <Navigate to="/login" replace />;
  }

  return <DashboardLayout />;
};

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Ruta Raíz: Landing Page pública por defecto */}
        <Route path="/" element={<GoToLanding />} />
        <Route path="/inicio" element={<GoToLanding />} />
        <Route path="/inicio/" element={<GoToLanding />} />

        {/* Ruta Pública: Autenticación */}
        <Route path="/login" element={<AuthPage />} />

        {/* Rutas Públicas Legales (OAuth Consent Screen Google Cloud) */}
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/privacidad" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsConditions />} />
        <Route path="/terminos" element={<TermsConditions />} />

        {/* Rutas Públicas: Enlace dinámico de barbería, flujo de reserva y validación */}
        <Route path="/confirmar/:token" element={<PublicConfirmPage />} />
        <Route path="/reservas/confirmar/:token" element={<PublicConfirmPage />} />
        <Route path="/confirmar-cita/:token" element={<PublicConfirmPage />} />
        <Route path="/:slug/reservar" element={<BookingFlowPage />} />
        <Route path="/:slug" element={<PublicBookingPage />} />

        {/* Rutas Protegidas bajo DashboardLayout */}
        <Route element={<ProtectedLayout />}>
          {/* Panel Principal */}
          <Route path="dashboard" element={<DashboardPage />} />
          
          {/* Módulo 1: Administración (SUPERADMIN) */}
          <Route path="admin" element={<Navigate to="/admin/barberias" replace />} />
          <Route path="admin/barberias" element={<AdminTenantsPage />} />
          <Route path="admin/usuarios" element={<AdminUsuariosPage />} />
          <Route path="admin/roles" element={<AdminRolesPage />} />
          <Route path="dashboard/admin" element={<Navigate to="/admin/barberias" replace />} />
          
          {/* Módulo 2: Catálogo de Servicios (OWNER) */}
          <Route path="servicios" element={<ServiciosPage />} />
          <Route path="servicios/nuevo" element={<ServicioFormPage />} />
          <Route path="servicios/categorias" element={<CategoriasServicioPage />} />
          <Route path="servicios/:id/editar" element={<ServicioFormPage />} />
          <Route path="dashboard/servicios" element={<Navigate to="/servicios" replace />} />
          
          {/* Módulo 3: Operaciones & Agenda (OWNER / BARBER) */}
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="agenda/nueva" element={<CitaFormPage />} />
          <Route path="dashboard/agenda" element={<Navigate to="/agenda" replace />} />
          
          {/* Módulo Finanzas: Flujo de Caja y Reparto por Porcentaje (Separación estricta y control RBAC) */}
          <Route path="caja" element={<CajaPage />} />
          <Route path="caja/flujo" element={<Navigate to="/caja" replace />} />
          <Route path="caja/reparto" element={<RepartoIngresosPage />} />
          <Route path="finanzas" element={<Navigate to="/caja" replace />} />
          <Route path="finanzas/caja" element={<Navigate to="/caja" replace />} />
          <Route path="finanzas/reparto" element={<RepartoIngresosPage />} />
          <Route path="dashboard/caja" element={<Navigate to="/caja" replace />} />
          <Route path="dashboard/reparto" element={<Navigate to="/finanzas/reparto" replace />} />
          
          {/* Módulo 4: Configuración de Barbería, Personal y Disponibilidad */}
          <Route path="mi-horario" element={<HorariosPage />} />
          <Route path="negocio" element={<Navigate to="/negocio/perfil" replace />} />
          <Route path="negocio/perfil" element={<NegocioPage />} />
          <Route path="negocio/franquicia" element={<FranquiciaPage />} />
          <Route path="franquicia" element={<Navigate to="/negocio/franquicia" replace />} />
          <Route path="negocio/personal" element={<PersonalPage />} />
          <Route path="negocio/horarios" element={<HorariosPage />} />
          <Route path="negocio/bloqueos" element={<BloqueosPage />} />
          <Route path="dashboard/negocio" element={<Navigate to="/negocio/perfil" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default AppRouter;

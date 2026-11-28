import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProfessorLayout } from '@/layouts/ProfessorLayout';
import { PlanningPage } from '@/pages/profesor/PlanningPage';
import { PlanningAgendaPage } from '@/pages/profesor/PlanningAgendaPage';
import { AcademicManagementPage } from '@/pages/profesor/AcademicManagementPage';
import { ActivitiesPage } from '@/pages/profesor/ActivitiesPage';
import { EvidencePage } from '@/pages/profesor/EvidencePage';
import { InclusionPage } from '@/pages/profesor/InclusionPage';
import { ReplanningPage } from '@/pages/profesor/ReplanningPage';
import { AIAssistantPage } from '@/pages/profesor/AIAssistantPage';
import { NotificationsPage } from '@/pages/profesor/NotificationsPage';
import { SupervisorPlaceholderPage } from '@/pages/supervisor/SupervisorPlaceholderPage';
import { AdministratorPlaceholderPage } from '@/pages/administrator/AdministratorPlaceholderPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root redirect */}
      <Route path="/" element={<Navigate to="/profesor/planificaciones" replace />} />

      {/* Professor Area */}
      <Route path="/profesor" element={<ProfessorLayout />}>
        <Route index element={<Navigate to="planificaciones" replace />} />
        
        {/* 1. Planificaciones */}
        <Route path="planificaciones" element={<PlanningPage />} />
        <Route path="planificaciones/agenda" element={<PlanningAgendaPage />} />

        {/* 2. Actividades */}
        <Route path="actividades" element={<ActivitiesPage />} />

        {/* 3. Gestión académica (Asignaturas + Cursos y paralelos unificados) */}
        <Route path="gestion-academica" element={<AcademicManagementPage />} />

        {/* 4. Ajustes de inclusión */}
        <Route path="inclusion" element={<InclusionPage />} />

        {/* 5. Replanificar */}
        <Route path="replanificar" element={<ReplanningPage />} />

        {/* Additional features preserved */}
        <Route path="asistente" element={<AIAssistantPage />} />
        <Route path="notificaciones" element={<NotificationsPage />} />
        <Route path="evidencias" element={<EvidencePage />} />

        {/* Compatibility Redirects */}
        <Route path="asignaturas" element={<Navigate to="/profesor/gestion-academica?tab=asignaturas" replace />} />
        <Route path="cursos" element={<Navigate to="/profesor/gestion-academica?tab=cursos" replace />} />
        <Route path="agenda" element={<Navigate to="/profesor/planificaciones/agenda" replace />} />
        <Route path="calendario" element={<Navigate to="/profesor/planificaciones" replace />} />
      </Route>

      {/* Placeholders for Future Roles */}
      <Route path="/supervisor/*" element={<SupervisorPlaceholderPage />} />
      <Route path="/administrador/*" element={<AdministratorPlaceholderPage />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/profesor/planificaciones" replace />} />
    </Routes>
  );
};

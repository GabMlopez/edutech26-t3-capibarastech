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
import { SessionProvider } from '@/auth/session';
import { Entrance, Login, Password, Profile, Protected, Recover } from '@/auth/AccessPages';
import { InstitutionPanel } from '@/pages/institucion/InstitutionPanel';

export const AppRoutes: React.FC = () => {
  return (
    <SessionProvider><Routes>
      {/* Root redirect */}
      <Route path="/" element={<Entrance/>} />
      <Route path="/login" element={<Login/>}/><Route path="/recuperar-clave" element={<Recover/>}/>
      <Route path="/cambiar-clave" element={<Password/>}/><Route path="/perfil" element={<Profile/>}/>
      <Route element={<Protected role="administrador"/>}>
        <Route path="/admin/dashboard" element={<InstitutionPanel/>}/>
        <Route path="/administrador/*" element={<Navigate to="/admin/dashboard" replace/>}/>
      </Route>
      <Route element={<Protected role="supervisor"/>}>
        <Route path="/supervisor/dashboard" element={<InstitutionPanel/>}/>
        <Route path="/supervisor" element={<Navigate to="/supervisor/dashboard" replace/>}/>
      </Route>
      <Route element={<Protected role="profesor"/>}>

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

      </Route>

      {/* Fallback */}
      <Route path="*" element={<Entrance/>} />
    </Routes></SessionProvider>
  );
};

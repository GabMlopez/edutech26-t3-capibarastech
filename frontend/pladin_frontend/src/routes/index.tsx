import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProfessorLayout } from '@/layouts/ProfessorLayout';
import { PlanningPage } from '@/pages/profesor/PlanningPage';
import { PlanningAgendaPage } from '@/pages/profesor/PlanningAgendaPage';
import { AcademicManagementPage } from '@/pages/profesor/AcademicManagementPage';
import { EvidencePage } from '@/pages/profesor/EvidencePage';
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
        {/* Professor Area — detailed weekly view is the default landing */}
        <Route path="/profesor" element={<ProfessorLayout />}>
          <Route index element={<Navigate to="agenda" replace />} />

          {/* 1. Detailed weekly agenda (default) */}
          <Route path="planificaciones/agenda" element={<PlanningAgendaPage />} />

          {/* 2. Monthly planning (secondary view) */}
          <Route path="planificaciones" element={<PlanningPage />} />

          {/* 3. Syllabus evidence tracking */}
          <Route path="evidencias" element={<EvidencePage />} />

          {/* 4. Academic management (subjects + courses/parallels unified) */}
          <Route path="gestion-academica" element={<AcademicManagementPage />} />

          {/* 5. AI assistant (weekly generation + replan proposals) */}
          <Route path="asistente" element={<AIAssistantPage />} />

          {/* 6. Notifications (backend alerts / holidays) */}
          <Route path="notificaciones" element={<NotificationsPage />} />

          {/* Compatibility redirects: removed standalone pages now live in the detailed view / feature flows */}
          <Route path="actividades" element={<Navigate to="/profesor/planificaciones/agenda" replace />} />
          <Route path="inclusion" element={<Navigate to="/profesor/planificaciones" replace />} />
          <Route path="replanificar" element={<Navigate to="/profesor/planificaciones" replace />} />

          {/* Legacy aliases */}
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

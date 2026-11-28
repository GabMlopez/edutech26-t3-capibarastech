import React, { useState, useEffect, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { NoticeBanner } from '@/components/common/NoticeBanner';
import { ActivityFormModal } from '@/components/activities/ActivityFormModal';
import { ImportPlanningModal } from '@/components/planning/ImportPlanningModal';
import { DelayJustificationModal } from '@/components/activities/DelayJustificationModal';
import { Guide } from '@/components/ai/Guide';
import { Modal } from '@/components/common/Modal';
import assistantIcon from '@/assets/icon.png';
import { Activity } from '@/types/activity';
import { activitiesService } from '@/services/api/activities.service';
import { notificationsService } from '@/services/api/notifications.service';
import { EvidenceRegisterModal } from '@/components/evidencias/EvidenceRegisterModal';

export interface LayoutContextType {
  setNotice: (msg: string, type?: 'info' | 'warning' | 'success') => void;
  openNewActivityModal: (defaultDate?: string) => void;
  openImportModal: () => void;
  openDelayModal: (activity: Activity) => void;
  openEvidenceRegister: (activity?: Activity) => void;
  openAIAssistant: () => void;
  refreshActivitiesKey: number;
}

export const ProfessorLayout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [notice, setNoticeState] = useState<{
    message: string;
    type?: 'info' | 'warning' | 'success';
  } | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Global modals
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [defaultActivityDate, setDefaultActivityDate] = useState<string | undefined>();
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [delayActivity, setDelayActivity] = useState<Activity | null>(null);
  const [evidenceActivity, setEvidenceActivity] = useState<Activity | null>(null);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    notificationsService.getUnreadCount().then(setUnreadNotifications);
  }, [refreshKey]);

  const showNotice = useCallback(
    (message: string, type: 'info' | 'warning' | 'success' = 'info') => {
      setNoticeState({ message, type });
    },
    []
  );

  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setIsMobileMenuOpen(prev => !prev);
    } else {
      setIsSidebarCollapsed(prev => !prev);
    }
  };

  const handleSaveActivity = async (activityData: Omit<Activity, 'id'>) => {
    await activitiesService.create(activityData);
    showNotice(`La actividad "${activityData.title}" fue añadida a la planificación.`);
    setRefreshKey(prev => prev + 1);
  };

  const handleSaveDelayJustification = async (
    activityId: string,
    reason: string,
    justification: string
  ) => {
    const updated = await activitiesService.justifyDelay(activityId, reason, justification);
    if (updated) {
      showNotice(
        `Atraso justificado. La actividad se mantiene como red hasta la confirmación de replanificación.`
      );
      setRefreshKey(prev => prev + 1);
    }
  };

  const contextValue: LayoutContextType = {
    setNotice: showNotice,
    openNewActivityModal: (date?: string) => {
      setDefaultActivityDate(date);
      setIsNewActivityOpen(true);
    },
    openImportModal: () => setIsImportModalOpen(true),
    openDelayModal: (activity: Activity) => setDelayActivity(activity),
    openEvidenceRegister: (activity?: Activity) => {
      setEvidenceActivity(activity ?? null);
      setIsEvidenceOpen(true);
    },
    openAIAssistant: () => setIsAIAssistantOpen(true),
    refreshActivitiesKey: refreshKey,
  };

  return (
    <div className="min-h-screen bg-[#f4f5f1] text-[#202b28] md:flex">
      <Sidebar
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
      />

      <main className="min-w-0 flex-1 flex flex-col transition-all duration-200">
        <Header onToggleSidebar={handleToggleSidebar} unreadCount={unreadNotifications} />

        <div className="flex-1">
          <div className="mx-auto max-w-[1450px] px-4 py-6 md:px-8 md:py-8">
            {notice && (
              <NoticeBanner
                message={notice.message}
                type={notice.type}
                onClose={() => setNoticeState(null)}
              />
            )}

            {/* Injected Page Content */}
            <Outlet context={contextValue} />

            <footer className="mt-12 border-t border-[#dce2da] pt-4 text-[10px] text-[#9aa39c]">
              PLADIN · Plataforma de Planificación Académica · Espacio Docente
            </footer>
          </div>
        </div>
      </main>

      {/* Floating Action Button (FAB) for AI Assistant */}
      <button
        onClick={() => setIsAIAssistantOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
        aria-label="Abrir asistente de navegación"
        title="Asistente de navegación"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#176b5d] shadow-lg transition-transform duration-200 group-hover:bg-[#12594d] group-hover:scale-105 group-active:scale-95">
          <img
            src={assistantIcon}
            alt=""
            aria-hidden="true"
            className="h-16 w-16 object-contain shrink-0"
          />
        </div>
        <span className="text-xs font-semibold text-[#176b5d] transition-colors group-hover:text-[#12594d]">
          Asistente
        </span>
      </button>

      {/* Global Modals */}
      <ActivityFormModal
        isOpen={isNewActivityOpen}
        onClose={() => setIsNewActivityOpen(false)}
        onSave={handleSaveActivity}
        defaultDate={defaultActivityDate}
      />

      <ImportPlanningModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={msg => {
          showNotice(msg, 'success');
          setRefreshKey(prev => prev + 1);
        }}
      />

      <DelayJustificationModal
        isOpen={!!delayActivity}
        onClose={() => setDelayActivity(null)}
        activity={delayActivity}
        onSave={handleSaveDelayJustification}
      />

      <EvidenceRegisterModal
        isOpen={isEvidenceOpen}
        onClose={() => setIsEvidenceOpen(false)}
        activity={evidenceActivity}
        onSaved={() => {
          showNotice('Evidencia registrada correctamente.', 'success');
          setRefreshKey(prev => prev + 1);
        }}
      />

      <Modal
        isOpen={isAIAssistantOpen}
        onClose={() => setIsAIAssistantOpen(false)}
        title="Guía de Pladin"
        category="Navegación"
      >
        <Guide />
      </Modal>
    </div>
  );
};

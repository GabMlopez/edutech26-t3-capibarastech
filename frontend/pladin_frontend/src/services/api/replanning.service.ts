export interface ReplanningIncidence {
  type: 'feriado' | 'perdida_jornada' | 'alteracion_jornada' | 'atraso_tema' | 'otro';
  affectedDate: string;
  affectedActivityTitle: string;
  courseName: string;
  parallel: string;
  notes: string;
}

export interface ReplanningProposalItem {
  id: string;
  title: string;
  type: 'Clase' | 'Deber' | 'Lección' | 'Prueba' | 'Examen';
  originalDate: string;
  proposedDate: string;
  originalTime: string;
  proposedTime: string;
  changeType: 'Mantenida' | 'Desplazada' | 'Fusionada' | 'Reprogramada';
  reason: string;
}

export interface ReplanningProposal {
  id: string;
  incidence: ReplanningIncidence;
  strategy: 'automatica' | 'manual';
  impactSummary: {
    delayedActivitiesCount: number;
    recoveredHoursCount: number;
    newEndDate: string;
    curriculumCoveragePreserved: boolean;
  };
  items: ReplanningProposalItem[];
}

export const replanningService = {
  async generateProposal(incidence: ReplanningIncidence, strategy: 'automatica' | 'manual'): Promise<ReplanningProposal> {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          id: `prop-${Date.now()}`,
          incidence,
          strategy,
          impactSummary: {
            delayedActivitiesCount: 3,
            recoveredHoursCount: 2,
            newEndDate: '2026-12-04',
            curriculumCoveragePreserved: true,
          },
          items: [
            {
              id: 'item-1',
              title: 'Práctica de laboratorio: Riel de aire',
              type: 'Clase',
              originalDate: incidence.affectedDate || '2026-11-25',
              proposedDate: '2026-11-30',
              originalTime: '07:00 – 08:30',
              proposedTime: '07:00 – 08:00',
              changeType: 'Reprogramada',
              reason: 'Reubicada en primer bloque libre con apoyo de simulación virtual.',
            },
            {
              id: 'item-2',
              title: 'Taller de ejercicios MRU',
              type: 'Deber',
              originalDate: '2026-11-27',
              proposedDate: '2026-11-28',
              originalTime: '11:00 – 11:30',
              proposedTime: '08:00 – 08:45',
              changeType: 'Desplazada',
              reason: 'Extensión de entrega para no coincidir con recuperación.',
            },
            {
              id: 'item-3',
              title: 'Evaluación del parcial',
              type: 'Examen',
              originalDate: '2026-12-02',
              proposedDate: '2026-12-04',
              originalTime: '10:00 – 11:00',
              proposedTime: '10:00 – 11:00',
              changeType: 'Desplazada',
              reason: 'Movida 48 horas para asegurar revisión completa del temario.',
            },
          ],
        });
      }, 600);
    });
  },

  async applyProposal(proposalId: string): Promise<boolean> {
    return Promise.resolve(true);
  },
};

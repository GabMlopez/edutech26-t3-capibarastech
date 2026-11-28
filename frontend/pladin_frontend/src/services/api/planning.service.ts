import { SubjectPlanning, PartialConfig } from '@/types/planning';
import { mockSubjectPlanningFisica, mockPartialConfigs } from '@/mocks/planning';

let planningStore: SubjectPlanning = { ...mockSubjectPlanningFisica };
let partialsStore: PartialConfig[] = [...mockPartialConfigs];

export const planningService = {
  async getPartials(): Promise<PartialConfig[]> {
    return Promise.resolve([...partialsStore]);
  },

  async getPlanning(subjectId?: string, courseId?: string, partialId?: string): Promise<SubjectPlanning> {
    // For now returning our comprehensive physics planning
    return Promise.resolve({ ...planningStore });
  },

  async addTopic(weekNumber: number, title: string, unit: string, description: string) {
    const newTopic = {
      id: `top-${Date.now()}`,
      title,
      description,
      unit,
      weekNumber,
      status: 'Pendiente' as const,
      activities: [],
    };
    const week = planningStore.weeks.find(w => w.academicWeekNumber === weekNumber);
    if (week) {
      week.topics.push(newTopic);
    }
    return Promise.resolve(newTopic);
  },

  async importPlanningFromTemplate(file: File, options?: { replaceExisting?: boolean }): Promise<{
    importedWeeks: number;
    importedTopics: number;
    importedActivities: number;
  }> {
    // Simulated parse and import
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          importedWeeks: 6,
          importedTopics: 12,
          importedActivities: 28,
        });
      }, 700);
    });
  },
};

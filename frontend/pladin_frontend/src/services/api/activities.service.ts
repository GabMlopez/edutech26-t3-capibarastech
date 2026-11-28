import { Activity, ActivityFilterOptions } from '@/types/activity';
import { mockActivities } from '@/mocks/activities';

// In-memory store initialized with mocks
let activitiesStore: Activity[] = [...mockActivities];

export const activitiesService = {
  async getAll(filters?: ActivityFilterOptions): Promise<Activity[]> {
    let result = [...activitiesStore];
    if (filters) {
      if (filters.subject && filters.subject !== 'Todas') {
        result = result.filter(a => a.subjectName === filters.subject);
      }
      if (filters.course && filters.course !== 'Todos') {
        result = result.filter(a => `${a.courseName} · ${a.parallel}` === filters.course || a.courseName === filters.course);
      }
      if (filters.type && filters.type !== 'Todas') {
        result = result.filter(a => a.type === filters.type);
      }
      if (filters.status && filters.status !== 'Todas') {
        result = result.filter(a => a.status === filters.status);
      }
      if (filters.search) {
        const query = filters.search.toLowerCase();
        result = result.filter(
          a =>
            a.title.toLowerCase().includes(query) ||
            a.topicName?.toLowerCase().includes(query) ||
            a.classroom.toLowerCase().includes(query)
        );
      }
    }
    return Promise.resolve(result);
  },

  async getById(id: string): Promise<Activity | undefined> {
    return Promise.resolve(activitiesStore.find(a => a.id === id));
  },

  async create(activityData: Omit<Activity, 'id'>): Promise<Activity> {
    const newActivity: Activity = {
      ...activityData,
      id: `act-${Date.now()}`,
    };
    activitiesStore = [newActivity, ...activitiesStore];
    return Promise.resolve(newActivity);
  },

  async update(id: string, updates: Partial<Activity>): Promise<Activity> {
    const index = activitiesStore.findIndex(a => a.id === id);
    if (index === -1) {
      throw new Error(`Actividad con id ${id} no encontrada`);
    }
    const updated = { ...activitiesStore[index], ...updates };
    activitiesStore[index] = updated;
    return Promise.resolve(updated);
  },

  async delete(id: string): Promise<boolean> {
    const beforeCount = activitiesStore.length;
    activitiesStore = activitiesStore.filter(a => a.id !== id);
    return Promise.resolve(activitiesStore.length < beforeCount);
  },

  async updateStatus(id: string, status: Activity['status']): Promise<Activity> {
    return this.update(id, { status });
  },

  async justifyDelay(id: string, reason: string, justification: string): Promise<Activity> {
    return this.update(id, {
      delayReason: reason,
      delayJustification: justification,
      status: 'Atrasada',
    });
  },
};

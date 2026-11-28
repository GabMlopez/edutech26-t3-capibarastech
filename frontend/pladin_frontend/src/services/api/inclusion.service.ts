import { InclusionAdjustment } from '@/types/inclusion';
import { mockInclusionAdjustments } from '@/mocks/inclusion';

let inclusionStore: InclusionAdjustment[] = [...mockInclusionAdjustments];

export const inclusionService = {
  async getAll(): Promise<InclusionAdjustment[]> {
    return Promise.resolve([...inclusionStore]);
  },

  async toggleApplied(id: string): Promise<InclusionAdjustment> {
    const index = inclusionStore.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Ajuste de inclusión no encontrado');
    const updated = {
      ...inclusionStore[index],
      applied: !inclusionStore[index].applied,
    };
    inclusionStore[index] = updated;
    return Promise.resolve(updated);
  },

  async create(data: Omit<InclusionAdjustment, 'id' | 'createdAt'>): Promise<InclusionAdjustment> {
    const newAdjustment: InclusionAdjustment = {
      ...data,
      id: `inc-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    inclusionStore = [newAdjustment, ...inclusionStore];
    return Promise.resolve(newAdjustment);
  },
};

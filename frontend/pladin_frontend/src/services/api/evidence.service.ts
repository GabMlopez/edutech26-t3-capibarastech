import { ClassEvidence } from '@/types/evidence';
import { mockEvidences } from '@/mocks/evidence';

let evidencesStore: ClassEvidence[] = [...mockEvidences];

export const evidenceService = {
  async getAll(): Promise<ClassEvidence[]> {
    return Promise.resolve([...evidencesStore]);
  },

  async create(data: Omit<ClassEvidence, 'id' | 'registeredAt'>): Promise<ClassEvidence> {
    const newEvidence: ClassEvidence = {
      ...data,
      id: `evi-${Date.now()}`,
      registeredAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    evidencesStore = [newEvidence, ...evidencesStore];
    return Promise.resolve(newEvidence);
  },

  async update(id: string, updates: Partial<ClassEvidence>): Promise<ClassEvidence> {
    const index = evidencesStore.findIndex(e => e.id === id);
    if (index === -1) throw new Error('Evidencia no encontrada');
    const updated = { ...evidencesStore[index], ...updates };
    evidencesStore[index] = updated;
    return Promise.resolve(updated);
  },
};

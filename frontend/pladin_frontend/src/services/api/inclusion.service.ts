import { InclusionAdjustment } from '@/types/inclusion';
import { current } from '@/auth/demo';
const storageKey=()=>{const u=current();if(!u||u.role!=='profesor'||u.provisional)throw Error('Acceso no autorizado.');return `pladin.inclusion.${u.id}`;};
const read = ():InclusionAdjustment[]=>JSON.parse(localStorage.getItem(storageKey())??'[]');
const write = (rows:InclusionAdjustment[])=>localStorage.setItem(storageKey(),JSON.stringify(rows));

export const inclusionService = {
  async getAll(): Promise<InclusionAdjustment[]> {
    return Promise.resolve(read());
  },

  async toggleApplied(id: string): Promise<InclusionAdjustment> {
    const inclusionStore=read();
    const index = inclusionStore.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Ajuste de inclusión no encontrado');
    const updated = {
      ...inclusionStore[index],
      applied: !inclusionStore[index].applied,
    };
    inclusionStore[index] = updated;
    write(inclusionStore);
    return Promise.resolve(updated);
  },

  async create(data: Omit<InclusionAdjustment, 'id' | 'createdAt'>): Promise<InclusionAdjustment> {
    const newAdjustment: InclusionAdjustment = {
      ...data,
      id: `inc-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    write([newAdjustment, ...read()]);
    return Promise.resolve(newAdjustment);
  },
};

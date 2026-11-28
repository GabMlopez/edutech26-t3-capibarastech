import { Subject } from '@/types/subject';
import { mockSubjects } from '@/mocks/subjects';

const subjectsStore: Subject[] = [...mockSubjects];

export const subjectsService = {
  async getAll(): Promise<Subject[]> {
    return Promise.resolve([...subjectsStore]);
  },

  async getById(id: string): Promise<Subject | undefined> {
    return Promise.resolve(subjectsStore.find(s => s.id === id));
  },
};

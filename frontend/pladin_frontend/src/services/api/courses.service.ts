import { CourseParallel } from '@/types/course';
import { mockCourses } from '@/mocks/courses';

const coursesStore: CourseParallel[] = [...mockCourses];

export const coursesService = {
  async getAll(): Promise<CourseParallel[]> {
    return Promise.resolve([...coursesStore]);
  },

  async getById(id: string): Promise<CourseParallel | undefined> {
    return Promise.resolve(coursesStore.find(c => c.id === id));
  },
};

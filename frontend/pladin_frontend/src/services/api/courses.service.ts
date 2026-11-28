import type { CourseParallel } from '@/types/course';
import { scopedData } from '@/auth/demo';
import { subjectsService } from './subjects.service';
export const coursesService = {
  async getAll(): Promise<CourseParallel[]> {
    const subjects = await subjectsService.getAll(),
      data = scopedData();
    return data.classes.map(c => ({
      id: c.id,
      courseName: c.name,
      parallel: '',
      level: 'Curso asignado',
      classroom: data.rooms
        .filter(r => r.classId === c.id)
        .map(r => r.name)
        .join(', '),
      subjects: subjects
        .filter(s => s.assignedCourses.some(x => x.courseId === c.id))
        .map(s => ({
          subjectId: s.id,
          subjectName: s.name,
          hoursPerWeek: s.hoursPerWeek,
          progressPercentage: s.progressPercentage,
        })),
    }));
  },
  async getById(id: string) {
    return (await this.getAll()).find(c => c.id === id);
  },
};

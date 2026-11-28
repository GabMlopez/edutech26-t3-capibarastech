import type { Subject } from '@/types/subject';
import { scopedData, refreshInstitution } from '@/auth/demo';
import { planningService } from './planning.service';
export const subjectsService = {
  async getAll(): Promise<Subject[]> {
    await refreshInstitution();
    const data = scopedData(),
      partials = await planningService.getPartials();
    const partial = partials.find(p => p.isCurrent) ?? partials[0];
    return Promise.all(
      data.subjects.map(async s => {
        const progress = partial
          ? await planningService.getTemaResumen(partial.id, s.name)
          : { total: 0, completados: 0 };
        const assignments = data.assignments.filter(a => a.subjectId === s.id);
        return {
          id: s.id,
          name: s.name,
          code: s.name.slice(0, 3).toUpperCase(),
          color: '#176b5d',
          hoursPerWeek: data.schedules
            .filter(x => x.subjectId === s.id)
            .reduce((n, x) => {
              const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
              return n + (minutes(x.end) - minutes(x.start)) / 60;
            }, 0),
          assignedCourses: data.classes
            .filter(c => assignments.some(a => a.classId === c.id))
            .map(c => ({ courseId: c.id, courseName: c.name, parallel: '', studentsCount: 0 })),
          currentPartial: partial?.name ?? 'Sin parcial',
          progressPercentage: progress.total
            ? Math.round((progress.completados / progress.total) * 100)
            : 0,
          completedTopics: progress.completados,
          totalTopics: progress.total,
        };
      })
    );
  },
  async getById(id: string) {
    return (await this.getAll()).find(s => s.id === id);
  },
};

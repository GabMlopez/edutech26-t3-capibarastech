import { Subject } from '@/types/subject';

export const mockSubjects: Subject[] = [
  {
    id: 'sub_fisica',
    name: 'Física',
    code: 'FIS-02',
    color: '#176b5d',
    hoursPerWeek: 8,
    assignedCourses: [
      {
        courseId: 'crs_2bgu_a',
        courseName: '2.º BGU',
        parallel: 'A',
        studentsCount: 34,
      },
      {
        courseId: 'crs_2bgu_b',
        courseName: '2.º BGU',
        parallel: 'B',
        studentsCount: 32,
      },
    ],
    currentPartial: 'Parcial 2',
    progressPercentage: 67,
  },
  {
    id: 'sub_matematicas',
    name: 'Matemáticas',
    code: 'MAT-01',
    color: '#39745f',
    hoursPerWeek: 6,
    assignedCourses: [
      {
        courseId: 'crs_1bgu_a',
        courseName: '1.º BGU',
        parallel: 'A',
        studentsCount: 36,
      },
    ],
    currentPartial: 'Parcial 2',
    progressPercentage: 72,
  },
  {
    id: 'sub_informatica',
    name: 'Informática',
    code: 'INF-03',
    color: '#718ba0',
    hoursPerWeek: 4,
    assignedCourses: [
      {
        courseId: 'crs_3bgu_a',
        courseName: '3.º BGU',
        parallel: 'A',
        studentsCount: 30,
      },
    ],
    currentPartial: 'Parcial 2',
    progressPercentage: 60,
  },
];

import { CourseParallel } from '@/types/course';

export const mockCourses: CourseParallel[] = [
  {
    id: 'crs_2bgu_a',
    courseName: '2.º BGU',
    level: 'Bachillerato General Unificado',
    parallel: 'A',
    classroom: 'Laboratorio de Ciencias 2 / Aula 14',
    tutorName: 'Lic. Mariana Gómez',
    subjects: [
      {
        subjectId: 'sub_fisica',
        subjectName: 'Física',
        hoursPerWeek: 4,
        progressPercentage: 67,
      },
    ],
  },
  {
    id: 'crs_2bgu_b',
    courseName: '2.º BGU',
    level: 'Bachillerato General Unificado',
    parallel: 'B',
    classroom: 'Aula 15',
    tutorName: 'Prof. Carlos Rivera',
    subjects: [
      {
        subjectId: 'sub_fisica',
        subjectName: 'Física',
        hoursPerWeek: 4,
        progressPercentage: 64,
      },
    ],
  },
  {
    id: 'crs_1bgu_a',
    courseName: '1.º BGU',
    level: 'Bachillerato General Unificado',
    parallel: 'A',
    classroom: 'Aula 08',
    tutorName: 'Lic. Silvia Paredes',
    subjects: [
      {
        subjectId: 'sub_matematicas',
        subjectName: 'Matemáticas',
        hoursPerWeek: 6,
        progressPercentage: 72,
      },
    ],
  },
  {
    id: 'crs_3bgu_a',
    courseName: '3.º BGU',
    level: 'Bachillerato General Unificado',
    parallel: 'A',
    classroom: 'Laboratorio de Computación 1',
    tutorName: 'Ing. Rodrigo Vega',
    subjects: [
      {
        subjectId: 'sub_informatica',
        subjectName: 'Informática',
        hoursPerWeek: 4,
        progressPercentage: 60,
      },
    ],
  },
];

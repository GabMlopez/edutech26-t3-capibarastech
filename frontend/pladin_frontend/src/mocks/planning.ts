import { SubjectPlanning, PartialConfig } from '@/types/planning';
import { mockActivities } from './activities';

export const mockPartialConfigs: PartialConfig[] = [
  {
    id: 'parcial-1',
    name: 'Parcial 1',
    order: 1,
    startDate: '2026-09-01',
    endDate: '2026-10-31',
    isCurrent: false,
  },
  {
    id: 'parcial-2',
    name: 'Parcial 2',
    order: 2,
    startDate: '2026-11-01',
    endDate: '2026-12-22',
    isCurrent: true,
  },
  {
    id: 'parcial-3',
    name: 'Parcial 3',
    order: 3,
    startDate: '2027-01-05',
    endDate: '2027-03-15',
    isCurrent: false,
  },
  {
    id: 'parcial-4',
    name: 'Parcial 4',
    order: 4,
    startDate: '2027-03-16',
    endDate: '2027-05-30',
    isCurrent: false,
  },
];

export const mockSubjectPlanningFisica: SubjectPlanning = {
  id: 'plan-fisica-2bgu-a-p2',
  subjectId: 'sub_fisica',
  subjectName: 'Física',
  courseId: 'crs_2bgu_a',
  courseName: '2.º BGU',
  parallel: 'A',
  partial: mockPartialConfigs[1],
  totalPlannedActivities: 24,
  completedActivities: 16,
  pendingActivities: 6,
  unregisteredActivities: 2,
  progressPercentage: 67,
  weeks: [
    {
      weekNumber: 1,
      academicWeekNumber: 47,
      startDate: '2026-11-19',
      endDate: '2026-11-25',
      topics: [
        {
          id: 'top-0',
          title: 'Introducción a magnitudes vectoriales en cinemática',
          description: 'Vectores de posición, desplazamiento y velocidad media.',
          unit: 'Unidad 2 · Cinemática Vectorial',
          weekNumber: 47,
          status: 'Atrasado',
          hasDelay: true,
          delayDetails: {
            cause: 'Pérdida de jornada',
            justification: 'Suspensión de jornada por reunión docente zonal.',
            reportedAt: '2026-11-25',
          },
          activities: [mockActivities[7]],
        },
      ],
    },
    {
      weekNumber: 2,
      academicWeekNumber: 48,
      startDate: '2026-11-26',
      endDate: '2026-12-02',
      topics: [
        {
          id: 'top-1',
          title: 'Movimiento rectilíneo uniforme (MRU)',
          description: 'Ecuaciones horarias, rapidez media y gráficas de posición respecto al tiempo.',
          unit: 'Unidad 2 · Cinemática Vectorial',
          weekNumber: 48,
          status: 'En desarrollo',
          activities: [
            mockActivities[6],
            mockActivities[0],
            mockActivities[2],
            mockActivities[4],
          ],
        },
      ],
    },
    {
      weekNumber: 3,
      academicWeekNumber: 49,
      startDate: '2026-12-03',
      endDate: '2026-12-09',
      topics: [
        {
          id: 'top-2',
          title: 'Movimiento rectilíneo uniformemente variado (MRUV) y caída libre',
          description: 'Aceleración constante, fórmulas cinemáticas y gravedad.',
          unit: 'Unidad 2 · Cinemática Vectorial',
          weekNumber: 49,
          status: 'Pendiente',
          activities: [mockActivities[5]],
        },
      ],
    },
    {
      weekNumber: 4,
      academicWeekNumber: 50,
      startDate: '2026-12-10',
      endDate: '2026-12-16',
      topics: [
        {
          id: 'top-3',
          title: 'Lanzamiento vertical y problemas de encuentro cinemático',
          description: 'Condiciones de frontera y resolución analítica de encuentros.',
          unit: 'Unidad 2 · Cinemática Vectorial',
          weekNumber: 50,
          status: 'Pendiente',
          activities: [],
        },
      ],
    },
  ],
};

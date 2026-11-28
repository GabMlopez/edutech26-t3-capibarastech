import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CourseParallel } from '@/types/course';
import { coursesService } from '@/services/api/courses.service';

export const CoursesPage: React.FC = () => {
  const [courses, setCourses] = useState<CourseParallel[]>([]);

  useEffect(() => {
    coursesService.getAll().then(setCourses);
  }, []);

  // Group by Course Name (e.g. 2.º BGU, 1.º BGU, 3.º BGU)
  const groupedCourses = courses.reduce<Record<string, CourseParallel[]>>((acc, curr) => {
    if (!acc[curr.courseName]) acc[curr.courseName] = [];
    acc[curr.courseName].push(curr);
    return acc;
  }, {});

  return (
    <div>
      {/* Header */}
      <div className="border-b border-[#dce2da] pb-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
          Distribución de cursos
        </p>
        <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
          Mis cursos / paralelos
        </h1>
        <p className="mt-2 text-[13px] text-[#77837c]">
          Consulta las secciones y paralelos asignados con sus materias y avance curricular
          correspondiente.
        </p>
      </div>

      {/* Courses Hierarchy List */}
      <div className="mt-8 space-y-6">
        {Object.entries(groupedCourses).map(([courseName, parallels]) => (
          <div key={courseName} className="border border-[#dce2da] bg-[#fbfcf9]">
            {/* Grade/Level Header */}
            <div className="flex items-center justify-between border-b border-[#dce2da] bg-[#f0f3ee] px-5 py-3">
              <div>
                <h2 className="text-base font-semibold text-[#1d2c25]">{courseName}</h2>
                <p className="text-[11px] text-[#718078]">{parallels[0].level}</p>
              </div>
              <span className="text-xs font-semibold text-[#66766e]">
                {parallels.length} paralelo(s) a cargo
              </span>
            </div>

            {/* Parallels grid */}
            <div className="grid divide-y divide-[#e5e9e2] md:grid-cols-2 md:divide-x md:divide-y-0">
              {parallels.map(p => (
                <div key={p.id} className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-[#176b5d] text-sm font-bold text-white">
                      {p.parallel}
                    </span>
                    <span className="text-xs text-[#718078]">{p.classroom}</span>
                  </div>

                  {p.tutorName && (
                    <p className="mt-3 text-xs text-[#62736b]">
                      <span className="font-semibold text-[#3b4b43]">Tutor de aula:</span>{' '}
                      {p.tutorName}
                    </p>
                  )}

                  {/* Subjects taught to this parallel */}
                  <div className="mt-4 border-t border-[#e5e9e2] pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#829087]">
                      Asignaturas a tu cargo:
                    </p>
                    <div className="mt-2 space-y-3">
                      {p.subjects.map(s => (
                        <div key={s.subjectId} className="border border-[#e5e9e2] bg-[#f9faf7] p-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-[#202b28]">{s.subjectName}</span>
                            <span className="text-[#176b5d]">{s.progressPercentage}% avance</span>
                          </div>
                          <div className="mt-2 h-1.5 w-full bg-[#e3e8e1]">
                            <div
                              className="h-full bg-[#176b5d]"
                              style={{ width: `${s.progressPercentage}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <Link
                      to="/profesor/planificaciones"
                      className="text-xs font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
                    >
                      Acceder a la planificación →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Subject } from '@/types/subject';
import { CourseParallel } from '@/types/course';
import { subjectsService } from '@/services/api/subjects.service';
import { coursesService } from '@/services/api/courses.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const AcademicManagementPage: React.FC = () => {
  const { openImportModal, setNotice } = useOutletContext<LayoutContextType>();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'asignaturas' | 'cursos'>(
    tabParam === 'cursos' ? 'cursos' : 'asignaturas'
  );

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<CourseParallel[]>([]);

  useEffect(() => {
    if (tabParam === 'cursos') {
      setActiveTab('cursos');
    } else if (tabParam === 'asignaturas') {
      setActiveTab('asignaturas');
    }
  }, [tabParam]);

  useEffect(() => {
    subjectsService
      .getAll()
      .then(setSubjects)
      .catch(e => setNotice(e.message, 'warning'));
    coursesService
      .getAll()
      .then(setCourses)
      .catch(e => setNotice(e.message, 'warning'));
  }, []);

  const handleTabChange = (tab: 'asignaturas' | 'cursos') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Group by Course Name (e.g. 2.º BGU, 1.º BGU, 3.º BGU)
  const groupedCourses = courses.reduce<Record<string, CourseParallel[]>>((acc, curr) => {
    if (!acc[curr.courseName]) acc[curr.courseName] = [];
    acc[curr.courseName].push(curr);
    return acc;
  }, {});

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Organización lectiva
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Gestión académica
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Consulta tus asignaturas asignadas, paralelos a cargo y avance del sílabo.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={openImportModal}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#40534a] hover:bg-[#f6f8f4] transition-colors"
          >
            <Icon name="upload" size={15} /> Importar planificación
          </button>
        </div>
      </div>

      {/* Tabs: Asignaturas / Cursos y paralelos */}
      <div className="mt-6 flex border-b border-[#dce2da]">
        <button
          onClick={() => handleTabChange('asignaturas')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-xs font-semibold transition-colors ${
            activeTab === 'asignaturas'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          <Icon name="book" size={15} />
          <span>Asignaturas ({subjects.length})</span>
        </button>
        <button
          onClick={() => handleTabChange('cursos')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-xs font-semibold transition-colors ${
            activeTab === 'cursos'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          <Icon name="building" size={15} />
          <span>Cursos y paralelos ({courses.length})</span>
        </button>
      </div>

      {/* Tab 1: Asignaturas */}
      {activeTab === 'asignaturas' && (
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map(sub => (
            <div
              key={sub.id}
              className="flex flex-col justify-between border border-[#dce2da] bg-[#fbfcf9] p-6 transition-all hover:border-[#176b5d] hover:shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between">
                  <span className="rounded bg-[#edf3ee] px-2.5 py-1 text-[10px] font-mono font-semibold text-[#176b5d]">
                    {sub.code}
                  </span>
                  <span className="text-[11px] font-semibold text-[#7c8b82]">
                    {sub.hoursPerWeek} horas / sem.
                  </span>
                </div>

                <h2 className="mt-4 text-xl font-semibold text-[#1d2c25]">{sub.name}</h2>
                <p className="mt-1 text-xs text-[#718078]">{sub.currentPartial}</p>

                {/* Assigned courses */}
                <div className="mt-5 border-t border-[#e5e9e2] pt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#829087]">
                    Cursos y paralelos asignados:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sub.assignedCourses.map((c, i) => (
                      <span
                        key={i}
                        className="rounded border border-[#dce2da] bg-white px-2 py-1 text-xs font-medium text-[#293831]"
                      >
                        {c.courseName} · {c.parallel}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#718078]">Cumplimiento del sílabo</span>
                    <span className="font-semibold text-[#176b5d]">
                      {sub.completedTopics ?? 0}/{sub.totalTopics ?? 0} temas
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full bg-[#e3e8e1]">
                    <div
                      className="h-full bg-[#176b5d]"
                      style={{ width: `${sub.completedTopics ?? 0}/{sub.totalTopics??0} temas` }}
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 flex items-center justify-between border-t border-[#e5e9e2] pt-4 text-xs">
                <Link
                  to="/profesor/planificaciones"
                  className="font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
                >
                  Ver planificación →
                </Link>
                <Link
                  to="/profesor/planificaciones/agenda"
                  className="text-[#65766c] hover:text-[#1d2c25] hover:bg-[#e2ede4]"
                >
                  Actividades
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Cursos y paralelos */}
      {activeTab === 'cursos' && (
        <div className="mt-6 space-y-6">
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
                          <div
                            key={s.subjectId}
                            className="border border-[#e5e9e2] bg-[#f9faf7] p-3"
                          >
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
      )}
    </div>
  );
};

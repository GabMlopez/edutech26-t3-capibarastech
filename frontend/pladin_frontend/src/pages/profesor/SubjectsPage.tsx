import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Subject } from '@/types/subject';
import { subjectsService } from '@/services/api/subjects.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const SubjectsPage: React.FC = () => {
  const { openImportModal } = useOutletContext<LayoutContextType>();
  const [subjects, setSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    subjectsService.getAll().then(setSubjects);
  }, []);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Carga lectiva docente
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Mis asignaturas
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Materias asignadas a tu perfil docente para el periodo lectivo en curso.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={openImportModal}
            className="inline-flex items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#40534a] hover:bg-[#f6f8f4]"
          >
            <Icon name="upload" size={15} /> Importar planificación
          </button>
        </div>
      </div>

      {/* Subjects Grid */}
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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
                  <span className="font-semibold text-[#176b5d]">{sub.progressPercentage}%</span>
                </div>
                <div className="mt-2 h-2 w-full bg-[#e3e8e1]">
                  <div
                    className="h-full bg-[#176b5d]"
                    style={{ width: `${sub.progressPercentage}%` }}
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
    </div>
  );
};

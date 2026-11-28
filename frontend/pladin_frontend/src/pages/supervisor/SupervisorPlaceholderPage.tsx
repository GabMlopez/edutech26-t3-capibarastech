import React from 'react';
import { Link } from 'react-router-dom';

export const SupervisorPlaceholderPage: React.FC = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f1] p-6 text-center text-[#202b28]">
      <div className="max-w-md border border-[#dce2da] bg-[#fbfcf9] p-8 shadow-sm">
        <span className="rounded bg-[#edf3ee] px-2.5 py-1 text-xs font-semibold uppercase text-[#176b5d]">
          Próximo lanzamiento
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#1d2c25]">
          Módulo de Supervisión de Área
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#687770]">
          La definición central del calendario, asignación de materias por área y reportes institucionales de cumplimiento estarán disponibles en la siguiente fase.
        </p>
        <div className="mt-6">
          <Link
            to="/profesor"
            className="inline-block rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d]"
          >
            ← Volver al Espacio del Profesor
          </Link>
        </div>
      </div>
    </div>
  );
};

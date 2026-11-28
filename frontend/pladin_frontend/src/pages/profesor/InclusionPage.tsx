import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Modal } from '@/components/common/Modal';
import { InclusionAdjustment, InclusionCategory } from '@/types/inclusion';
import { Activity } from '@/types/activity';
import { inclusionService } from '@/services/api/inclusion.service';
import { activitiesService } from '@/services/api/activities.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

const CATEGORIES: InclusionCategory[] = [
  'Adaptaciones de evaluación',
  'Adaptaciones metodológicas',
  'Adaptaciones de acceso y recursos',
  'Adaptaciones de tiempo',
];

export const InclusionPage: React.FC = () => {
  const [query]=useSearchParams(); const preset=query.get('actividad')??'';
  const { setNotice } = useOutletContext<LayoutContextType>();
  const [adjustments, setAdjustments] = useState<InclusionAdjustment[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<InclusionCategory | 'Todas'>('Todas');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<InclusionCategory>('Adaptaciones de evaluación');
  const [newSummary, setNewSummary] = useState('');
  const [selectedActivityId, setSelectedActivityId] = useState(preset);
  const [newNotes, setNewNotes] = useState('');

  useEffect(() => {
    inclusionService.getAll().then(setAdjustments);
    activitiesService.getAll().then(setActivities);
  }, []);

  const totalCount = adjustments.length;
  const appliedCount = adjustments.filter(a => a.applied).length;
  const pendingCount = totalCount - appliedCount;
  const appliedPercentage = totalCount > 0 ? Math.round((appliedCount / totalCount) * 100) : 0;

  const handleToggle = async (id: string, currentApplied: boolean) => {
    const updated = await inclusionService.toggleApplied(id);
    setAdjustments(prev => prev.map(a => (a.id === id ? updated : a)));
    setNotice(
      `Adaptación "${updated.title}" marcada como ${updated.applied ? 'aplicada' : 'pendiente'}.`
    );
  };

  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;

    const act = activities.find(a => a.id === selectedActivityId);

    const created = await inclusionService.create({
      title: newTitle.trim(),
      adaptationSummary: newSummary.trim(),
      adaptationCategory: newCategory,
      applied: false,
      activityId: act?.id,
      activityTitle: act?.title,
      subjectName: act?.subjectName,
      courseName: act?.courseName,
      parallel: act?.parallel,
      date: act?.date,
      notes: newNotes.trim() || undefined,
    });

    setAdjustments(prev => [created, ...prev]);
    setIsModalOpen(false);
    setNewTitle('');
    setNewSummary('');
    setNewNotes('');
    setNotice('Nueva adaptación añadida a la lista de verificación.', 'success');
  };

  const filteredCategories = useMemo(() => {
    if (selectedCategory === 'Todas') return CATEGORIES;
    return [selectedCategory];
  }, [selectedCategory]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Inclusión y diversidad en el aula
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Ajustes de inclusión
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Lista de verificación de adaptaciones curriculares, metodológicas y de acceso aplicadas a tus actividades.
          </p><p className="text-xs text-[#62736b]">Los ajustes de esta versión se guardan en este navegador.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#176b5d] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#12594d] transition-colors"
          >
            <Icon name="plus" size={15} /> Añadir adaptación
          </button>
        </div>
      </div>

      {/* Summary KPI Bar */}
      <div className="mt-6 grid grid-cols-2 gap-4 border border-[#dce2da] bg-[#fbfcf9] p-5 sm:grid-cols-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Total adaptaciones
          </p>
          <p className="mt-1 text-2xl font-bold text-[#1d2c25]">{totalCount}</p>
          <p className="text-[11px] text-[#718078]">En el periodo actual</p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Aplicadas en clase
          </p>
          <p className="mt-1 text-2xl font-bold text-[#39745f]">{appliedCount}</p>
          <p className="text-[11px] text-[#718078]">Verificadas por el docente</p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Pendientes de aplicar
          </p>
          <p className="mt-1 text-2xl font-bold text-[#b95039]">{pendingCount}</p>
          <p className="text-[11px] text-[#718078]">Por ejecutar en próximas clases</p>
        </div>

        <div>
          <div className="flex justify-between text-xs">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
              Tasa de aplicación
            </span>
            <span className="font-bold text-[#176b5d]">{appliedPercentage}%</span>
          </div>
          <div className="mt-2 h-2 w-full bg-[#e3e8e1]">
            <div
              className="h-full bg-[#176b5d] transition-all duration-300"
              style={{ width: `${appliedPercentage}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[#89948e]">Cumplimiento de adaptaciones</p>
        </div>
      </div>

      {/* Filter Category Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-[#dce2da] pb-3 text-xs">
        <button
          onClick={() => setSelectedCategory('Todas')}
          className={`rounded px-3 py-1.5 font-semibold transition-colors ${
            selectedCategory === 'Todas'
              ? 'bg-[#176b5d] text-white'
              : 'text-[#6d7c74] hover:bg-[#edf3ee] hover:text-[#176b5d]'
          }`}
        >
          Todas ({totalCount})
        </button>
        {CATEGORIES.map(cat => {
          const count = adjustments.filter(a => a.adaptationCategory === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded px-3 py-1.5 font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#176b5d] text-white'
                  : 'text-[#6d7c74] hover:bg-[#edf3ee] hover:text-[#176b5d]'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Checklist Sections by Category */}
      <div className="mt-6 space-y-6">
        {filteredCategories.map(cat => {
          const catItems = adjustments.filter(a => a.adaptationCategory === cat);
          if (catItems.length === 0) return null;

          return (
            <div key={cat} className="border border-[#dce2da] bg-[#fbfcf9]">
              {/* Category Header */}
              <div className="flex items-center justify-between border-b border-[#dce2da] bg-[#f0f3ee] px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-[#176b5d] text-white text-[11px]">
                    ✓
                  </span>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#1d2c25]">
                    {cat}
                  </h2>
                </div>
                <span className="text-[11px] text-[#718078]">
                  {catItems.filter(i => i.applied).length} de {catItems.length} aplicadas
                </span>
              </div>

              {/* Checklist Items */}
              <div className="divide-y divide-[#e5e9e2]">
                {catItems.map(item => (
                  <div
                    key={item.id}
                    onClick={() => handleToggle(item.id, item.applied)}
                    className={`flex cursor-pointer items-start gap-3.5 p-4 transition-colors hover:bg-[#f6f9f6] ${
                      item.applied ? 'bg-white' : 'bg-[#fcfdfc]'
                    }`}
                  >
                    {/* Checkbox */}
                    <div className="pt-0.5">
                      <input
                        type="checkbox"
                        checked={item.applied}
                        onChange={() => {}}
                        className="h-4 w-4 cursor-pointer rounded border-[#cbd4cc] accent-[#176b5d]"
                      />
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3
                          className={`text-xs font-semibold ${
                            item.applied ? 'text-[#1d2c25]' : 'text-[#3b4b43]'
                          }`}
                        >
                          {item.title}
                        </h3>

                        {/* Status Badge */}
                        <span
                          className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                            item.applied
                              ? 'border-[#39745f] bg-[#e7f2ed] text-[#245946]'
                              : 'border-[#c18a43] bg-[#fdf7ee] text-[#86591e]'
                          }`}
                        >
                          {item.applied ? 'Aplicada' : 'Pendiente'}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-[#52635a] leading-relaxed">
                        {item.adaptationSummary}
                      </p>

                      {/* Extra context tags */}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#7a8780]">
                        {item.activityTitle && (
                          <span className="font-medium text-[#46564d]">
                            Actividad: {item.activityTitle}
                          </span>
                        )}
                        {item.subjectName && (
                          <span>
                            {item.subjectName} · {item.courseName} {item.parallel}
                          </span>
                        )}
                        {item.notes && (
                          <span className="italic text-[#83918b]">«{item.notes}»</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal to Add New Adaptation */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Nueva adaptación de inclusión"
        category="Lista de verificación"
        maxWidth="md"
      >
        <form onSubmit={handleCreateAdjustment} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#46564d]">
              Categoría de la adaptación *
              <select
                value={newCategory}
                onChange={e => setNewCategory(e.target.value as InclusionCategory)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[#46564d]">
              Nombre de la adaptación *
              <input
                type="text"
                required
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="Ej. Tiempo adicional de 15 minutos en talleres"
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[#46564d]">
              Descripción breve y aplicación práctica *
              <textarea
                rows={2}
                required
                value={newSummary}
                onChange={e => setNewSummary(e.target.value)}
                placeholder="Detalle de cómo se aplicará el ajuste en el aula o examen..."
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[#46564d]">
              Vincular a actividad (opcional)
              <select
                value={selectedActivityId}
                onChange={e => setSelectedActivityId(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="">Ninguna / Aplicación general</option>
                {activities.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.subjectName} · {a.courseName} {a.parallel})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[#46564d]">
              Notas u observaciones pedagógicas
              <input
                type="text"
                value={newNotes}
                onChange={e => setNewNotes(e.target.value)}
                placeholder="Ej. Recomendado para reducir sobrecarga cognitiva."
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-[#718078]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim() || !newSummary.trim()}
              className="rounded-md bg-[#176b5d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
            >
              Guardar en checklist
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

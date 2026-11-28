import { useMemo, useState } from "react";
type Item = {
  id: number;
  day: number;
  time: string;
  end: string;
  subject: string;
  course: string;
  title: string;
  type: "Clase" | "Deber" | "Evaluación";
  status: "Programada" | "En curso" | "Completada";
};
const initial: Item[] = [{
  id: 1,
  day: 27,
  time: "07:00",
  end: "08:00",
  subject: "Física",
  course: "2.º BGU · A",
  title: "Movimiento rectilíneo uniforme",
  type: "Clase",
  status: "En curso"
}, {
  id: 2,
  day: 27,
  time: "09:00",
  end: "09:40",
  subject: "Matemáticas",
  course: "1.º BGU · A",
  title: "Sistemas de ecuaciones",
  type: "Clase",
  status: "Programada"
}, {
  id: 3,
  day: 27,
  time: "11:00",
  end: "11:30",
  subject: "Física",
  course: "2.º BGU · A",
  title: "Taller de ejercicios MRU",
  type: "Deber",
  status: "Programada"
}, {
  id: 4,
  day: 28,
  time: "08:00",
  end: "09:00",
  subject: "Informática",
  course: "3.º BGU · A",
  title: "Estructuras de datos",
  type: "Clase",
  status: "Programada"
}, {
  id: 5,
  day: 30,
  time: "07:00",
  end: "08:00",
  subject: "Física",
  course: "2.º BGU · A",
  title: "Movimiento rectilíneo variado",
  type: "Clase",
  status: "Programada"
}, {
  id: 6,
  day: 2,
  time: "10:00",
  end: "11:00",
  subject: "Física",
  course: "2.º BGU · A",
  title: "Evaluación del parcial",
  type: "Evaluación",
  status: "Programada"
}];
const weekdays = [{
  d: 26,
  n: "Jue"
}, {
  d: 27,
  n: "Vie"
}, {
  d: 28,
  n: "Sáb"
}, {
  d: 29,
  n: "Dom"
}, {
  d: 30,
  n: "Lun"
}];
const Icon = ({
  name
}: {
  name: string;
}) => {
  const p: Record<string, string> = {
    calendar: "M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z",
    book: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21zM4 4.5v16.5",
    plus: "M12 5v14m-7-7h14",
    chevron: "m9 18 6-6-6-6",
    upload: "M12 16V4m-5 5 5-5 5 5M4 20h16",
    filter: "M4 6h16M7 12h10m-7 6h4",
    clock: "M12 8v4l3 2m7-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0z"
  };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p[name] || p.calendar} /></svg>;
};
export const PladinPanelDelProfesor = () => {
  const [items, setItems] = useState(initial),
    [subject, setSubject] = useState("Todas"),
    [week, setWeek] = useState(0),
    [showNew, setShowNew] = useState(false),
    [title, setTitle] = useState(""),
    [type, setType] = useState<Item["type"]>("Clase"),
    [notice, setNotice] = useState("");
  const days = week === 0 ? weekdays : [{
    d: 1,
    n: "Mar"
  }, {
    d: 2,
    n: "Mié"
  }, {
    d: 3,
    n: "Jue"
  }, {
    d: 4,
    n: "Vie"
  }, {
    d: 5,
    n: "Sáb"
  }];
  const visible = useMemo(() => items.filter(x => subject === "Todas" || x.subject === subject), [items, subject]);
  const add = () => {
    if (!title.trim()) return;
    setItems(v => [...v, {
      id: Date.now(),
      day: 30,
      time: "12:00",
      end: "13:00",
      subject: subject === "Todas" ? "Física" : subject,
      course: "2.º BGU · A",
      title,
      type,
      status: "Programada"
    }]);
    setTitle("");
    setShowNew(false);
    setNotice("La actividad se añadió al calendario.");
  };
  return <div className="min-h-screen bg-[#f4f5f1] text-[#202b28] md:flex">
    <aside className="hidden w-[224px] shrink-0 flex-col border-r border-[#e1e5df] bg-[#fbfcf9] px-5 py-6 md:flex">
      <div className="mb-12 flex items-center gap-3 px-1"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176b5d] text-white"><Icon name="book" /></div><div><div className="text-[21px] font-bold tracking-[-1px]">pladin<span className="text-[#176b5d]">.</span></div><div className="text-[9px] uppercase tracking-[.2em] text-[#83918b]">Gestión académica</div></div></div>
      <p className="mb-3 px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#89948e]">Menú principal</p>
      <nav className="space-y-1 text-[13px]"><button className="flex w-full items-center gap-3 rounded-md border-l-[3px] border-[#176b5d] bg-[#edf3ee] px-3 py-3 text-left font-semibold text-[#176b5d]"><Icon name="calendar" />Agenda académica</button>{["Planificaciones", "Asignaturas", "Cursos y paralelos", "Registro de evidencias", "Informes"].map((x, i) => <button key={x} onClick={() => setNotice(x + " estará disponible en la siguiente vista del prototipo.")} className="flex w-full items-center gap-3 rounded-md border-l-[3px] border-transparent px-3 py-3 text-left text-[#68756f] hover:bg-[#f0f3ef]"><span className="w-[17px] text-center text-[15px]">{["▤", "▧", "♧", "▣", "⌁"][i]}</span>{x}</button>)}</nav>
      <div className="mt-auto border-t border-[#e6e9e3] pt-5"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dce9df] text-xs font-bold text-[#285f50]">JL</div><div><p className="text-xs font-semibold">Jorge López</p><p className="mt-0.5 text-[10px] text-[#89948e]">Docente · Física</p></div><button className="ml-auto text-[#89948e]" aria-label="Opciones">···</button></div></div>
    </aside>
    <main className="min-w-0 flex-1">
      <header className="flex h-[58px] items-center justify-between border-b border-[#e1e5df] bg-[#fbfcf9] px-5 md:px-9"><div className="flex items-center gap-2 text-xs text-[#87928c]"><span className="font-semibold text-[#26342e]">Agenda académica</span><span>/</span><span>Periodo lectivo 2026–2027</span></div><div className="flex items-center gap-4 text-xs text-[#69766f]"><button onClick={() => setNotice("No hay notificaciones pendientes.")} aria-label="Notificaciones">♧</button><span className="hidden sm:inline">Institución Educativa · Jornada matutina</span></div></header>
      <div className="mx-auto max-w-[1450px] px-5 py-7 md:px-9 md:py-9">
        {notice && <div role="status" className="mt-4 flex justify-between border-l-2 border-[#176b5d] bg-[#eaf1eb] px-4 py-3 text-xs text-[#315d4d]">{notice}<button onClick={() => setNotice("")}>✕</button></div>}
        <div className="mt-6 flex flex-col justify-between gap-4 md:flex-row md:items-center"><div><div className="flex items-center gap-3"><h2 className="text-[17px] font-semibold tracking-[-.3px]">Noviembre — Diciembre 2026</h2><span className="rounded-sm bg-[#e5ebe4] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#65766c]">Parcial 2</span></div><p className="mt-1 text-xs text-[#89938d]">Del 26 de noviembre al 2 de diciembre</p></div><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-[11px] text-[#77837c]"><Icon name="filter" /><span className="sr-only">Filtrar asignatura</span><select value={subject} onChange={e => setSubject(e.target.value)} className="rounded-md border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#3b4b43] outline-none focus:border-[#176b5d]"><option>Todas</option><option>Física</option><option>Matemáticas</option><option>Informática</option></select></label><div className="flex overflow-hidden rounded-md border border-[#d7ded6] bg-white"><button onClick={() => setWeek(0)} className={`px-3 py-2 text-[11px] ${week === 0 ? "bg-[#eaf1eb] font-semibold text-[#176b5d]" : "text-[#718078]"}`}>Esta semana</button><button onClick={() => setWeek(1)} className={`border-l border-[#d7ded6] px-3 py-2 text-[11px] ${week === 1 ? "bg-[#eaf1eb] font-semibold text-[#176b5d]" : "text-[#718078]"}`}>Siguiente →</button></div></div></div>
        <section className="mt-5 overflow-hidden border border-[#dce2da] bg-[#fbfcf9]">
          <div className="grid grid-cols-5 border-b border-[#dce2da] bg-[#f0f3ee]">{days.map((d, i) => <div key={d.d} className={`border-r border-[#dce2da] px-2 py-3 text-center last:border-r-0 ${d.d === 27 && week === 0 ? "bg-[#e5eee7]" : ""}`}><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#7c8981]">{d.n}</p><p className={`mt-1 text-lg font-semibold ${d.d === 27 && week === 0 ? "text-[#176b5d]" : "text-[#293831]"}`}>{d.d}</p></div>)}</div>
          <div className="grid min-h-[350px] grid-cols-5">{days.map((d, i) => {
            const dayItems = visible.filter(x => x.day === d.d);
            return <div key={d.d} className={`min-w-0 border-r border-[#e5e9e2] p-2 last:border-r-0 md:p-3 ${d.d === 27 && week === 0 ? "bg-[#f7faf6]" : ""}`}>{dayItems.length ? dayItems.map(a => <article key={a.id} className={`mb-2 border-l-[3px] p-2.5 md:p-3 ${a.type === "Evaluación" ? "border-[#a36d3e] bg-[#f5eee5]" : a.type === "Deber" ? "border-[#718ba0] bg-[#edf2f5]" : "border-[#43816d] bg-[#eaf1eb]"}`}><p className="text-[9px] font-semibold text-[#718078] md:text-[10px]">{a.time} – {a.end}</p><p className="mt-1.5 break-words text-[10px] font-semibold leading-[1.4] text-[#293831] md:text-xs">{a.title}</p><p className="mt-1.5 text-[9px] text-[#718078] md:text-[10px]">{a.subject} · {a.course}</p><div className="mt-2 flex flex-wrap items-center gap-1"><span className="text-[8px] font-semibold uppercase tracking-wide text-[#64746b] md:text-[9px]">{a.type}</span>{a.status === "En curso" && <span className="h-1.5 w-1.5 rounded-full bg-[#c18a43]" />}</div></article>) : <button onClick={() => setShowNew(true)} className="flex min-h-[70px] w-full items-center justify-center rounded-sm text-[#c0c9c1] hover:bg-[#f0f4ef] hover:text-[#176b5d]" aria-label={`Añadir actividad el día ${d.d}`}><span className="text-xl">+</span></button>}</div>;
          })}</div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#dce2da] bg-[#f7f8f5] px-4 py-3 text-[10px] text-[#7b8880]"><span className="font-semibold uppercase tracking-wider">Tipo de actividad</span><span className="flex items-center gap-2"><i className="h-2 w-2 bg-[#43816d]" /> Clase</span><span className="flex items-center gap-2"><i className="h-2 w-2 bg-[#718ba0]" /> Deber</span><span className="flex items-center gap-2"><i className="h-2 w-2 bg-[#a36d3e]" /> Evaluación</span></div>
        </section>
        <div className="mt-7 grid gap-7 lg:grid-cols-[1.4fr_.8fr]">
          <section><div className="flex items-end justify-between border-b border-[#dce2da] pb-3"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">Seguimiento</p><h2 className="mt-1 text-base font-semibold">Estado de planificación</h2></div><button onClick={() => setNotice("Mostrando el resumen del parcial actual.")} className="text-[11px] font-semibold text-[#176b5d]">Ver detalle →</button></div><div className="mt-4 flex flex-wrap gap-x-10 gap-y-4"><div><p className="text-[25px] font-semibold tracking-tight">24</p><p className="mt-1 text-[11px] text-[#7e8a82]">Actividades planificadas</p></div><div><p className="text-[25px] font-semibold tracking-tight text-[#39745f]">16</p><p className="mt-1 text-[11px] text-[#7e8a82]">Desarrolladas</p></div><div><p className="text-[25px] font-semibold tracking-tight text-[#a16d37]">6</p><p className="mt-1 text-[11px] text-[#7e8a82]">Pendientes</p></div><div><p className="text-[25px] font-semibold tracking-tight">2</p><p className="mt-1 text-[11px] text-[#7e8a82]">Por registrar</p></div></div><div className="mt-4 h-[5px] w-full bg-[#e3e8e1]"><div className="h-full w-2/3 bg-[#43816d]" /></div><p className="mt-2 text-right text-[10px] text-[#7e8a82]">67% de avance del parcial</p></section>
          <aside className="border-l border-[#dce2da] pl-0 lg:pl-7"><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">Próximo hito</p><div className="mt-3 flex gap-3"><div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center bg-[#f0eee7] text-[#8c6a3c]"><span className="text-[9px] font-semibold">DIC</span><span className="text-lg font-semibold leading-5">02</span></div><div><p className="text-sm font-semibold">Evaluación del parcial</p><p className="mt-1 text-[11px] text-[#7e8a82]">Física · 2.º BGU A</p><p className="mt-1 text-[10px] text-[#a16d37]">Miércoles · 10:00</p></div></div><button onClick={() => setNotice("El asistente de planificación estará disponible próximamente.")} className="mt-5 text-[11px] font-semibold text-[#176b5d]">Ajustar planificación con asistencia IA →</button></aside>
        </div>
        <footer className="mt-10 border-t border-[#dce2da] pt-4 text-[10px] text-[#9aa39c]">PLADIN · Gestión de planificación académica</footer>
      </div>
    </main>
    {showNew && <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#17231e]/35 p-4" role="dialog" aria-modal="true" aria-labelledby="new-title"><div className="w-full max-w-md border border-[#dce2da] bg-[#fbfcf9] p-6 shadow-xl"><div className="flex items-center justify-between border-b border-[#e1e6df] pb-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#829087]">Planificación</p><h2 id="new-title" className="mt-1 text-lg font-semibold">Nueva actividad</h2></div><button onClick={() => setShowNew(false)} aria-label="Cerrar" className="text-[#718078]">✕</button></div><label className="mt-5 block text-xs font-semibold text-[#46564d]">Título<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Nombre de la actividad" className="mt-2 w-full border border-[#d4ddd4] bg-white px-3 py-3 text-sm outline-none focus:border-[#176b5d]" /></label><label className="mt-4 block text-xs font-semibold text-[#46564d]">Tipo<select value={type} onChange={e => setType(e.target.value as Item["type"])} className="mt-2 w-full border border-[#d4ddd4] bg-white px-3 py-3 text-sm outline-none focus:border-[#176b5d]"><option>Clase</option><option>Deber</option><option>Evaluación</option></select></label><div className="mt-6 flex justify-end gap-2"><button onClick={() => setShowNew(false)} className="px-4 py-2 text-xs text-[#718078]">Cancelar</button><button disabled={!title.trim()} onClick={add} className="bg-[#176b5d] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Guardar actividad</button></div></div></div>}
  </div>;
};
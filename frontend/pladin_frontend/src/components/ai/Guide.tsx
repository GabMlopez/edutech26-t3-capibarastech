import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '@/auth/session';
interface Voice {lang:string;processLocally:boolean;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onend:(()=>void)|null;onerror:(()=>void)|null;start:()=>void;abort:()=>void}
interface ChatReply {
 intencion: string;
 respuesta: string;
 sugerencias: string[];
 destino?: {url:string;label:string};
 actividades?: {titulo:string;fecha:string;hora_inicio?:string;estado:string}[];
 pasos?: string[];
 truncado?: boolean;
 resumen_ia?: string;
 modelo_ia?: string;
}
const allowedPaths = new Set(['/profesor/planificaciones','/profesor/actividades','/profesor/evidencias','/profesor/inclusion','/profesor/replanificar','/profesor/notificaciones']);
async function chat(mensaje:string, signal?:AbortSignal):Promise<ChatReply>{
 const res=await fetch('/integraciones/n8n/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mensaje}),signal});
 if(!res.headers.get('content-type')?.includes('application/json')) throw Error('El asistente n8n no está disponible.');
 const data=await res.json();
 if(data.origen!=='n8n'||typeof data.respuesta!=='string'||!Array.isArray(data.sugerencias)) throw Error('No se recibió una respuesta válida del asistente.');
 return data;
}
interface LocalPhoto {id:string;activityId:string;label:string;note:string;image:string}
const photosKey=(id:string)=>`pladin.evidencias.fotos.${id}`;
const readPhotos=(id:string):LocalPhoto[]=>JSON.parse(localStorage.getItem(photosKey(id))??'[]');
function imageData(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('No se pudo leer la imagen.'));reader.readAsDataURL(file);});}
export function Guide({activities}:{activities?:{id:string;title:string}[]}){
 const {user}=useSession();const [message,setMessage]=useState('');const [history,setHistory]=useState<{question:string;reply:ChatReply}[]>([]);const [suggestions,setSuggestions]=useState<string[]>([]);const [chatBusy,setChatBusy]=useState(false);const [chatError,setChatError]=useState('');const [status,setStatus]=useState('');const [listening,setListening]=useState(false);const live=useRef<Voice|null>(null);
 const [photo,setPhoto]=useState<File|null>(null);const [activityId,setActivityId]=useState('');const [saving,setSaving]=useState(false);
 useEffect(()=>()=>live.current?.abort(),[]);
 useEffect(()=>{
  const controller=new AbortController();
  chat('ayuda',controller.signal).then(r=>setSuggestions(r.sugerencias)).catch(()=>{
   if(!controller.signal.aborted)setChatError('No se pudieron cargar las sugerencias de n8n.');
  });
  return ()=>controller.abort();
 },[]);
 async function submit(question:string){
  const q=question.trim(); if(!q||chatBusy)return;
  setChatBusy(true);setChatError('');
  try{const reply=await chat(q);setHistory(h=>[...h.slice(-4),{question:q,reply}]);setSuggestions(reply.sugerencias);setMessage(m=>m.trim()===q?'':m);}
  catch{setChatError('No pude conectar con n8n. Intenta de nuevo.');}
  finally{setChatBusy(false);}
 }
 function voice(){const w=window as unknown as {SpeechRecognition?:new()=>Voice;webkitSpeechRecognition?:new()=>Voice};const R=w.SpeechRecognition??w.webkitSpeechRecognition;
  if(!R){setStatus('Dictado no disponible en este navegador; puedes escribir.');return;}
  if(listening){live.current?.abort();return;}
  const r=new R();if(!('processLocally' in r)){setStatus('Este navegador no ofrece dictado local. Escribe el mensaje.');return;}
  r.lang='es-EC';r.processLocally=true;r.onresult=e=>{const text=Array.from(e.results,x=>x[0].transcript).join(' ');setMessage(m=>`${m} ${text}`.trim());};
  r.onerror=()=>{setStatus('No se pudo dictar. Revisa permisos y el paquete local de español.');setListening(false);};r.onend=()=>setListening(false);
  try{r.start();live.current=r;setListening(true);setStatus('Escuchando en el dispositivo…');}catch{setStatus('No se pudo iniciar el dictado.');}}
 async function evidence(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const activity=activities?.find(a=>a.id===activityId);if(!photo||!user||!activity||saving)return;
 const note=String(new FormData(form).get('note')).trim(); if(!note){setStatus('Describe lo que demuestra la imagen.');return;}
 setSaving(true); try{if(!['image/jpeg','image/png','image/webp'].includes(photo.type)||photo.size>1024*1024)throw Error('Usa una imagen JPEG, PNG o WebP de hasta 1 MB.');
 const image=await imageData(photo);const records=readPhotos(user.id);localStorage.setItem(photosKey(user.id),JSON.stringify([...records,{id:crypto.randomUUID(),activityId,label:activity.title,note,image}]));setPhoto(null);form.reset();setStatus('Foto guardada en Evidencias de este navegador. No ha sido analizada por IA.');}catch(err){setStatus(err instanceof Error?err.message:'No se guardó la foto.');}finally{setSaving(false);}}
 return <section className="my-4 space-y-3 rounded border border-[#dce2da] bg-[#fbfcf9] p-4 text-sm" aria-label="Asistente de Pladin"><h2 className="font-semibold">Asistente de Pladin</h2><p>Consulta la agenda o encuentra funciones de Pladin.</p>
 <div aria-live="polite" className="space-y-2">{history.map(({question,reply},i)=><div className="rounded border border-[#dce2da] bg-white p-2" key={i}>
 <p className="font-medium">{question}</p><p>{reply.respuesta}</p>
 {reply.resumen_ia&&<p className="my-1"><span className="font-medium">Resumen IA:</span> {reply.resumen_ia}</p>}
 {!!reply.pasos?.length&&<ol className="my-1 list-decimal pl-5">{reply.pasos.map(paso=><li key={paso}>{paso}</li>)}</ol>}
 {reply.destino&&allowedPaths.has(reply.destino.url)&&<Link className="text-[#176b5d] underline" to={reply.destino.url}>{reply.destino.label}</Link>}
 {!!reply.actividades?.length&&<ul className="list-disc pl-5">{reply.actividades.map((a,j)=><li key={j}>{a.fecha}{a.hora_inicio?` · ${a.hora_inicio}`:''} — {a.titulo} ({a.estado})</li>)}</ul>}
 {reply.truncado&&<p>Se muestran las primeras 20 actividades.</p>}
 </div>)}</div>
 {!!suggestions.length&&<div className="flex flex-wrap gap-2" aria-label="Preguntas sugeridas">{suggestions.map(q=><button key={q} type="button" disabled={chatBusy} className="rounded-full border border-[#a9c8ba] px-3 py-1 text-[#176b5d] disabled:opacity-60" onClick={()=>void submit(q)}>{q}</button>)}</div>}
 <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void submit(message);}}><input aria-label="Mensaje para el asistente" placeholder="Pregúntame sobre Pladin" value={message} maxLength={200} className="grow rounded border bg-white p-2" onChange={e=>setMessage(e.target.value)}/><button type="button" onClick={voice} className="rounded border px-3">{listening?'Detener micrófono':'Dictar con micrófono'}</button><button disabled={chatBusy||!message.trim()} className="rounded bg-[#176b5d] px-3 py-2 text-white disabled:opacity-60">{chatBusy?'Consultando…':'Enviar'}</button></form>
 {chatError&&<p role="alert">{chatError}</p>}
 {activities&&<form onSubmit={evidence} className="grid gap-2 border-t pt-3"><h3 className="font-semibold">Tomar foto o adjuntar evidencia</h3><label>Actividad <select required value={activityId} className="ml-2 rounded border bg-white p-2" onChange={e=>setActivityId(e.target.value)}><option value="">Selecciona</option>{activities.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>Foto <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" required onChange={e=>setPhoto(e.target.files?.[0]??null)}/></label><label>Descripción <input name="note" required maxLength={300} className="ml-2 rounded border bg-white p-2"/></label><button disabled={saving} className="justify-self-start rounded bg-[#176b5d] px-3 py-2 text-white">Guardar en Evidencias</button></form>}{status&&<p role="status">{status}</p>}</section>;
}
export function LocalEvidence(){const {user}=useSession();const [photos,setPhotos]=useState(()=>user?readPhotos(user.id):[]);return <section className="my-4 rounded border bg-[#fbfcf9] p-4"><h2 className="font-semibold">Fotos guardadas desde Actividades</h2>{!photos.length&&<p className="text-sm">Todavía no hay fotos de evidencia local.</p>}<ul className="grid gap-4 sm:grid-cols-2">{photos.map(p=><li className="space-y-1 border p-3" key={p.id}><img className="max-h-40" src={p.image} alt={p.note}/><p>{p.label}</p><p className="text-sm">{p.note}</p><button className="text-sm underline" onClick={()=>{if(!user||!window.confirm('¿Eliminar la foto de este navegador?'))return;const next=photos.filter(x=>x.id!==p.id);localStorage.setItem(photosKey(user.id),JSON.stringify(next));setPhotos(next);}}>Eliminar foto</button></li>)}</ul></section>;}

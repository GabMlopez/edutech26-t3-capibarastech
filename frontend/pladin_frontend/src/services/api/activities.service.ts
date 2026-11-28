import type { Activity, ActivityFilterOptions, ActivityStatus, ActivityType } from '@/types/activity';
import { api } from './client';
import { planningService, localDate, type ApiWeek } from './planning.service';
const labels = {clase:'Clase',tarea:'Deber',leccion:'Lección',prueba:'Prueba',examen:'Examen',tutoria:'Tutoría'} as const;
const types: Record<ActivityType,keyof typeof labels> = {Clase:'clase',Deber:'tarea','Lección':'leccion',Prueba:'prueba',Examen:'examen','Evaluación':'prueba','Tutoría':'tutoria'};
const states = {planificada:'Programada',dictada:'Completada',reprogramada:'Reprogramada',cancelada:'Cancelada'} as const;
const codes: Partial<Record<ActivityStatus,keyof typeof states>> = {Programada:'planificada',Completada:'dictada',Reprogramada:'reprogramada',Cancelada:'cancelada'};
interface Row {id:number;semana_id:number;titulo:string;descripcion:string;tipo:keyof typeof labels;fecha:string;hora_inicio:string|null;hora_fin:string|null;aula:string;estado:keyof typeof states}
interface Page {items:Row[];total:number}
async function weeks() {return (await Promise.all((await planningService.getPartials()).map(p=>planningService.getWeeks(p.id)))).flat();}
function model(r:Row,w?:ApiWeek): Activity {
  return {id:String(r.id),title:r.titulo,description:r.descripcion,type:labels[r.tipo],date:r.fecha,startTime:r.hora_inicio?.slice(0,5)??'',endTime:r.hora_fin?.slice(0,5)??'',classroom:r.aula,status:r.estado==='planificada'&&r.fecha<localDate()?'Atrasada':states[r.estado],subjectId:'',subjectName:'Sin asignatura',courseId:'',courseName:'Sin curso',parallel:'',partialId:w?String(w.parcial_id):'',weekNumber:w?.numero??0};
}
const path=(id:string)=>`/api/v1/actividades/${encodeURIComponent(id)}`;
async function save(d:Partial<Activity>,id?:string) {
  const list=await weeks(); const date=d.date;
  const w=date?list.find(x=>String(x.parcial_id)===d.partialId&&x.fecha_inicio<=date&&date<=x.fecha_fin):undefined;
  if(date&&!w) throw new Error('Selecciona un parcial que incluya la fecha de la actividad.');
  const estado=d.status?codes[d.status]:undefined;
  if(d.status&&!estado&&d.status!=='Atrasada') throw new Error('Estado no disponible en la API.');
  const body={semana_id:w?.id,titulo:d.title,descripcion:d.description,tipo:d.type?types[d.type]:undefined,fecha:date,hora_inicio:d.startTime===undefined?undefined:d.startTime||null,hora_fin:d.endTime===undefined?undefined:d.endTime||null,aula:d.classroom,estado};
  const r=await api<Row>(id?path(id):'/api/v1/actividades',{method:id?'PUT':'POST',body:JSON.stringify(body)});
  return model(r,list.find(x=>x.id===r.semana_id));
}
export const activitiesService={
  async getAll(filters?:ActivityFilterOptions) {
    const [ws,first]=await Promise.all([weeks(),api<Page>('/api/v1/actividades?limit=500')]);
    const rows=[...first.items];
    while(rows.length<first.total){const page=await api<Page>(`/api/v1/actividades?limit=500&offset=${rows.length}`);if(!page.items.length)break;rows.push(...page.items);}
    const map=new Map(ws.map(w=>[w.id,w]));
    return rows.map(r=>model(r,map.get(r.semana_id))).filter(a=>(!filters?.type||filters.type==='Todas'||filters.type===a.type)&&(!filters?.status||filters.status==='Todas'||filters.status===a.status));
  },
  async getById(id:string){const [r,ws]=await Promise.all([api<Row>(path(id)),weeks()]);return model(r,ws.find(w=>w.id===r.semana_id));},
  create(d:Omit<Activity,'id'>){return save(d);},
  update(id:string,d:Partial<Activity>){if(d.hasEvidence!==undefined)return Promise.reject(new Error('La API no almacena evidencias.'));return save(d,id);},
  async delete(id:string){await api<void>(path(id),{method:'DELETE'});return true;},
  updateStatus(id:string,status:ActivityStatus){if(!codes[status])return Promise.reject(new Error('Ese estado no se puede asignar.'));return save({status},id);},
  async justifyDelay(_id:string,_reason:string,_justification:string):Promise<Activity>{throw new Error('La API no guarda justificaciones. Usa Replanificar para consultar una propuesta.');},
};

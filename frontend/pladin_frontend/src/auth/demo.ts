import type { UserRole } from '@/types/user';

export interface Account { id: string; name: string; email: string; role: UserRole; subjectId: string; active: boolean; provisional: boolean; version: string; phone?: string; whatsapp?: boolean }
interface StoredAccount extends Account { digest: string; salt: string }
export interface SubjectOption { id: string; name: string }
export interface ClassOption { id: string; name: string }
export interface Assignment { id: string; professorId: string; subjectId: string; classId: string }
export interface Institution { accounts: StoredAccount[]; subjects: SubjectOption[]; classes: ClassOption[]; assignments: Assignment[]; template?: string }
export const DB = 'pladin.institution.preview.v1';
export const SESSION = 'pladin.session.preview.v1';
export const demoPassword = 'PladinDemo#2026';
export const demoEmails = {administrador:'admin@pladin.test',supervisor:'supervisor@pladin.test',profesor:'profesor@pladin.test'};
export const roleLabels: Record<UserRole,string> = {administrador:'Administrador general',supervisor:'Supervisor de área',profesor:'Profesor'};
export const dashboards: Record<UserRole,string> = {administrador:'/admin/dashboard',supervisor:'/supervisor/dashboard',profesor:'/profesor/planificaciones/agenda'};
const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalize = (email:string)=>email.trim().toLowerCase();
const hex=(buf:ArrayBuffer)=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
async function digest(password:string,salt:string){
  const encoder=new TextEncoder();
  const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:120000},material,256));
}
const initial = ():Institution=>({accounts:[],subjects:[{id:'fis',name:'Física'},{id:'mat',name:'Matemáticas'}],classes:[{id:'8a',name:'8.º EGB · A'},{id:'2a',name:'2.º BGU · A'}],assignments:[{id:'base',professorId:'profesor',subjectId:'fis',classId:'2a'}]});
export function institution(): Institution { const raw=localStorage.getItem(DB); return raw?JSON.parse(raw):initial(); }
const save=(db:Institution)=>localStorage.setItem(DB,JSON.stringify(db));
function publicUser(a:StoredAccount):Account { const {digest: _digest,salt: _salt,...user}=a; void _digest;void _salt;return user; }
async function seeded(){
  const db=institution(); if(db.accounts.some(a=>a.id==='administrador'))return db;
  const seeds=await Promise.all((Object.keys(demoEmails) as UserRole[]).map(async role=>{
    const salt=crypto.randomUUID();
    return {id:role,name:{administrador:'Administración Pladin',supervisor:'María López',profesor:'Jorge López'}[role],email:demoEmails[role],role,subjectId:role==='supervisor'?'fis':'',active:true,provisional:role==='administrador',version:crypto.randomUUID(),salt,digest:await digest(demoPassword,salt)};
  }));
  const latest=institution(); if(latest.accounts.some(a=>a.id==='administrador')) return latest;
  latest.accounts=seeds;save(latest);return latest;
}
export function current():Account|null {
  const raw=sessionStorage.getItem(SESSION); if(!raw)return null;
  const token: {id:string;version:string}=JSON.parse(raw);
  const a=institution().accounts.find(u=>u.id===token.id&&u.version===token.version&&u.active);
  return a?publicUser(a):null;
}
const setSession=(a:StoredAccount)=>sessionStorage.setItem(SESSION,JSON.stringify({id:a.id,version:a.version}));
function actor(...roles:UserRole[]){const a=current();if(!a||a.provisional||!roles.includes(a.role))throw Error('Acceso no autorizado.');return a;}
export const authService = {
 async login(email:string,password:string){
   const db=await seeded();const a=db.accounts.find(u=>u.email===normalize(email));
   if(!a || a.digest!==await digest(password,a.salt))throw Error('Correo o contraseña incorrectos.');
   if(!a.active)throw Error('La cuenta está desactivada.');
   setSession(a);return publicUser(a);
 },
 logout(){sessionStorage.removeItem(SESSION);},
 async changePassword(password:string){
   const user=current();if(!user)throw Error('La sesión no está disponible.');
   if(password.length<10||password.length>128||password===demoPassword)throw Error('Usa entre 10 y 128 caracteres y no reutilices la clave de demostración.');
   const db=institution();const a=db.accounts.find(x=>x.id===user.id)!;
   if(a.digest===await digest(password,a.salt))throw Error('Elige una contraseña distinta de la anterior.');
   a.salt=crypto.randomUUID(); a.digest=await digest(password,a.salt); a.provisional=false; a.version=crypto.randomUUID();save(db);setSession(a);return publicUser(a);
 },
 async recover(email:string){if(!emailValid.test(normalize(email)))throw Error('Ingresa un correo válido.');},
};
export function scopedData(){
 const a=actor('administrador','supervisor','profesor'); const db=institution();
 if(a.role==='administrador')return {...db,accounts:db.accounts.map(publicUser)};
 const assignments=db.assignments.filter(x=>a.role==='supervisor'?x.subjectId===a.subjectId:x.professorId===a.id);
 const subjects=db.subjects.filter(x=>a.role==='supervisor'?x.id===a.subjectId:assignments.some(t=>t.subjectId===x.id));
 const classes=a.role==='supervisor'?db.classes:db.classes.filter(x=>assignments.some(t=>t.classId===x.id));
 return {accounts: a.role==='supervisor'?db.accounts.filter(x=>x.active&&x.role==='profesor').map(x=>({...publicUser(x),phone:undefined,whatsapp:undefined})):[],subjects,classes,assignments,template:undefined};
}
export async function saveAccount(input: {id?:string;name:string;email:string;role:'profesor'|'supervisor';subjectId:string;active:boolean;password:string;phone:string;whatsapp:boolean}){
 actor('administrador'); const db=institution();const a=db.accounts.find(a=>a.id===input.id);
 const email=normalize(input.email),name=input.name.trim();
 if(!name||!emailValid.test(email)||db.accounts.some(u=>u.email===email&&u.id!==input.id))throw Error('Nombre o correo inválido o ya registrado.');
 if(a?.role==='administrador'||(input.id&&!a))throw Error('Cuenta no editable.');
 if(input.role==='supervisor'&&!db.subjects.some(s=>s.id===input.subjectId))throw Error('Asigna exactamente una asignatura del catálogo.');
 if((!a||input.password)&&(input.password.length<10||input.password.length>128))throw Error('La contraseña provisional debe tener entre 10 y 128 caracteres.');
 if(a&&a.role!==input.role)throw Error('El rol de una cuenta existente no se cambia.');
 const phone=input.phone.trim();
 if((phone&&!/^\+[1-9][0-9]{7,14}$/.test(phone))||(input.whatsapp&&!phone))throw Error('Ingresa un teléfono internacional válido, por ejemplo +593 seguido del número.');
 const salt=input.password?crypto.randomUUID():(a?.salt??'');
 const user:StoredAccount={id:a?.id??crypto.randomUUID(),name,email,role:input.role,subjectId:input.role==='supervisor'?input.subjectId:'',active:input.active,phone,whatsapp:input.whatsapp,
   provisional:input.password?true:!!a?.provisional,version:crypto.randomUUID(),salt,digest:input.password?await digest(input.password,salt):(a?.digest??'')};
 actor('administrador');const latest=institution();
 if(latest.accounts.some(u=>u.email===email&&u.id!==input.id))throw Error('Correo ya registrado.');
 if(a&&!latest.accounts.some(u=>u.id===a.id&&u.version===a.version))throw Error('La cuenta cambió. Actualiza la lista.');
 latest.accounts=[...latest.accounts.filter(u=>u.id!==user.id),user];save(latest);
}
export function deleteAccount(id:string){actor('administrador');const db=institution();if(db.accounts.find(a=>a.id===id)?.role==='administrador')throw Error('No se puede eliminar al administrador inicial.');db.accounts=db.accounts.filter(a=>a.id!==id);db.assignments=db.assignments.filter(a=>a.professorId!==id);save(db);}
export function addCatalog(kind:'subjects'|'classes',name:string){actor('administrador');const db=institution();name=name.trim();if(!name||db[kind].some(a=>a.name.toLowerCase()===name.toLowerCase()))throw Error('Nombre vacío o duplicado.');db[kind].push({id:crypto.randomUUID(),name});save(db);}
export function importCatalog(subjects:string[], classes:string[]){
 actor('administrador');const db=institution();
 for(const [kind,values] of [['subjects',subjects],['classes',classes]] as const){
  for(const raw of values){const name=raw.trim();if(!name||name.length>120)throw Error('Los nombres deben tener de 1 a 120 caracteres.');if(!db[kind].some(x=>x.name.toLowerCase()===name.toLowerCase()))db[kind].push({id:crypto.randomUUID(),name});}
 }
 save(db);
}
export function saveTemplate(filename:string){actor('administrador');const db=institution();db.template=filename;save(db);}
export function assign(professorId:string,subjectId:string,classId:string){const a=actor('administrador','supervisor');const db=institution();
 if(a.role==='supervisor'&&a.subjectId!==subjectId)throw Error('No puedes asignar docentes fuera de tu asignatura.');
 if(!db.accounts.some(p=>p.id===professorId&&p.role==='profesor'&&p.active)||!db.subjects.some(s=>s.id===subjectId)||!db.classes.some(c=>c.id===classId))throw Error('Selecciona un docente activo, una asignatura y una clase válidos.');
 if(db.assignments.some(x=>x.professorId===professorId&&x.subjectId===subjectId&&x.classId===classId))throw Error('La asignación ya existe.');
 db.assignments.push({id:crypto.randomUUID(),professorId,subjectId,classId});save(db);
}
export function unassign(id:string){const a=actor('administrador','supervisor');const db=institution();const target=db.assignments.find(t=>t.id===id);
 if(!target||(a.role==='supervisor'&&a.subjectId!==target.subjectId))throw Error('Asignación no disponible.');
 db.assignments=db.assignments.filter(t=>t.id!==id);save(db);
}

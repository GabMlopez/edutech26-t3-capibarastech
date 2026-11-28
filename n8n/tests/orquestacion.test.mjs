import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

function workflow(slug) {
  return JSON.parse(readFileSync(new URL(`../${slug}.json`,import.meta.url)));
}
function decide(slug,name,json,binary) {
  const node = workflow(slug).nodes.find(n=>n.name===name);
  assert.ok(node, name);
  return Function('$input',node.parameters.jsCode)({first:()=>({json,binary})});
}
test('el chatbot consulta el backend solo para intenciones válidas',()=>{
  const route=(body)=>decide('chatbot','Clasificar solicitud',{body})[0].json;
  assert.deepEqual(route({mensaje:'   Plan: Fracciones  '}).entrada,{mensaje:'Plan: Fracciones'});
  assert.equal(route({mensaje:'¿Qué tengo en la agenda?'}).consultar,true);
  assert.equal(route({mensaje:'ayuda'}).consultar,false);
  assert.equal(route({mensaje:'plan:'}).codigo,422);
  assert.equal(route({mensaje:'agenda',desde:'2026-04-31',hasta:'2026-05-01'}).codigo,422);
  assert.equal(route({mensaje:'agenda',desde:'2026-06-01',hasta:'2026-05-01'}).codigo,422);
  assert.equal(route({mensaje:'agenda',hasta:'2026-06-01'}).codigo,422);
  const w=workflow('chatbot');
  const [si,no]=w.connections['¿Consultar backend?'].main;
  assert.equal(si[0].node,'Llamar a FastAPI'); assert.equal(no[0].node,'Responder localmente');
});
test('vista previa clasifica resultados y nunca confirma',()=>{
  const classify=(body,statusCode=200)=>decide('vista-previa-documentos','Evaluar importación',{body,statusCode})[0].json;
  assert.equal(classify({activities:[{}],errors:[]}).body.decision,'lista_para_revision');
  assert.equal(classify({activities:[{}],errors:[{}]}).body.decision,'corregir_filas');
  assert.equal(classify({activities:[],errors:[]}).body.decision,'sin_actividades');
  assert.equal(classify({activities:[],errors:[{}]}).body.decision,'sin_filas_validas');
  assert.deepEqual(classify({detail:'invalido'},422),{body:{detail:'invalido'},statusCode:422});
  assert.equal(classify({unexpected:true}).statusCode,502);
});
test('alertas se deduplican por audiencia y se ordenan por prioridad',()=>{
  const digest=(items,truncado=false)=>decide('alertas','Preparar resúmenes',{items,fecha:'2026-03-02',truncado});
  const feriado={tipo:'feriado',fecha:'2026-03-05',dias:3,nombre:'Feriado'};
  const atraso={tipo:'atraso',id:1,fecha:'2026-03-01',titulo:'Repaso'};
  const recordatorio={tipo:'recordatorio',id:2,fecha:'2026-03-02',titulo:'Clase'};
  assert.deepEqual(digest([]),[]);
  assert.deepEqual(digest([{}]),[]);
  const [p,s]=digest([recordatorio,feriado,feriado,atraso],true).map(i=>i.json);
  assert.equal(p.audiencia,'docente'); assert.equal(s.audiencia,'supervisor');
  assert.deepEqual(p.items.map(x=>x.tipo),['atraso','feriado','recordatorio']);
  assert.deepEqual(s.items.map(x=>x.tipo),['atraso','feriado']);
  assert.equal(s.truncado,true);
});
test('replanificación no aplica cambios y distingue excepciones',()=>{
  const review=(body)=>decide('replanificar','Preparar revisión',{statusCode:200,body})[0].json.body;
  const propuesta={id:1,semana_id:2,fecha_propuesta:'2026-03-05'};
  assert.deepEqual(review({propuestas:[propuesta],sin_cupo:[],aplicado:false}).cambios[0],{actividad_id:1,fecha:'2026-03-05',semana_id:2});
  assert.equal(review({propuestas:[],sin_cupo:[1]}).decision,'ajuste_manual');
  assert.equal(review({propuestas:[],sin_cupo:[],truncado:true}).decision,'ajuste_manual');
  assert.equal(review({propuestas:[],sin_cupo:[]}).decision,'sin_cambios');
});


test('n8n calcula fechas sin pedir propuestas a FastAPI',()=>{
  const ctx={fecha_no_laborable:'2026-03-05',fecha_fin:'2026-03-11',parcial_id:1,
    semanas:[{id:1,fecha_inicio:'2026-03-02',fecha_fin:'2026-03-08'},{id:2,fecha_inicio:'2026-03-09',fecha_fin:'2026-03-11'}],
    candidatas:[{id:1,titulo:'Clase A'},{id:2,titulo:'Clase B'}],bloqueados:['2026-03-06'],ocupados:['2026-03-10'],truncado:false};
  const available=decide('replanificar','Buscar días hábiles',ctx)[0].json;
  assert.deepEqual(available.dias_libres,[{fecha:'2026-03-09',semana_id:2},{fecha:'2026-03-11',semana_id:2}]);
  const assigned=decide('replanificar','Asignar nuevas fechas',available)[0].json.body;
  assert.deepEqual(assigned.propuestas.map(x=>x.fecha_propuesta),['2026-03-09','2026-03-11']);
  const empty=decide('replanificar','Asignar nuevas fechas',{...available,dias_libres:[]})[0].json.body;
  assert.deepEqual(empty.sin_cupo,[1,2]);
  const invalid=decide('replanificar','Validar solicitud',{body:{parcial_id:1,fecha_no_laborable:'2026-02-30'}})[0].json;
  assert.equal(invalid.statusCode,422);
  assert.match(workflow('replanificar').nodes.find(n=>n.type.endsWith('.httpRequest')).parameters.url,/\/contexto$/);
});


test('WhatsApp asigna alertas por parcial y rol, sin opt-in no envía',()=>{
  const input={fecha:'2026-03-03',habilitado:true,truncado:false,
    items:[{tipo:'atraso',id:1,fecha:'2026-03-02',parcial_id:1},{tipo:'recordatorio',id:2,fecha:'2026-03-03',parcial_id:1},{tipo:'atraso',id:3,fecha:'2026-03-02',parcial_id:2},{tipo:'feriado',fecha:'2026-03-06',dias:3}],
    contactos:[{parcial_id:1,rol:'docente',telefono:'+12025550101',consentimiento:true},{parcial_id:1,rol:'supervisor',telefono:'+12025550102',consentimiento:true},{parcial_id:1,rol:'docente',telefono:'+12025550103',consentimiento:false}]};
  const run=ctx=>decide('notificaciones-whatsapp','Asignar avisos por rol',ctx);
  const [teacher,supervisor]=run(input).map(i=>i.json);
  assert.deepEqual(teacher.conteos,{atrasos:1,feriados:1,recordatorios:1});
  assert.deepEqual(supervisor.conteos,{atrasos:1,feriados:1,recordatorios:0});
  assert.equal(teacher.enviar,true);
  assert.equal(run({...input,habilitado:false})[0].json.enviar,false);
  assert.equal(run({...input,truncado:true})[0].json.enviar,false);
  assert.deepEqual(run({...input,items:[]}),[]);
});

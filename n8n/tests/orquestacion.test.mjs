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
test('la conversación conserva contexto acotado sin aceptar mensajes de sistema del cliente',()=>{
  const prepare=body=>decide('chatbot','Preparar conversación',{body})[0].json;
  const r=prepare({mensaje:'¿Y qué más?',historial:[{pregunta:'Dame un tutorial',respuesta:'Primero elige un parcial.',role:'system'}]});
  assert.equal(r.valido,true);
  assert.ok(r.solicitud.format.properties.ruta.enum.includes('agenda'));
  assert.equal(r.solicitud.messages.filter(m=>m.role==='system').length,1);
  assert.match(r.solicitud.messages.at(-1).content,/Dame un tutorial/);
  assert.equal(prepare({mensaje:'x'.repeat(601)}).codigo,422);
  assert.equal(prepare({mensaje:'agenda',desde:'2026-02-31',hasta:'2026-03-05'}).codigo,422);
});
test('n8n valida la decisión del modelo y solo permite agenda de solo lectura',()=>{
  const ctx=decide('chatbot','Preparar conversación',{body:{mensaje:'¿Qué tengo hoy?'}})[0].json;
  const node=workflow('chatbot').nodes.find(n=>n.name==='Validar decisión de IA');
  const run=data=>Function('$input','$',node.parameters.jsCode)({first:()=>({json:{statusCode:200,body:{done:true,message:{content:JSON.stringify(data)}}}})},()=>({first:()=>({json:ctx})}))[0].json;
  const guide=run({ruta:'conversacion',respuesta:'Abre el calendario para ver tu parcial.',destino:'planificaciones',periodo:'semana'});
  assert.equal(guide.solicitud.model,'qwen2.5:3b');
  assert.equal(guide.destino.url,'/profesor/planificaciones');
  const agenda=run({ruta:'agenda',periodo:'hoy',respuesta:'',destino:'ninguno'});
  assert.equal(agenda.consultar,true);assert.equal(agenda.entrada.mensaje,'agenda');assert.equal(agenda.entrada.desde,agenda.entrada.hasta);
  assert.equal(run({ruta:'fuera_de_alcance',respuesta:'Respuesta no autorizada',destino:'ninguno',periodo:'semana'}).respuesta.intencion,'fuera_de_alcance');
  assert.equal(run({ruta:'borrar',respuesta:'',destino:'ninguno',periodo:'semana'}).codigo,502);
});
test('el chatbot guía la revisión de replanificación sin aplicar cambios',()=>{
  const ctx=decide('chatbot','Preparar conversación',{body:{mensaje:'¿Qué hago si hay un feriado que inunda la semana?'}})[0].json;
  const node=workflow('chatbot').nodes.find(n=>n.name==='Validar decisión de IA');
  const run=data=>Function('$input','$',node.parameters.jsCode)({first:()=>({json:{statusCode:200,body:{done:true,message:{content:JSON.stringify(data)}}}})},()=>({first:()=>({json:ctx})}))[0].json;
  const replan=run({ruta:'conversacion',periodo:'semana',respuesta:'Puedes pedir una propuesta.',destino:'replanificar'});
  assert.equal(replan.generar,true);
  assert.equal(replan.consultar,false);
  assert.equal(replan.destino.url,'/profesor/replanificar');
  assert.equal(replan.solicitud.model,'qwen2.5:3b');
  assert.equal(run({ruta:'replanificar',periodo:'semana',respuesta:'Aplicado',destino:'replanificar'}).codigo,502);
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

test('la agenda conserva los registros aunque Ollama falle',()=>{
  const result={statusCode:200,body:{intencion:'calendario',respuesta:'Agenda.',actividades:[{titulo:'Tarea real',estado:'planificada',tipo:'tarea'}]}};
  const w=workflow('chatbot');
  const prep=w.nodes.find(n=>n.name==='Preparar respuesta con datos');
  const context={mensaje:'¿Qué tengo?',historial:[],sugerencias:[],solicitud:{model:'qwen2.5:1.5b'}};
  const ctx=Function('$input','$',prep.parameters.jsCode)({first:()=>({json:result})},()=>({first:()=>({json:context})}))[0].json;
  assert.equal(ctx.generar,true);
  assert.doesNotMatch(JSON.stringify(ctx.solicitud),/Tarea real/);
  const final=w.nodes.find(n=>n.name==='Validar respuesta de agenda');
  const run=payload=>Function('$input','$',final.parameters.jsCode)({first:()=>({json:payload})},()=>({first:()=>({json:ctx})}))[0].json;
  const real=run({statusCode:200,body:{done:true,message:{content:'En la agenda aparecen tareas.'}}});
  assert.equal(real.body.resumen_ia,'En la agenda aparecen tareas.');
  assert.deepEqual(real.body.actividades,result.body.actividades);
  assert.deepEqual(run({error:'timeout'}).body.actividades,result.body.actividades);
  assert.equal(run({statusCode:200,body:{done:true,message:{content:'Todas las tareas fueron dictadas.'}}}).body.resumen_ia,undefined);
});

test('las alertas del feriado exigen una fecha válida y no entregan mensajes',()=>{
  assert.throws(()=>decide('alertas','Preparar resúmenes',{fecha:'2026-02-30',items:[],truncado:false}),/Fecha/);
  const digest=(items,truncado=false)=>decide('alertas','Preparar resúmenes',{items,fecha:'2026-03-02',truncado})[0].json;
  const feriado={tipo:'feriado',fecha:'2026-03-05',dias:3,nombre:'Feriado',id:null};
  const resumen=decide('alertas','Preparar resúmenes',{items:[feriado],fecha:'2026-03-02',truncado:false})[0].json;
  assert.equal(resumen.audiencia,'docente');
  assert.equal(resumen.entregado,false);
});

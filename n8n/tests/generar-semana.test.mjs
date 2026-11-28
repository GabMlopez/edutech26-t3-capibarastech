import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

function workflow(slug) {
  return JSON.parse(readFileSync(new URL(`../${slug}.json`,import.meta.url)));
}
function decide(slug,name,json,binary) {
  const node = workflow(slug).nodes.find(n=>n.name===name);
  assert.ok(node, name);
  return Function('$input','$',node.parameters.jsCode)({first:()=>({json,binary})});
}
function decideConContexto(slug,name,json,context,source='Preparar generación') {
  const node = workflow(slug).nodes.find(n=>n.name===name);
  assert.ok(node, name);
  const $ = (nodeName) => {
    assert.equal(nodeName,source,'El contexto debe venir del nodo original, no de HTTP');
    return {first:()=>({json:context})};
  };
  return Function('$input','$',node.parameters.jsCode)({first:()=>({json})},$)[0].json;
}

const contextoGeneracion = {
  continuar: true,
  statusCode: 200,
  semanas: [{id:1,parcial_id:1,numero:1,fecha_inicio:'2026-03-02',fecha_fin:'2026-03-08'}],
  entrada: {parcial_id:1, tema:'Fuerza', desde:'2026-03-02', hasta:'2026-03-08', hora_inicio:'08:00', hora_fin:'09:30', feriados: []},
  solicitud: {model:'qwen2.5:3b',stream:false,keep_alive:'3m',options:{temperature:0,num_ctx:4096,num_predict:200},format:{type:'object',properties:{actividades:{type:'array',minItems:1,maxItems:20}}},required:['actividades'],additionalProperties:false},
};

test('generar semana rechaza solicitudes con parcial, tema, rango o hora invalidos',()=>{
  const base={parcial_id:1, tema:'Fuerza', desde:'2026-03-02', hasta:'2026-03-08', hora_inicio:'08:00', hora_fin:'09:30'};
  const validar=body=>decide('generar-semana','Validar solicitud',{body})[0].json;
  assert.equal(validar(base).valida,true);
  assert.equal(validar({...base,parcial_id:0}).valida,false);
  assert.equal(validar({...base,parcial_id:'1'}).valida,false);
  assert.equal(validar({...base,tema:''}).valida,false);
  assert.equal(validar({...base,desde:'2026-03-09',hasta:'2026-03-08'}).valida,false);
  assert.equal(validar({...base,hasta:'2026-03-09'}).valida,false);
  assert.equal(validar({...base,hasta:'2026-03-10'}).valida,false);
  assert.equal(validar({...base,desde:'2026-02-30',hasta:'2026-03-08'}).valida,false);
  assert.equal(validar({...base,hora_fin:'08:00'}).valida,false);
  assert.equal(validar({...base,hora_fin:'07:30'}).valida,false);
  assert.equal(validar({...base,hora_inicio:'24:00'}).valida,false);
  assert.equal(validar({...base,feriados:'2026-03-05'}).valida,false);
  assert.equal(validar({...base,feriados:Array(101).fill('2026-03-05')}).valida,false);
});

test('la respuesta HTTP de FastAPI no contiene la entrada y se recupera del nodo de validación',()=>{
  const entrada=contextoGeneracion.entrada;
  const response={statusCode:200,body:contextoGeneracion.semanas};
  const out=decideConContexto('generar-semana','Verificar semanas',response,{entrada},'Validar solicitud');
  assert.equal(out.continuar,true);
  assert.deepEqual(out.entrada,entrada);
  assert.equal(decide('generar-semana','Preparar generación',out)[0].json.entrada.tema,'Fuerza');
  assert.equal(decideConContexto('generar-semana','Verificar semanas',{statusCode:404,body:{detail:'No encontrado'}},{entrada},'Validar solicitud').statusCode,404);
  assert.equal(decideConContexto('generar-semana','Verificar semanas',{error:'ECONNREFUSED'},{entrada},'Validar solicitud').statusCode,502);
  assert.equal(decideConContexto('generar-semana','Verificar semanas',{statusCode:200,body:[{...contextoGeneracion.semanas[0],parcial_id:2}]},{entrada},'Validar solicitud').statusCode,502);
});

test('generar semana arma la solicitud de Ollama con tema, rango y semanas reales',()=>{
  const out=decide('generar-semana','Preparar generación',contextoGeneracion)[0].json;
  assert.equal(out.solicitud.model,'qwen2.5:3b');
  assert.equal(typeof out.solicitud.format,'object');
  assert.deepEqual(out.solicitud.format.properties.actividades.items.required,['titulo','tipo']);
  assert.equal(out.solicitud.format.properties.actividades.minItems,5);
  assert.equal(out.solicitud.format.properties.actividades.maxItems,5);
  assert.deepEqual(out.dias.map(x=>x.fecha),['2026-03-02','2026-03-03','2026-03-04','2026-03-05','2026-03-06']);
  const user=JSON.parse(out.solicitud.messages[1].content);
  assert.equal(user.tema,'Fuerza');
  assert.equal(user.desde,'2026-03-02');
  assert.deepEqual(user.semanas,[{id:1,numero:1,fecha_inicio:'2026-03-02',fecha_fin:'2026-03-08'}]);
});

const respuestaModelo=actividades=>({statusCode:200,body:{done:true,done_reason:'stop',message:{content:JSON.stringify({actividades})}}});
const contextoDia={...contextoGeneracion,entrada:{...contextoGeneracion.entrada,desde:'2026-03-04',hasta:'2026-03-04'}};
const preparar=ctx=>decide('generar-semana','Preparar generación',ctx)[0].json;
const validarModelo=(actividades,ctx)=>decideConContexto('generar-semana','Validar salida del modelo',respuestaModelo(actividades),preparar(ctx));

test('generar semana asigna fechas y horas verificadas sin confiar en las fechas del modelo',()=>{
  const ctx={...contextoGeneracion,semanas:[
    {id:11,parcial_id:1,numero:1,fecha_inicio:'2026-03-02',fecha_fin:'2026-03-04'},
    {id:12,parcial_id:1,numero:2,fecha_inicio:'2026-03-05',fecha_fin:'2026-03-08'},
  ],entrada:{...contextoGeneracion.entrada,feriados:['2026-03-05']}};
  const items=[
    {titulo:'Introducción',tipo:'clase',fecha:'2026-03-20',hora_inicio:'00:00',descripcion:'Conceptos'},
    {titulo:'Práctica',tipo:'tarea',fecha:'2026-03-20'},
    {titulo:'Evaluación',tipo:'prueba',fecha:'2026-03-05'},
    {titulo:'Cierre',tipo:'leccion',fecha:'malformada'},
  ];
  const out=validarModelo(items,ctx);
  assert.equal(out.statusCode,200);
  assert.equal(out.body.aplicado,false);
  assert.equal(out.body.decision,'propuesta');
  assert.deepEqual(out.body.actividades.map(a=>[a.fecha,a.semana_id,a.hora_inicio,a.hora_fin]),[
    ['2026-03-02',11,'08:00','09:30'],['2026-03-03',11,'08:00','09:30'],
    ['2026-03-04',11,'08:00','09:30'],['2026-03-06',12,'08:00','09:30'],
  ]);
  assert.deepEqual(out.body.actividades.map(a=>[a.titulo,a.tipo]),items.map(a=>[a.titulo,a.tipo]));
  assert.equal(out.body.actividades[0].descripcion,'Conceptos');
  assert.ok(out.body.actividades.every(a=>a.estado==='planificada'&&a.tema==='Fuerza'));
});

test('generar semana valida la salida del modelo y devuelve una propuesta de solo lectura',()=>{
  const out=validarModelo([{titulo:'Fuerza inicial',tipo:'clase'}],contextoDia);
  assert.equal(out.statusCode,200);
  assert.equal(out.body.aplicado,false);
  assert.equal(out.body.decision,'propuesta');
  assert.equal(out.body.actividades.length,1);
  assert.equal(out.body.actividades[0].semana_id,1);
  assert.equal(out.body.actividades[0].fecha,'2026-03-04');
  assert.equal(out.body.actividades[0].estado,'planificada');
  assert.equal(out.body.actividades[0].tema,'Fuerza');
});

test('generar semana rechaza contenido incompleto o inválido sin inventar actividades',()=>{
  const ctx=preparar(contextoDia);
  const validar=payload=>decideConContexto('generar-semana','Validar salida del modelo',payload,ctx);
  assert.equal(validarModelo([{titulo:'X',tipo:'pintura'}],contextoDia).statusCode,502);
  assert.equal(validarModelo([{titulo:42,tipo:'clase'}],contextoDia).statusCode,502);
  assert.equal(validarModelo([],contextoDia).statusCode,502);
  assert.equal(validarModelo([{titulo:'X',tipo:'clase'},{titulo:'Y',tipo:'tarea'}],contextoDia).statusCode,502);
  assert.equal(validar({statusCode:503}).statusCode,502);
  assert.equal(validar({statusCode:200,body:{done:true,done_reason:'length',message:{content:'{}'}}}).statusCode,502);
  assert.equal(validar({statusCode:200,body:{done:true,done_reason:'stop',message:{content:'no-json'}}}).statusCode,502);
});

test('feriados oficiales se consultan con el rango validado y se combinan con los del cliente',()=>{
  const flow=workflow('generar-semana');
  const consulta=flow.nodes.find(n=>n.name==='Consultar feriados oficiales');
  assert.equal(consulta.parameters.method,'GET');
  assert.equal(consulta.parameters.authentication,'genericCredentialType');
  assert.equal(consulta.parameters.genericAuthType,'httpHeaderAuth');
  assert.match(consulta.parameters.url,/^=\{\{/);
  assert.match(consulta.parameters.url,/\/api\/v1\/automatizacion\/feriados\?desde=/);
  assert.match(consulta.parameters.url,/hasta=/);
  assert.match(consulta.parameters.url,/\$json\.entrada\.desde/);
  assert.match(consulta.parameters.url,/\$json\.entrada\.hasta/);
  const ctx={...contextoGeneracion,entrada:{...contextoGeneracion.entrada,feriados:['2026-03-06']}};
  const out=decideConContexto('generar-semana','Verificar feriados',{statusCode:200,body:{items:[{fecha:'2026-03-05',nombre:'Feriado nacional'}]}},ctx,'Verificar semanas');
  assert.equal(out.continuar,true);
  assert.deepEqual(out.entrada.feriados,['2026-03-05','2026-03-06']);
  assert.deepEqual(JSON.parse(decide('generar-semana','Preparar generación',out)[0].json.solicitud.messages[1].content).feriados,['2026-03-05','2026-03-06']);
});

test('feriados oficiales inválidos o consulta fallida bloquean la generación',()=>{
  const validar=payload=>decideConContexto('generar-semana','Verificar feriados',payload,contextoGeneracion,'Verificar semanas');
  for(const body of [[],{}, {items:null},{items:[{fecha:'2026-02-30',nombre:'X'}]}, {items:[{fecha:'2026-03-05'}]}, {items:[{fecha:'2026-03-15',nombre:'Fuera'}]}]){
    assert.equal(validar({statusCode:200,body}).statusCode,502);
  }
  assert.equal(validar({error:'ECONNREFUSED'}).statusCode,502);
  assert.equal(validar({statusCode:500,body:{detail:'error'}}).statusCode,502);
  assert.equal(validar({statusCode:200,body:{items:[]}}).continuar,true);
});

test('feriado oficial queda excluido del calendario aunque el modelo lo sugiera',()=>{
  const ctx=decideConContexto('generar-semana','Verificar feriados',{statusCode:200,body:{items:[{fecha:'2026-03-05',nombre:'Feriado nacional'}]}},contextoGeneracion,'Verificar semanas');
  const preparado=preparar(ctx);
  assert.deepEqual(preparado.dias.map(d=>d.fecha),['2026-03-02','2026-03-03','2026-03-04','2026-03-06']);
  const out=validarModelo(['A','B','C','D'].map(titulo=>({titulo,tipo:'clase',fecha:'2026-03-05'})),ctx);
  assert.equal(out.statusCode,200);
  assert.deepEqual(out.body.actividades.map(a=>a.fecha),preparado.dias.map(d=>d.fecha));
});

test('sin días laborables o cobertura inequívoca no se invoca Ollama',()=>{
  const sinDias={...contextoGeneracion,entrada:{...contextoGeneracion.entrada,desde:'2026-03-07',hasta:'2026-03-08'}};
  assert.equal(preparar(sinDias).statusCode,422);
  const soloFeriado={...contextoDia,entrada:{...contextoDia.entrada,feriados:['2026-03-04']}};
  assert.equal(preparar(soloFeriado).statusCode,422);
  const sinSemana={...contextoDia,semanas:[]};
  assert.equal(preparar(sinSemana).statusCode,502);
  const solapadas={...contextoDia,semanas:[contextoGeneracion.semanas[0],{...contextoGeneracion.semanas[0],id:2}]};
  assert.equal(preparar(solapadas).statusCode,502);
  const flow=workflow('generar-semana');
  assert.deepEqual(flow.connections['Preparar generación'].main[0].map(x=>x.node),['¿Calendario disponible?']);
  assert.deepEqual(flow.connections['¿Calendario disponible?'].main.map(branch=>branch.map(x=>x.node)),[['Generar propuesta con Ollama'],['Responder al cliente']]);
});

test('el grafo solo consulta FastAPI y llama a Ollama local, nunca importa ni escribe',()=>{
  const flow=workflow('generar-semana');
  const http=flow.nodes.filter(n=>n.type==='n8n-nodes-base.httpRequest');
  assert.deepEqual(http.map(n=>n.parameters.method),['GET','GET','POST']);
  assert.match(http[0].parameters.url,/^=\{\{\s*['"]http:\/\/127\.0\.0\.1:8000\/api\/v1\/parciales\//);
  assert.match(http[0].parameters.url,/\$json\.entrada\.parcial_id/);
  assert.equal(http[2].parameters.url,'http://127.0.0.1:11434/api/chat');
  assert.equal(http[0].onError,'continueRegularOutput');
  assert.equal(http[1].onError,'continueRegularOutput');
  assert.deepEqual(flow.connections['¿Semanas disponibles?'].main[0].map(x=>x.node),['Consultar feriados oficiales']);
  assert.deepEqual(flow.connections['¿Feriados válidos?'].main.map(branch=>branch.map(x=>x.node)),[['Preparar generación'],['Responder al cliente']]);
  assert.equal(flow.active,false);
});

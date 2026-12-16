'use strict';
const $=s=>document.querySelector(s);
const form=$('form'),notice=$('#msg'),team=$('select');
let profile=null,section=0,epoch=0,busy=false,install;
const tabs=['Minhas atividades','Agenda','Sincronização','Histórico','Meu perfil'];
const labels={REG:'Inspeção regulatória',FIS:'Inspeção fiscalizatória',ORI:'Visita de orientação',INV:'Inventário de acervo',SUS:'Suspeita de extinção'};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function requestDB(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function device(){
 const req=indexedDB.open('sigee-campo-chaves',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('local');
 const db=await requestDB(req);
 try{
  let pair=await requestDB(db.transaction('local').objectStore('local').get('device'));
  if(!pair){
   pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
   const tx=db.transaction('local','readwrite');
   await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('local').add(pair,'device');
   });
  }
  return pair;
 }finally{db.close();}
}
async function post(action,params={}){
 const r=await fetch('/api/campo',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
 if(r.status===413)throw Error('413');if(!r.ok)throw Error(String(r.status));
 return r.json();
}
const statusLabels={PENDENTE:'Pendente',NAO_APRESENTADO:'Não apresentado',APRESENTADO:'Apresentado',EM_ANALISE:'Em análise',CONFORME:'Conforme',NAO_CONFORME:'Não conforme',NAO_SE_APLICA:'Não se aplica'};
const irregular={"AUTORIZACAO_VENCIDA_EF1": "Autorização vencida do Ensino Fundamental I", "AUTORIZACAO_VENCIDA_EF2": "Autorização vencida do Ensino Fundamental II", "AUTORIZACAO_VENCIDA_EM": "Autorização vencida do Ensino Médio", "OFERTA_SEM_AUTORIZACAO_EF1": "Oferta de Ensino Fundamental I sem autorização", "OFERTA_SEM_AUTORIZACAO_EF2": "Oferta de Ensino Fundamental II sem autorização", "OFERTA_SEM_AUTORIZACAO_EM": "Oferta de Ensino Médio sem autorização", "UNIDADE_FILIAL_SEM_AUTORIZACAO_CREDENCIAMENTO": "Unidade de Ensino (filial) sem autorização/credenciamento"};
const conclusions={FAVORAVEL:'Favorável',FAVORAVEL_COM_RESSALVAS:'Favorável com ressalvas',DESFAVORAVEL:'Desfavorável'};
let editing=null;
function disposeEditor(){
 if(!editing)return;
 clearTimeout(editing.timer);editing.dialog.remove();editing=null;
}
function legalResult(data,event){
 if(editing&&!data.tarefas.some(a=>a.id===editing.task.id&&a.versao===editing.task.versao&&a.principal&&!a.enviado))disposeEditor();
 if(!event||!['ABRIR','SALVAR','ENVIAR'].includes(event.acao))return;
 if(data.aviso){if(editing)editing.message.textContent=data.aviso;return;}
 if(data.coleta?.enviado){disposeEditor();notice.textContent='Entrega registrada para conferência.';return;}
 if(event.acao==='ABRIR'){
  const task=data.tarefas.find(a=>a.id===event.id);
  if(data.coleta?.modelo&&task)openEditor(task,data.coleta);
 }else if(editing&&data.coleta){
  editing.rev=data.coleta.revisao;
  editing.dirty=false;editing.message.textContent='Rascunho salvo · revisão '+editing.rev;
 }
}
function openEditor(task,c){
 disposeEditor();
 const m=c.modelo,r=c.respostas||{},reg=m.tipo==='REG',ori=m.tipo==='ORI';
 function add(parent,tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;if(cls)el.className=cls;
  parent.append(el);return el;
 }
 const dialog=add(document.body,'dialog',null,'legCampo');
 const ctx=editing={task,dialog,rev:c.revisao,dirty:false};
 const title=add(dialog,'div',null,'legTitle');
 add(title,'small',labels[m.tipo]+' · '+m.origem);
 add(title,'h2',task.escola);
 const info=add(title,'p');ctx.message=add(title,'div',c.revisao?'Rascunho recuperado · revisão '+c.revisao:'Preenchimento online','legNotice');
 ctx.message.setAttribute('role','status');
 const fields=add(dialog,'form');fields.autocomplete='off';fields.onsubmit=e=>e.preventDefault();
 const review=add(dialog,'div');review.hidden=true;
 const foot=add(dialog,'div',null,'legActions');
 const controls=[];
 function field(parent,name,label,value='',options=null,required=false,kind='textarea'){
  const box=add(parent,'label',label+(required?' *':''));
  const input=add(box,options?'select':kind==='textarea'?'textarea':'input');
  if(options){
   if(!Object.hasOwn(options,''))input.add(new Option('Selecione',''));
   for(const [v,l] of Object.entries(options))input.add(new Option(l,v));
  }else if(kind==='textarea'){input.rows=3;input.maxLength=parent===fields?30000:12000;}
  else input.type=kind;
  input.name=name;input.required=required;input.value=value??'';
  controls.push({label,input});return input;
 }
 const visit=field(fields,'data_visita','Data da visita',r.data_visita||task.dia,null,true,'date');
 const rows=[];let deadline,days;
 if(ori){
  const code=field(fields,'cod_inep','Código INEP/MEC',r.cod_inep??m.inep,null,false,'text');
  code.inputMode='numeric';code.maxLength=20;code.pattern='[0-9]{0,20}';
  days=field(fields,'prazo_dias','Prazo sugerido pelo responsável (dias)',r.prazo_dias,Object.fromEntries([15,20,25,30,35,40,45,50,60].map(n=>[n,n])),true);
  deadline=field(fields,'prazo_regularizacao','Data limite calculada','',null,false,'date');deadline.readOnly=true;
  const set=add(fields,'fieldset');add(set,'legend','Irregularidades constatadas *');
  for(const [key,label] of Object.entries(irregular)){
   const box=add(set,'label',null,'legCheck');const input=add(box,'input');input.type='checkbox';input.name='irregularidades';input.value=key;
   input.checked=(r.irregularidades||m.grupos||[]).includes(key);add(box,'span',label);
  }
  for(const [k,label] of Object.entries({ciente_nome:'Nome do representante',ciente_funcao:'Cargo ou função',declaracao_ciencia:'Declaração de ciência das ações e orientações',acordo_firmado:'Acordo firmado para início da regularização'}))
   field(fields,k,label,r[k],null,true,k.startsWith('ciente')?'text':'textarea');
 }else{
  let group;
  const states=Object.fromEntries(Object.entries(statusLabels).filter(([k])=>reg?!['NAO_APRESENTADO','APRESENTADO','EM_ANALISE'].includes(k):k!=='PENDENTE'));
  for(const item of m.itens){
   if(group!==item.grupo){group=item.grupo;add(fields,'h3',irregular[group]||group||'Verificação');}
   const block=add(fields,'fieldset');add(block,'legend',(item.codigo||'Item')+' · '+item.descricao);
   if(!reg)add(block,'small',item.obrigatorio?'Obrigatório':'Complementar');
   if(item.referencia)add(block,'small',item.referencia);
   const orig=r.itens?.[item.id]||item;
   const state=field(block,'s'+item.id,'Situação',orig.status,states,true);
   const note=field(block,'n'+item.id,'Observação',orig.observacao);
   const guide=reg?field(block,'g'+item.id,'Orientação',orig.orientacao):null;
   rows.push({item,state,note,guide});
  }
  if(reg){
   field(fields,'resultado_global','Conclusão técnica',r.resultado_global,conclusions,true);
   field(fields,'relatorio_tecnico','Relatório técnico',r.relatorio_tecnico,null,true);
  }
 }
 function change(){
  if(ori){
   const dt=new Date(visit.value+'T12:00:00Z');
   if(days.value&&Number.isFinite(dt.getTime())){dt.setUTCDate(dt.getUTCDate()+Number(days.value));deadline.value=dt.toISOString().slice(0,10);}
   else deadline.value='';
   info.textContent='Prazo calculado em dias corridos';
  }else info.textContent=reg?rows.filter(x=>x.state.value!=='PENDENTE').length+' de '+rows.length+' itens avaliados':rows.length+' requisitos documentais';
 }
 function collect(){
  const fd=new FormData(fields);
  if(ori)return {...Object.fromEntries(fd),irregularidades:fd.getAll('irregularidades')};
  const result={data_visita:visit.value,itens:{}};
  for(const {item,state,note,guide} of rows){
   result.itens[item.id]={status:state.value,observacao:note.value};
   if(guide)result.itens[item.id].orientacao=guide.value;
  }
  if(reg){result.resultado_global=fd.get('resultado_global');result.relatorio_tecnico=fd.get('relatorio_tecnico');}
  return result;
 }
 function submit(acao){
  clearTimeout(ctx.timer);
  if(busy||editing!==ctx)return;
  const respostas=collect();
  ctx.message.textContent=acao==='SALVAR'?'Salvando…':'Enviando…';
  access(false,{acao,id:task.id,versao:task.versao,revisao:ctx.rev,assinatura:m.assinatura,respostas});
 }
 function close(){
  if(!busy&&(!ctx.dirty||confirm('Sair sem salvar as últimas alterações?')))disposeEditor();
 }
 dialog.oncancel=e=>{e.preventDefault();close();};
 function button(label,fn){
  const b=add(foot,'button',label);b.type='button';b.onclick=fn;return b;
 }
 function actions(){
  foot.replaceChildren();button('Voltar',close);button('Salvar rascunho',()=>submit('SALVAR'));button('Revisar',preview);
 }
 function preview(){
  if(busy||!fields.reportValidity())return;
  const values=collect();
  if(ori&&!values.irregularidades.length){ctx.message.textContent='Selecione ao menos uma irregularidade.';dialog.scrollTop=0;return;}
  const pending=rows.find(x=>x.state.value==='PENDENTE');
  if(pending){ctx.message.textContent='Há itens pendentes.';pending.state.focus();return;}
  const missing=controls.find(c=>c.input.required&&!c.input.value.trim());
  if(missing){missing.input.focus();return;}
  clearTimeout(ctx.timer);review.replaceChildren();add(review,'h3','Revisão da entrega');
  if(ori)for(const key of values.irregularidades)add(review,'p',irregular[key]);
  for(const {input,label} of controls){
   if(input.name.startsWith('s')&&input.closest('fieldset'))add(review,'h3',input.closest('fieldset').querySelector('legend').textContent);
   if(input.value){add(review,'strong',label);add(review,'p',input.selectedOptions?.[0]?.textContent||(input.type==='date'?dateBR(input.value):input.value));}
  }
  add(review,'p','Depois do envio, a coleta ficará bloqueada para conferência. O procedimento administrativo permanecerá aberto.');
  fields.hidden=true;review.hidden=false;foot.replaceChildren();dialog.scrollTop=0;
  button('Corrigir',()=>{fields.hidden=false;review.hidden=true;actions();dialog.scrollTop=0;});
  button('Enviar para conferência',()=>submit('ENVIAR'));
 }
 fields.oninput=()=>{change();ctx.dirty=true;ctx.message.textContent='Alterações ainda não salvas';clearTimeout(ctx.timer);ctx.timer=setTimeout(()=>{if(editing===ctx&&!fields.hidden)submit('SALVAR');},4000);};
 change();actions();dialog.showModal();
}

function localExit(text=''){
 disposeEditor();
 epoch++;profile=null;busy=false;section=0;
 $('#painel').hidden=true;$('#login').hidden=false;
 list.replaceChildren();team.replaceChildren();for(const id of ['nome','area','nte','text'])$('#'+id).textContent='';
 form.reset();notice.textContent=text;form.querySelector('button').disabled=!navigator.onLine;
}
const list=document.createElement('div');
$('#text').after(list);
const dateBR=d=>d.split('-').reverse().join('/');
function drawAgenda(){
 list.replaceChildren();
 if(section>1)return;
 const tasks=(profile.tarefas||[]).filter(a=>a.equipe===team.value);
 $('#text').textContent=tasks.length?
  [tasks.length+' atividade(s)',tasks.filter(a=>a.enviado).length+' em conferência',tasks.filter(a=>!a.recebida).length+' nova(s)',tasks.filter(a=>!a.enviado&&a.estado==='INICIADA').length+' em execução',tasks.filter(a=>!a.enviado&&a.atrasada).length+' em atraso'].join(' · '):
  'Nenhuma atividade disponível para esta equipe.';
 const refresh=document.createElement('button');
 refresh.textContent='Atualizar atividades';refresh.onclick=()=>access();list.append(refresh);
 let day;
 for(const a of tasks){
  if(section===1&&day!==a.dia){
   const h=document.createElement('h3');day=a.dia;h.textContent=dateBR(day);list.append(h);
  }
  const item=document.createElement('div');item.className='task';
  const row=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;item.append(el);return el;};
  row('small',(a.enviado?'Em conferência':!a.recebida?'Nova atribuição':a.estado==='INICIADA'?'Em execução':'Recebida')+' · '+(a.principal?'Responsável principal':'Integrante'));
  row('h3',a.escola);row('strong',a.tipos.map(t=>labels[t]).join(' + '));
  row('p',a.endereco);
  row('p',dateBR(a.dia)+' · Prazo '+dateBR(a.prazo)+(a.atrasada?' · Em atraso':''));
  if(a.orientacoes)row('p',a.orientacoes);
  if(a.recursos.length)row('p','Recursos autorizados · '+a.recursos.map(k=>({FOTO:'Foto',DOC:'Documento',GPS:'Localização'})[k]).join(', '));
  if(a.enviado)row('small','Entregue em '+new Date(a.enviado).toLocaleString('pt-BR'));
  else if(!a.recebida||(a.principal&&a.estado!=='INICIADA')){
   const btn=row('button',a.recebida?'Registrar início':'Confirmar recebimento');
   btn.onclick=()=>access(false,{id:a.id,versao:a.versao,acao:a.recebida?'INICIADA':'RECEBIDA'});
  }else if(a.principal&&['REG','FIS','ORI'].includes(a.tipos[0])){
   row('button',a.rascunho?'Continuar rascunho':'Abrir formulário').onclick=()=>access(false,{acao:'ABRIR',id:a.id,versao:a.versao});
  }else row('small',a.estado==='INICIADA'?'Início registrado. O formulário será habilitado na integração do módulo.':'O responsável principal registra o início.');
  list.append(item);
 }
}
function draw(){
 if(!profile)return;
 const e=profile.equipes[team.selectedIndex]||profile.equipes[0];
 $('#area').textContent=e.area==='LEG'?'Legalização Escolar':'Escolas Extintas';
 $('h2').textContent=tabs[section];
 const rows=['','',
 'Acesso confirmado. A sincronização de atividades ficará disponível na OCF-08.',
 'O histórico será exibido após a integração das atividades.',
 [profile.dispositivo,profile.id,e.coordenador?'Coordenador da equipe':'Técnico',...e.competencias.map(k=>labels[k])].join('\n')];
 $('#text').textContent=rows[section];drawAgenda();
 [...$('nav').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===section)));
}
async function access(login=false,evento=null){
 if(busy||!navigator.onLine)return;
 const token=++epoch;
 if(editing&&evento)editing.dialog.inert=true;
 busy=true;form.querySelector('button').disabled=true;
 try{
  const pair=await device();
  const {challenge}=await post('desafio');
  const pub=b64(await crypto.subtle.exportKey('spki',pair.publicKey));
  const sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(challenge+JSON.stringify(evento))));
  if(token!==epoch)return;
  const fields=login?Object.fromEntries(new FormData(form)):{};
  if(login){
   fields.code=fields.code.toUpperCase().replace(/[\s-]/g,'');
   form.elements.password.value='';form.elements.code.value='';
  }
  const data=await post(login?'entrar':'consultar',{...fields,pub,sig,challenge,evento});
  if(token!==epoch)return;
  const old=team.value;
  profile=data;legalResult(data,evento);
  team.replaceChildren(...data.equipes.map(e=>new Option(e.nome,e.id)));
  if(data.equipes.some(e=>e.id===old))team.value=old;
  $('#nome').textContent=data.nome;$('#nte').textContent='NTE '+String(data.nte).padStart(2,'0');
  $('#login').hidden=true;$('#painel').hidden=false;notice.textContent=data.aviso||'';draw();
 }catch(err){
  if(token!==epoch)return;
  if(editing&&err.message!=='403'){
   editing.message.textContent=err.message==='413'?'O formulário excede o limite de envio. Revise os textos.':'Falha de conexão ou envio. Confira a rede e tente novamente.';return;
  }
  const message=err.message==='503'?'Serviço indisponível. Verifique a configuração da aplicação.':
   err.message==='403'?(login?'Acesso recusado. Confira credenciais, código e autorização com o NTE.':profile?'Sessão encerrada. Confira a autorização do aparelho.':''):
   'Verifique a conexão e o armazenamento do navegador. Use uma janela normal em HTTPS.';
  localExit(message);
 }finally{if(token===epoch){if(editing)editing.dialog.inert=false;busy=false;form.querySelector('button').disabled=false;}}
}
tabs.forEach((label,i)=>{
 const b=document.createElement('button');b.textContent=label;
 b.onclick=()=>{section=i;draw();};$('nav').append(b);
});
team.onchange=draw;
form.onsubmit=ev=>{
 ev.preventDefault();
 if(form.elements.code.value&&!/^[0-9A-F]{12}$/i.test(form.elements.code.value.replace(/[\s-]/g,''))){
  notice.textContent='Confira os 12 caracteres do código.';return;
 }
 notice.textContent='Verificando acesso…';access(true);
};
$('#sair').onclick=async()=>{
 localExit();form.querySelector('button').disabled=true;
 try{await post('sair');notice.textContent='Sessão encerrada.';}
 catch{notice.textContent='Não foi possível confirmar a saída. Limpe os dados deste site antes de compartilhar o aparelho.';}
 finally{form.querySelector('button').disabled=!navigator.onLine;}
};
function network(){
 $('#net').textContent=navigator.onLine?'Online':'Offline';
 if(!navigator.onLine)localExit('Conecte-se para validar o acesso. Apenas a tela inicial está disponível offline.');
 else{notice.textContent='';form.querySelector('button').disabled=busy;}
}
window.addEventListener('online',network);window.addEventListener('offline',network);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;$('#install').hidden=false;});
$('#install').onclick=async()=>{await install.prompt();$('#install').hidden=true;install=null;};
document.addEventListener('visibilitychange',()=>{if(profile&&!document.hidden)access();});
setInterval(()=>{if(profile&&!document.hidden)access();},60000);
window.addEventListener('pagehide',()=>localExit());
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{notice.textContent='Instalação indisponível neste navegador.';});
network();

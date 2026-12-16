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
async function downloadEvidence(data){
 const bytes=Uint8Array.from(atob(data.arquivo),x=>x.charCodeAt(0));
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==data.resumo)throw Error('Falha de integridade');
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download='SIGEE-'+hash.slice(0,16)+(data.tipo==='FOTO'?'.jpg':'.pdf');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const evidenceActions=['ANEXAR','LER_ANEXO','REMOVER_ANEXO'];
function setupEvidence(ctx,m,add,fields,review){
 const {task,dialog}=ctx;
 const allowed=task.recursos||[];
 if(!allowed.length)return;
 const panel=add(dialog,'section',null,'proof');
 dialog.insertBefore(panel,review);
 add(panel,'h3','Evidências da atividade');
 const help=add(panel,'p','Salve o rascunho para atualizar os itens disponíveis. Até 10 evidências por versão.');
 const controls=add(panel,'fieldset');
 const label=add(controls,'label','Vincular a');
 const target=add(label,'select');target.name='alvo';
 const desc=add(controls,'label','Descrição opcional');
 const note=add(desc,'textarea');note.maxLength=500;note.rows=2;
 const message=add(panel,'p');message.setAttribute('role','status');
 const items=add(panel,'div');
 const names={FOTO:'Foto',DOC:'Documento PDF',GPS:'Localização'};
 const action=(root,label,fn)=>{const button=add(root,'button',label);button.type='button';button.onclick=fn;return button;};
 function send(data){
  if(editing!==ctx||busy)return;
  if(data.acao==='ANEXAR'&&(ctx.dirty||!ctx.rev)){message.textContent='Salve as alterações antes de anexar.';return;}
  message.textContent='Verificando evidência…';
  return access(false,{id:task.id,versao:task.versao,revisao:ctx.rev,assinatura:m.assinatura,...data});
 }
 function display(root,edit){
  for(const e of ctx.anexos||[]){
   const entry=add(root,'div',null,'proofItem');
   add(entry,'strong',names[e.tipo]+' · '+e.titulo);
   if(e.nota)add(entry,'p',e.nota);
   const g=e.localizacao;
   add(entry,'small',new Date(e.criado).toLocaleString('pt-BR')+' · '+(g?g.latitude+', '+g.longitude+' (± '+g.precisao+' m)':Math.ceil(e.bytes/1024)+' KiB'));
   if(edit){
    if(!g)action(entry,'Baixar',()=>send({acao:'LER_ANEXO',evidencia:e.id}));
    action(entry,'Remover',()=>{if(confirm('Remover esta evidência do rascunho?'))send({acao:'REMOVER_ANEXO',evidencia:e.id});});
   }
  }
 }
 ctx.evidenceReview=()=>{
  panel.hidden=true;
  if(ctx.anexos?.length){add(review,'h3','Evidências vinculadas');display(review,false);}
 };
 ctx.syncProof=()=>{
  panel.hidden=fields.hidden;controls.disabled=!ctx.rev||ctx.dirty||ctx.processing||ctx.anexos?.length>=10;
  help.textContent=ctx.dirty||!ctx.rev?'Salve o rascunho antes de anexar.':(ctx.anexos?.length||0)+' de 10 evidências · Fotos e PDFs até 2 MiB cada.';
 };
 ctx.refreshProof=(data,event)=>{
  if(data.aviso){message.textContent=data.aviso;return;}
  ctx.anexos=data.anexos||[];
  const prev=target.value;
  target.replaceChildren(...Object.entries(data.alvos||{geral:'Atividade geral'}).map(([key,text])=>new Option(text,key)));
  target.value=data.alvos?.[prev]?prev:'geral';
  items.replaceChildren();display(items,true);
  if(event.acao==='ANEXAR'){note.value='';message.textContent='Evidência vinculada.';}
  if(event.acao==='REMOVER_ANEXO')message.textContent='Evidência removida.';
  if(event.acao==='LER_ANEXO')downloadEvidence(data).then(()=>message.textContent='Integridade verificada.').catch(()=>message.textContent='Falha na verificação do arquivo.');
  ctx.syncProof();
 };
 async function prepare(kind,process){
  if(busy||ctx.processing||ctx.dirty||!ctx.rev)return;
  const alvo=target.value,nota=note.value.trim();
  ctx.processing=true;ctx.syncProof();message.textContent='Preparando…';
  try{
   const extra=await process();
   if(editing!==ctx)return;
   if(!extra){message.textContent='Inclusão cancelada.';return;}
   if(busy){message.textContent='Aguarde a atualização e tente novamente.';return;}
   await send({acao:'ANEXAR',tipo:kind,alvo,nota,...extra});
  }catch(err){message.textContent=err.message||'Não foi possível incluir a evidência.';}
  finally{ctx.processing=false;ctx.syncProof();}
 }
 async function fileData(file,kind){
  if(!file)return;
  let blob=file;
  if(kind==='FOTO'){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20971520)throw Error('Selecione JPEG, PNG ou WebP de até 20 MiB.');
   const image=await createImageBitmap(file);
   const factor=Math.min(1,1920/Math.max(image.width,image.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor));
   const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(image,0,0,canvas.width,canvas.height);image.close();
   for(const quality of [.88,.75,.6]){
    blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob&&blob.size<=2097152)break;
   }
  }else if(await file.slice(0,5).text()!=='%PDF-')throw Error('Selecione um documento PDF.');
  if(!blob||blob.size>2097152)throw Error('O arquivo excede 2 MiB.');
  const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Falha ao ler arquivo.'));reader.readAsDataURL(blob);});
  return {arquivo:encoded.split(',')[1]};
 }
 function picker(kind,text,capture=false){
  const input=add(controls,'input');input.type='file';input.hidden=true;
  input.accept=kind==='FOTO'?'image/jpeg,image/png,image/webp':'application/pdf';
  if(capture)input.setAttribute('capture','environment');
  input.onchange=()=>{const f=input.files[0];input.value='';if(f)prepare(kind,()=>fileData(f,kind));};
  action(controls,text,()=>input.click());
 }
 if(allowed.includes('FOTO')){picker('FOTO','Usar câmera',true);picker('FOTO','Escolher foto');}
 if(allowed.includes('DOC'))picker('DOC','Anexar PDF');
 if(allowed.includes('GPS'))action(controls,'Registrar localização',()=>prepare('GPS',async()=>{
  if(!navigator.geolocation)throw Error('Localização indisponível neste navegador.');
  if(!confirm('Consultar e vincular a localização atual a este item?'))return;
  const p=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(Error('Posição indisponível ou permissão negada.')),{maximumAge:0,enableHighAccuracy:true,timeout:15000}));
  return {latitude:p.coords.latitude,longitude:p.coords.longitude,precisao:p.coords.accuracy};
 }));
 ctx.syncProof();
}

let editing=null;
function disposeEditor(){
 if(!editing)return;
 clearTimeout(editing.timer);editing.dialog.remove();editing=null;
}
function legalResult(data,event){
 if(editing&&!data.tarefas.some(a=>a.id===editing.task.id&&a.versao===editing.task.versao&&a.principal&&!a.enviado))disposeEditor();
 if(event&&editing&&evidenceActions.includes(event.acao)){
  if(!data.aviso&&data.rev_anexos)editing.rev=data.rev_anexos;
  editing.refreshProof?.(data,event);return;
 }
 if(!event||!['ABRIR','SALVAR','ENVIAR'].includes(event.acao))return;
 if(data.aviso){if(editing){editing.continueAfterSave=false;editing.message.textContent=data.aviso;}return;}
 if(data.coleta?.enviado){disposeEditor();notice.textContent='Entrega registrada para conferência.';return;}
 if(event.acao==='ABRIR'){
  const task=data.tarefas.find(a=>a.id===event.id);
  if(data.coleta?.modelo&&task){openEditor(task,data.coleta);editing.refreshProof?.(data,event);}
 }else if(editing&&data.coleta){
  editing.rev=data.coleta.revisao;
  editing.dirty=false;editing.refreshProof?.(data,event);editing.message.textContent='Rascunho salvo · revisão '+editing.rev;
 }
}
const extVisitLabels={escola_localizada:'Escola localizada?',desativacao_constatada:'Instituição desativada?',responsavel_localizado:'Responsável ou mantenedor localizado?',acervo_localizado:'Acervo localizado?',acervo_recuperado:'Acervo recuperado na diligência?'};
const packing={CAIXA:'Caixa',CLASSIFICADOR:'Classificador',LIVRO:'Livro',PASTA:'Pasta',ENVELOPE:'Envelope',VOLUME:'Volume',AVULSO:'Avulso',OUTRO:'Outro'};
const condition={COMPLETO:'Completo',INCOMPLETO:'Incompleto',NAO_ENTREGUE:'Não entregue',COM_AVARIA:'Com avaria'};
const questions=["1. O acervo recolhido estava devidamente organizado por ordem alfabética?", "2. Foram disponibilizados os prontuários dos alunos?", "3. Foram disponibilizados diários de classe?", "4. Foram disponibilizadas Atas de Resultados Finais?", "5. O estado de conservação do acervo estava satisfatório?", "6. Foi detectada alguma inconformidade ou observação relevante no acervo documental ou no processo de descredenciamento?"];
function initExt({fields,field,add,r,m,info,ctx}){
 const hasVisit=m.tipos.includes('SUS'),hasInv=m.tipos.includes('INV');
 const yn={SIM:'Sim',NAO:'Não'},entries=[],docs=[],diagnosis=[];
 let contact,summary,destination;
 function input(root,key,label,opts,required=false,kind='textarea',initial=r[key]){
  const el=field(root,key,label,initial,opts,required,kind);
  entries.push({key,el,label});return el;
 }
 if(hasVisit){
  add(fields,'h3','Inspeção de suspeita de extinção');
  for(const [key,text] of Object.entries(extVisitLabels))input(fields,key,text,yn,true);
  contact=add(fields,'fieldset');add(contact,'legend','Mantenedor ou responsável');
  input(contact,'contato_nome','Nome',null,true,'text');
  input(contact,'contato_telefone','Telefone',null,true,'tel');
  input(contact,'contato_email','E-mail',null,true,'email');
  input(contact,'prazo_legalizacao','Prazo para providências na Legalização',null,true,'date');
  input(contact,'contato_observacoes','Observações de contato');
  input(fields,'evidencias','Diligências e evidências');
  input(fields,'relatorio','Relatório técnico da inspeção',null,true);
  destination=add(fields,'p');
 }
 if(hasInv){
  add(fields,'h3','Inventário e diagnóstico do acervo');
  add(fields,'small','In loco · Acervo '+m.acervo+' · Totais excluem documentos não entregues.');
  const container=add(fields,'div');
  function documentRow(item,value){
   const extra=!item,required=!!item?.obrigatorio;
   const id=item?.id||value.id||'novo-'+crypto.randomUUID();
   const block=add(container,'fieldset');
   add(block,'legend',extra?'Documento adicional':item.descricao);
   if(required)add(block,'small','Obrigatório · Acondicionamento em caixas');
   if(value.retirar==='SIM')value={...item,retirar:'SIM'};
   const desc=extra?field(block,'desc_'+id,'Descrição',value.descricao,null,true,'text'):null;
   const state=field(block,'cond_'+id,'Condição',value.condicao||'COMPLETO',condition,true);
   const type=required?null:field(block,'tipo_'+id,'Acondicionamento',value.tipo_acondicionamento||'CAIXA',packing,true);
   const qty=field(block,'qtd_'+id,required?'Quantidade de caixas':'Quantidade de unidades',value.quantidade_unidades??(extra&&value.id==null?1:''),null,false,'number');
   qty.min=0;qty.max=2147483647;qty.step=1;
   const note=field(block,'obs_'+id,'Observação',value.observacao);
   const row={block,qty,state,desc,read:()=>({id,descricao:extra?desc.value.trim():item.descricao,condicao:state.value,tipo_acondicionamento:type?.value||'CAIXA',quantidade_unidades:qty.value,observacao:note.value})};
   docs.push(row);
   if(!extra&&!required){
    const toggle=add(block,'button',null,'removeDoc');toggle.type='button';
    const original=row.read;
    function mark(flag){
     row.retiring=flag;
     for(const el of [state,type,qty,note])el.disabled=flag;
     row.read=flag?()=>({id,descricao:item.descricao,retirar:'SIM'}):original;
     toggle.textContent=flag?'Desfazer solicitação de retirada':'Solicitar retirada deste documento';
    }
    mark(value.retirar==='SIM');
    toggle.onclick=()=>{mark(!row.retiring);fields.oninput();};
   }
   if(extra){
    const remove=add(block,'button','Retirar da coleta','removeDoc');remove.type='button';
    remove.onclick=()=>{if(confirm('Retirar este documento adicional do rascunho?')){docs.splice(docs.indexOf(row),1);block.remove();fields.oninput();}};
   }
   return row;
  }
  const saved=new Map((r.documentos||[]).map(x=>[x.id,x]));
  for(const item of m.itens)documentRow(item,saved.get(item.id)||item);
  for(const value of saved.values())if(value.id.startsWith('novo-'))documentRow(null,value);
  const plus=add(fields,'button','+ Outro documento');plus.type='button';
  plus.onclick=()=>{const row=documentRow(null,{});fields.oninput();row.desc.focus();};
  summary=add(fields,'p',null,'extTotals');
  add(fields,'h3','Informações do acervo coletado');
  questions.forEach((q,i)=>{
   const n=i+1,k='diagnostico_item_'+n,d=k+'_detalhe';
   const group=add(fields,'fieldset');
   const answer=input(group,k,q,n===6?yn:{...yn,PARCIALMENTE:'Parcialmente'},true,'text',r[k]??m.diagnostico[k]??'');
   const detail=input(group,d,n===6?'Descreva a inconformidade ou observação relevante':'Detalhe o atendimento parcial',null,true,'textarea',r[d]??m.diagnostico[d]??'');
   diagnosis.push({answer,detail,n});
  });
 }
 function change(){
  if(hasVisit){
   const des=fields.elements.desativacao_constatada.value,found=fields.elements.responsavel_localizado.value;
   contact.hidden=contact.disabled=!(des==='SIM'&&found==='SIM');
   destination.textContent=(!des||!found?'':des==='NAO'?'Suspeita não confirmada. ':found==='SIM'?'Indicação de encaminhamento à Legalização. ':'Indicação de descredenciamento compulsório. ')+'A decisão cabe à equipe que confere a visita.';
  }
  if(hasInv){
   const totals={CAIXA:0};
   for(const row of docs){
    const d=row.read(),k=d.tipo_acondicionamento;
    if(row.retiring)continue;
    row.qty.required=d.condicao!=='NAO_ENTREGUE';
    if(row.qty.required&&row.qty.validity.valid&&d.quantidade_unidades!=='')totals[k]=(totals[k]||0)+Number(d.quantidade_unidades);
   }
   summary.textContent=Object.entries(totals).map(([k,v])=>packing[k]+' · '+v).join('   |   ');
   info.textContent=docs.filter(x=>!x.retiring).length+' documentos · '+totals.CAIXA+' caixa(s)';
   for(const {answer,detail,n} of diagnosis)detail.disabled=detail.parentElement.hidden=answer.value!==(n===6?'SIM':'PARCIALMENTE');
  }else info.textContent='A visita não altera a situação da escola.';
 }
 const active=()=>entries.filter(x=>!x.el.matches(':disabled'));
 function collect(){
  const obj=Object.fromEntries(active().map(x=>[x.key,x.el.value]));
  if(hasInv)obj.documentos=docs.map(x=>x.read());
  return obj;
 }
 function review(root){
  function line(title,text){add(root,'strong',title);add(root,'p',text||'—');}
  line('Data da atividade',dateBR(fields.elements.data_visita.value));
  for(const {el,label} of active())if(el.value)line(label,el.selectedOptions?.[0]?.textContent||(el.type==='date'?dateBR(el.value):el.value));
  if(hasInv){
   add(root,'h3','Composição documental');add(root,'p',summary.textContent,'extTotals');
   for(const row of docs){
    const d=row.read();
    if(d.retirar){line(d.descricao,'Retirada solicitada para conferência');continue;}
    line(d.descricao,[condition[d.condicao],d.condicao!=='NAO_ENTREGUE'?packing[d.tipo_acondicionamento]+' · '+d.quantidade_unidades:null,d.observacao].filter(Boolean).join(' · '));
   }
  }
 }
 return {change,collect,review,hasInv};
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
 add(title,'small',task.tipos.map(k=>labels[k]).join(' + ')+' · '+m.origem);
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
 const isExt=['SUS','INV'].includes(m.tipo);
 const visit=field(fields,'data_visita',isExt?'Data da atividade':'Data da visita',r.data_visita||task.dia,null,true,'date');
 const rows=[];let deadline,days;
 const ext=isExt?initExt({fields,field,add,r,m,info,ctx}):null;
 if(ext){ctx.ext=ext;}else if(ori){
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
  if(ext)return ext.change();
  if(ori){
   const dt=new Date(visit.value+'T12:00:00Z');
   if(days.value&&Number.isFinite(dt.getTime())){dt.setUTCDate(dt.getUTCDate()+Number(days.value));deadline.value=dt.toISOString().slice(0,10);}
   else deadline.value='';
   info.textContent='Prazo calculado em dias corridos';
  }else info.textContent=reg?rows.filter(x=>x.state.value!=='PENDENTE').length+' de '+rows.length+' itens avaliados':rows.length+' requisitos documentais';
 }
 function collect(){
  if(ext)return {data_visita:visit.value,...ext.collect()};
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
  if(!busy&&!ctx.processing&&(!ctx.dirty||confirm('Sair sem salvar as últimas alterações?')))disposeEditor();
 }
 dialog.oncancel=e=>{e.preventDefault();close();};
 function button(label,fn){
  const b=add(foot,'button',label);b.type='button';b.onclick=fn;return b;
 }
 function actions(){
  foot.replaceChildren();button('Voltar',close);button('Salvar rascunho',()=>submit('SALVAR'));button('Revisar',preview);
 }
 function preview(){
  if(ctx.processing){ctx.message.textContent='Aguarde a evidência.';return;}
  if(busy||!fields.reportValidity())return;
  if(ext?.hasInv&&(!ctx.rev||ctx.dirty)){ctx.continueAfterSave=true;submit('SALVAR');return;}
  const values=collect();
  if(ori&&!values.irregularidades.length){ctx.message.textContent='Selecione ao menos uma irregularidade.';dialog.scrollTop=0;return;}
  const pending=rows.find(x=>x.state.value==='PENDENTE');
  if(pending){ctx.message.textContent='Há itens pendentes.';pending.state.focus();return;}
  const missing=controls.find(c=>c.input.isConnected&&!c.input.matches(':disabled')&&c.input.required&&!c.input.value.trim());
  if(missing){missing.input.focus();return;}
  clearTimeout(ctx.timer);review.replaceChildren();add(review,'h3','Revisão da entrega');
  if(ori)for(const key of values.irregularidades)add(review,'p',irregular[key]);
  if(ext)ext.review(review);else for(const {input,label} of controls){
   if(input.name.startsWith('s')&&input.closest('fieldset'))add(review,'h3',input.closest('fieldset').querySelector('legend').textContent);
   if(input.value){add(review,'strong',label);add(review,'p',input.selectedOptions?.[0]?.textContent||(input.type==='date'?dateBR(input.value):input.value));}
  }
  ctx.evidenceReview?.();
  add(review,'p','Depois do envio, a coleta ficará bloqueada para conferência. O procedimento administrativo permanecerá aberto.');
  fields.hidden=true;review.hidden=false;foot.replaceChildren();dialog.scrollTop=0;
  button('Corrigir',()=>{fields.hidden=false;review.hidden=true;ctx.syncProof?.();actions();dialog.scrollTop=0;});
  button('Enviar para conferência',()=>submit('ENVIAR'));
 }
 fields.oninput=()=>{change();ctx.dirty=true;ctx.syncProof?.();ctx.message.textContent='Alterações ainda não salvas';clearTimeout(ctx.timer);ctx.timer=setTimeout(()=>{if(editing===ctx&&!fields.hidden)submit('SALVAR');},4000);};
 setupEvidence(ctx,m,add,fields,review);ctx.preview=preview;change();actions();dialog.showModal();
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
  }else if(a.principal&&['REG','FIS','ORI','SUS','INV'].includes(a.tipos[0])){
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
  if(editing){editing.continueAfterSave=false;if(evidenceActions.includes(evento?.acao))editing.refreshProof?.({aviso:err.message==='422'?'Formato rejeitado. Confira o PDF ou escolha outra foto.':'Falha no envio. Confira a conexão e reabra o rascunho.'},evento);}
  if(editing&&err.message!=='403'){
   editing.message.textContent=err.message==='422'?'Arquivo não aceito. Verifique o formato.':err.message==='413'?'O formulário excede o limite de envio. Revise os textos.':'Falha de conexão ou envio. Confira a rede e tente novamente.';return;
  }
  const message=err.message==='503'?'Serviço indisponível. Verifique a configuração da aplicação.':
   err.message==='403'?(login?'Acesso recusado. Confira credenciais, código e autorização com o NTE.':profile?'Sessão encerrada. Confira a autorização do aparelho.':''):
   'Verifique a conexão e o armazenamento do navegador. Use uma janela normal em HTTPS.';
  localExit(message);
 }finally{if(token===epoch){if(editing){editing.dialog.inert=false;
   if(editing.continueAfterSave){const current=editing;editing.continueAfterSave=false;if(!editing.dirty&&editing.rev)queueMicrotask(()=>{if(editing===current)current.preview();});}}
   busy=false;form.querySelector('button').disabled=false;}}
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

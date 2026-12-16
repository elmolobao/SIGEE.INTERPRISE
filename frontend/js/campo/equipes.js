// SIGEE Campo • OCF-04
(() => {
 'use strict';
 const open=document.getElementById('ocf-abrir');
 if(!open || document.getElementById('ocf-central')) return;
 const areas={LEG:'Legalização Escolar',EXT:'Escolas Extintas'};
 const skills={LEG:{REG:'Inspeção regulatória',FIS:'Inspeção fiscalizatória',ORI:'Visita de orientação'},
 EXT:{SUS:'Suspeita de extinção',INV:'Inventário de acervo'}};
 const dialog=document.createElement('dialog');
 dialog.id='ocf-central';
 dialog.setAttribute('aria-labelledby','ocf-title');
 dialog.innerHTML=`<style>
 #ocf-central{padding:0;border:0;border-radius:18px;margin:auto;width:min(940px,96vw);max-height:92dvh;color:#163052;background:#f2f6fb;font:15px/1.5 system-ui}
 #ocf-central::backdrop{background:#091c36ad}
 #ocf-central header,#ocf-central .bar{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
 #ocf-central header{background:#102f59;color:white;padding:18px 22px}
 #ocf-central h2{font-size:21px;font-weight:700;color:inherit;margin:0}
 #ocf-central button{cursor:pointer;padding:10px 14px;border-radius:9px;background:#15569e;color:white;font-weight:600}
 #ocf-central button:disabled{opacity:.55;cursor:wait}
 #ocf-central .body{padding:20px}
 #ocf-central .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:14px}
 #ocf-central article,#ocf-central form{background:white;padding:18px;border:1px solid #d7e2f0;border-radius:12px;overflow-wrap:anywhere}
 #ocf-central p{margin:10px 0}
 #ocf-central input:not([type=checkbox]),#ocf-central select{border:1px solid #a7bad2;background:white;color:#163052;border-radius:7px;padding:9px;max-width:100%}
 #ocf-central form select,#ocf-central form input:not([type=checkbox]){width:100%}
 #ocf-central fieldset{padding:10px 0;border:0;min-width:0}
 #ocf-central label{display:block;padding:5px 0}
 #ocf-central input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#116655}
 #ocf-central [data-msg]{color:#9d351e;white-space:pre-line}
 #ocf-central [data-list]{max-height:210px;overflow:auto}
 </style>
 <header><div><small>SIGEE · OPERAÇÕES EM CAMPO</small><h2 id="ocf-title">Equipes e competências</h2></div><button type="button" data-close>Fechar</button></header>
 <div class="body"><div class="bar"><label>NTE <select data-nte></select></label><button data-reload>Atualizar</button><button data-agenda>Agenda e distribuição</button><button data-devices>Dispositivos</button><button data-new>Nova equipe</button></div>
 <p role="alert" data-msg></p><div data-main></div></div>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),main=$('[data-main]'),nte=$('[data-nte]'),msg=$('[data-msg]');
 const user=()=>window.SIGEE_SESSION?.getUser();
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const options=obj=>Object.entries(obj).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('');
 const checks=(obj,name,selected)=>Object.entries(obj).map(([k,v])=>`<label><input type="checkbox" name="${name}" value="${esc(k)}" ${selected.includes(k)?'checked':''}> ${esc(v)}</label>`).join('');
 let data,people,master,seq=0,editing=false,busy=false;
 function reset(){
  seq++;busy=editing=false;agenda=data=people=null;main.replaceChildren();msg.textContent='';
 }
 function access(){
  if(dialog.open)dialog.close();
  reset();
  open.hidden=!['Master','Administrador'].includes(user()?.perfil);
 }
 function controls(){
  nte.disabled=busy||editing||!master;
  $('[data-agenda]').disabled=busy||editing||!data;
  $('[data-devices]').disabled=busy||editing||!data;
  $('[data-new]').disabled=busy||editing||!data;
  $('[data-reload]').disabled=busy||editing;
  main.inert=busy;
 }
 function render(){
  editing=false;controls();
  main.innerHTML=`<p>${data.equipes.filter(e=>e.ativa).length} equipe(s) ativa(s) · ${data.pessoas.length} técnico(s) elegível(is)</p><div class="cards"></div>`;
  if(!data.equipes.length)main.insertAdjacentHTML('beforeend','<p>Nenhuma equipe cadastrada neste NTE.</p>');
  for(const e of data.equipes){
   const card=document.createElement('article');
   card.innerHTML=`<small>${areas[e.area]} · ${e.ativa?'Ativa':'Inativa'}</small><h2>${esc(e.nome)}</h2>
    <p>Coordenação · ${esc(people[e.coordenador]||'Revisar vínculo')}</p>
    <p>${e.competencias.map(k=>skills[e.area][k]).join(' · ')}</p>
    <p>${e.membros.length} integrante(s) · revisão ${e.versao}</p>
    ${e.membros.some(id=>!people[id])?'<p>Há vínculos indisponíveis. Revise a equipe.</p>':''}
    <div class="bar"><button>${e.ativa?'Editar':'Revisar e reativar'}</button>${e.ativa?'<button data-off>Inativar</button>':''}</div>`;
   card.querySelector('button').onclick=()=>edit(e);
   if(e.ativa)card.querySelector('[data-off]').onclick=()=>{
    if(confirm('Inativar esta equipe e preservar seu histórico?'))request({...e,ativa:false});
   };
   $('.cards').append(card);
  }
 }
 async function request(payload=null){
  if(busy)return;
  const token=++seq;
  busy=true;
  if(!payload){data=null;main.replaceChildren();}
  controls();msg.textContent=payload?'Salvando…':'Consultando o NTE…';
  try{
   const {data:result,error}=await window.SIGEE_SUPABASE_CLIENT.rpc('sigee_ocf02',{p_nte:Number(nte.value),p_dados:payload});
   if(token!==seq)return;
   if(error)throw error;
   data=result;
   people=Object.fromEntries(data.pessoas.map(p=>[p.id,(p.nome||'Técnico')+' · '+p.id]));
   msg.textContent=payload?'Equipe atualizada.':'';
   render();
  }catch(err){
   if(token===seq)msg.textContent=err.code==='P0001'?err.message:'Não foi possível acessar as equipes. Verifique a conexão, a sessão e a instalação do SQL OCF-04.';
  }finally{if(token===seq){busy=false;controls();}}
 }
 function edit(e={area:'LEG',membros:[],competencias:[]}){
  editing=true;controls();msg.textContent='';
  main.innerHTML=`<form><h2>${e.id?'Revisar equipe':'Nova equipe'}</h2>
   <label>Nome da equipe<input name="nome" required minlength="2" maxlength="100" value="${esc(e.nome)}"></label>
   <label>Área de atuação<select name="area" ${e.id?'disabled':''}>${options(areas)}</select></label>
   <fieldset><legend>Competências da equipe</legend><div data-skills></div></fieldset>
   <fieldset><legend>Técnicos do NTE</legend><div data-list>${checks(people,'membros',e.membros)||'Não há técnicos elegíveis neste NTE.'}</div></fieldset>
   ${e.membros.some(id=>!people[id])?'<p>Ao salvar, os integrantes que perderam a elegibilidade serão desvinculados.</p>':''}
   <label>Coordenador entre os integrantes<select required name="coordenador"></select></label>
   <p>A coordenação é exclusiva desta equipe. O perfil do usuário permanece igual.</p>
   <div class="bar"><button type="button" data-back>Cancelar</button><button type="submit">${e.id&&!e.ativa?'Salvar e reativar':'Salvar equipe'}</button></div></form>`;
  const form=$('form'),f=form.elements;
  f.area.value=e.area;
  const updateSkills=()=>{ $('[data-skills]').innerHTML=checks(skills[f.area.value],'competencias',e.competencias); };
  f.area.onchange=updateSkills;updateSkills();
  function coordinator(value){
   const ids=new FormData(form).getAll('membros');
   f.coordenador.innerHTML='<option value="">Selecione</option>'+options(Object.fromEntries(ids.map(id=>[id,people[id]])));
   f.coordenador.value=ids.includes(value)?value:'';
  }
  coordinator(e.coordenador);
  $('[data-list]').onchange=()=>coordinator(f.coordenador.value);
  $('[data-back]').onclick=()=>{msg.textContent='';render();};
  form.onsubmit=ev=>{
   ev.preventDefault();
   const fd=new FormData(form),competencias=fd.getAll('competencias');
   if(!competencias.length){msg.textContent='Selecione pelo menos uma competência.';dialog.scrollTop=0;return;}
   dialog.scrollTop=0;
   request({id:e.id,versao:e.versao,area:f.area.value,nome:fd.get('nome').trim(),ativa:true,
    membros:fd.getAll('membros'),coordenador:fd.get('coordenador'),competencias});
  };
  dialog.scrollTop=0;f.nome.focus();
 }
 function date(v){return v?new Date(v).toLocaleString('pt-BR'):'—';}
 async function devices(p_dados=null){
  if(busy||!data)return;
  const token=++seq;
  editing=true;busy=true;controls();msg.textContent='Consultando dispositivos…';
  try{
   const {data:r,error}=await window.SIGEE_SUPABASE_CLIENT.rpc('sigee_ocf03_admin',{p_nte:Number(nte.value),p_dados});
   if(token!==seq)return;
   if(error)throw error;
   msg.textContent='';
   const teams=Object.fromEntries(data.equipes.map(e=>[e.id,e.nome]));
   const active=data.equipes.filter(e=>e.ativa);
   const eligible=Object.fromEntries(Object.entries(people).filter(([id])=>active.some(e=>e.membros.includes(id))));
   main.innerHTML=`<div class="bar"><h2>Dispositivos</h2><button data-return>Voltar às equipes</button></div>
    <div data-code role="status"></div>
    <form><label>Identificação do aparelho<input name="nome" required minlength="2" maxlength="80" placeholder="Ex. Tablet 01"></label>
    <label>Técnico autorizado<select name="tecnico" required><option value="">Selecione</option>${options(eligible)}</select></label>
    <fieldset><legend>Equipes autorizadas</legend><div data-groups></div></fieldset>
    <button type="submit">Gerar código temporário</button></form>
    <p>${r.lista.length} registro(s) · <button data-refresh>Atualizar lista</button></p><div class="cards"></div>`;
   const box=$('[data-code]');
   clearTimeout(expireCode);
   if(r.codigo){
    box.innerHTML=`<article><strong>Ativação · 10 minutos</strong><h2>${esc(r.codigo.match(/.{4}/g).join(' '))}</h2>Entregue o código somente ao técnico selecionado. Ele ficará visível até sair da tela ou expirar.</article>`;
    expireCode=setTimeout(()=>box.replaceChildren(),600000);
   }
   $('[data-return]').onclick=()=>{msg.textContent='';render();};
   $('[data-refresh]').onclick=()=>devices();
   const form=$('form'),sel=form.elements.tecnico;
   sel.onchange=()=>{ $('[data-groups]').innerHTML=checks(Object.fromEntries(active.filter(e=>e.membros.includes(sel.value)).map(e=>[e.id,e.nome+' · '+areas[e.area]])),'equipes',[])||'Selecione um técnico com equipe ativa.'; };
   sel.onchange();
   form.onsubmit=ev=>{
    ev.preventDefault();
    const fd=new FormData(form),equipes=fd.getAll('equipes');
    if(!equipes.length){msg.textContent='Marque ao menos uma equipe.';return;}
    devices({acao:'emitir',nome:fd.get('nome').trim(),tecnico:sel.value,equipes});
   };
   for(const d of r.lista){
    const article=document.createElement('article');
    article.innerHTML=`<small>${esc(d.estado)}</small><h2>${esc(d.nome)}</h2>
    <p>${esc(people[d.tecnico]||'Vínculo indisponível')}</p>
    <p>${esc(d.equipes.map(id=>teams[id]||'Equipe indisponível').join(' · '))}</p>
    <small>Registro ${esc(d.id)}</small>
    <p>${d.ativado?'Ativação · '+date(d.ativado):'Validade · '+date(d.validade)}<br>Último acesso · ${date(d.acesso)}<br>Sincronização · ${date(d.sincronizacao)}</p>`;
    if(!['Expirado','Revogado'].includes(d.estado)){
     const btn=document.createElement('button');btn.textContent='Revogar acesso';
     btn.onclick=()=>{if(confirm('Revogar este registro? Uma nova ativação exigirá outro código.'))devices({acao:'revogar',id:d.id});};
     article.append(btn);
    }
    $('.cards').append(article);
   }
  }catch(err){
   if(token===seq){
    if(!$('[data-return]'))render();
    msg.textContent=err.code==='P0001'?err.message:'Falha na gestão de dispositivos. Verifique a instalação OCF-04 e atualize a lista antes de repetir.';
   }
  }finally{if(token===seq){busy=false;controls();dialog.scrollTop=0;}}
 }
 let expireCode;
 $('[data-devices]').onclick=()=>devices();
 const types={...skills.LEG,...skills.EXT,IRR:'Acompanhamento de irregularidade'};
 const displayDate=d=>d?d.split('-').reverse().join('/'):'A definir';
 const resources={FOTO:'Fotografia',DOC:'Documento',GPS:'Localização'};
 let agenda;
 const sourceFor=a=>agenda.fontes.find(f=>f.origem===a.origem);
 const enabled=f=>f.tipo!=='INV'||f.modalidade==='IN_LOCO';
async function downloadEvidence(data){
 const bytes=Uint8Array.from(atob(data.arquivo),x=>x.charCodeAt(0));
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==data.resumo)throw Error('Falha de integridade');
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download='SIGEE-'+hash.slice(0,16)+(data.tipo==='FOTO'?'.jpg':'.pdf');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
 function showDelivery(r){
  const pane=document.createElement('article'),values=r.respostas;
  function line(key,value){
   const p=document.createElement('p'),name=document.createElement('strong');
   name.textContent=key;p.append(name,document.createElement('br'),String(value??'—'));p.style.whiteSpace='pre-wrap';pane.append(p);
  }
  const back=document.createElement('button');back.textContent='Voltar à agenda';back.onclick=showAgenda;pane.append(back);
  line('Entrega para conferência',(r.tipos||[r.tipo]).map(k=>types[k]).join(' + ')+' · '+date(r.enviado));
  line('Identificação do autor',r.autor);
  if(r.anexos?.length){
   line('Evidências da entrega',r.anexos.length+' registro(s)');
   for(const e of r.anexos){
    const g=e.localizacao;
    line(({GPS:'Localização',DOC:'Documento PDF',FOTO:'Foto'})[e.tipo]+' · '+e.titulo,
     [e.nota,date(e.criado),g?g.latitude+', '+g.longitude+' (± '+g.precisao+' m)':Math.ceil(e.bytes/1024)+' KiB','Autor · '+e.autor,'Aparelho · '+e.aparelho,'SHA-256 · '+e.resumo].filter(Boolean).join('\n'));
    if(g)continue;
    const btn=document.createElement('button');btn.textContent='Baixar '+(e.tipo==='FOTO'?'foto':'PDF');
    btn.onclick=async()=>{
     const token=seq;btn.disabled=true;
     try{
      const {data:download,error}=await window.SIGEE_SUPABASE_CLIENT.rpc('sigee_ocf07_admin',{p_nte:Number(nte.value),p_dados:{acao:'arquivo',id:r.tarefa,evidencia:e.id}});
      if(token!==seq||!btn.isConnected)return;
      if(error||download.resumo!==e.resumo)throw Error();
      await downloadEvidence(download);
     }catch{if(token===seq)msg.textContent='Não foi possível baixar ou validar esta evidência.';}
     finally{btn.disabled=false;}
    };
    pane.append(btn);
   }
  }
  if(!r.modelo)line('Atenção','A origem foi alterada. Confira as respostas pelos identificadores antes de prosseguir.');
  if(['SUS','INV'].includes(r.tipo)){
   const titles={data_visita:'Data da atividade',escola_localizada:'Escola localizada',desativacao_constatada:'Instituição desativada',responsavel_localizado:'Responsável localizado',acervo_localizado:'Acervo localizado',acervo_recuperado:'Acervo recuperado',contato_nome:'Nome do responsável',contato_telefone:'Telefone',contato_email:'E-mail',prazo_legalizacao:'Prazo para providências',contato_observacoes:'Observações do contato',evidencias:'Diligências e evidências',relatorio:'Relatório técnico'};
   const words={NAO:'Não',SIM:'Sim',PARCIALMENTE:'Parcialmente',COMPLETO:'Completo',INCOMPLETO:'Incompleto',NAO_ENTREGUE:'Não entregue',COM_AVARIA:'Com avaria'};
   for(const [key,label] of Object.entries(titles)){
    const val=values[key];if(val)line(label,['data_visita','prazo_legalizacao'].includes(key)?displayDate(val):['SIM','NAO'].includes(val)?words[val]:val);
   }
   if(values.documentos){
    line('Inventário in loco',Object.entries(values.totais).map(([k,v])=>k+' · '+v).join(' | '));
    for(const doc of values.documentos){
     if(doc.retirar){line(doc.descricao,'Retirada solicitada para conferência');continue;}
     line(doc.descricao+(doc.obrigatorio?' · Obrigatório':doc.id.startsWith('novo-')?' · Novo':''),[words[doc.condicao],doc.condicao==='NAO_ENTREGUE'?null:doc.tipo_acondicionamento+' · '+doc.quantidade_unidades,doc.observacao].filter(Boolean).join('\n'));
    }
    const questions=["1. O acervo recolhido estava devidamente organizado por ordem alfabética?", "2. Foram disponibilizados os prontuários dos alunos?", "3. Foram disponibilizados diários de classe?", "4. Foram disponibilizadas Atas de Resultados Finais?", "5. O estado de conservação do acervo estava satisfatório?", "6. Foi detectada alguma inconformidade ou observação relevante no acervo documental ou no processo de descredenciamento?"];
    questions.forEach((q,i)=>{const k='diagnostico_item_'+(i+1);line(q,[words[values[k]],values[k+'_detalhe']].filter(Boolean).join('\n'));});
   }
   main.replaceChildren(pane);return;
  }
  const translate=v=>String(v).replaceAll('_',' ');
  const names={data_visita:'Data da visita',cod_inep:'INEP/MEC',irregularidades:'Irregularidades',prazo_dias:'Prazo em dias',prazo_regularizacao:'Data limite',ciente_nome:'Representante',ciente_funcao:'Função',declaracao_ciencia:'Declaração de ciência',acordo_firmado:'Acordo',resultado_global:'Conclusão',relatorio_tecnico:'Relatório técnico'};
  for(const [k,label] of Object.entries(names)){
   const v=values[k];if(v)line(label,Array.isArray(v)?v.map(translate).join('\n'):k==='resultado_global'?translate(v):k.startsWith('data_')||k==='prazo_regularizacao'?displayDate(v):v);
  }
  for(const x of r.modelo?.itens||Object.keys(values.itens||{}).map(id=>({id}))){
   const y=values.itens[x.id];
   line([x.grupo,x.codigo||x.id,x.descricao].filter(Boolean).join(' · '),
   [translate(y.status),y.observacao&&'Observação · '+y.observacao,y.orientacao&&'Orientação · '+y.orientacao].filter(Boolean).join('\n'));
  }
  main.replaceChildren(pane);
 }
 async function schedule(p_dados=null){
  if(busy||!data)return;
  const token=++seq;
  editing=busy=true;controls();msg.textContent='Consultando atribuições…';
  try{
   const {data:r,error}=await window.SIGEE_SUPABASE_CLIENT.rpc('sigee_ocf07_admin',{p_nte:Number(nte.value),p_dados});
   if(token!==seq)return;
   if(error)throw error;
   msg.textContent='';
   if(p_dados?.acao==='entrega'){showDelivery(r);}else if(p_dados?.acao==='historico'){
    msg.textContent=r.map(x=>date(x.em)+' · v'+x.versao+' · '+x.evento+' · '+x.autor+(x.motivo?' · '+x.motivo:'')).join('\n')||'Sem eventos.';
   }else{agenda=r;showAgenda();}
  }catch(err){
   if(token===seq){
    if(!agenda)render();
    msg.textContent=err.code==='P0001'?err.message:'Confira a instalação da OCF-07 e atualize a agenda.';
    if(p_dados?.tipo==='FIS'&&err.code==='P0001'&&err.message.includes('Checklist incompleto')&&/^IRR-[0-9]+$/.test(p_dados.origem)){
     const prepare=document.createElement('button');prepare.textContent='Preparar requisitos pelo SIGEE';
     prepare.onclick=async()=>{
      if(!confirm('Solicitar ao módulo de Legalização os requisitos da irregularidade vinculada?'))return;
      prepare.disabled=true;main.inert=true;
      try{
       await window.SIGEE_LEGALIZACAO_SERVICE.garantirChecklistIrregularidade(p_dados.origem.slice(4));
       if(token===seq)msg.textContent='Preparação solicitada. Confirme novamente a distribuição para validar os itens.';
      }catch{if(token===seq)msg.textContent='Revise a parametrização da oferta e as permissões no módulo Legalização.';}
      finally{if(token===seq)main.inert=false;}
     };
     msg.append(document.createElement('br'),prepare);
    }
   }
  }finally{if(token===seq){busy=false;controls();dialog.scrollTop=0;}}
 }
 function showAgenda(){
  const active=agenda.tarefas.filter(a=>a.estado!=='CANCELADA');
  const pending=agenda.fontes.filter(f=>enabled(f)&&!active.some(a=>a.origem===f.origem||(f.acervo&&a.acervo===f.acervo)));
  const blocked=agenda.fontes.filter(f=>!enabled(f));
  main.innerHTML=`<div class="bar"><h2>Agenda e distribuição</h2><button data-return>Equipes</button><button data-refresh>Atualizar agenda</button></div>
   <p>${pending.length} disponíveis · ${active.filter(a=>!a.enviado&&a.vigente).length} vigentes · ${active.filter(a=>a.enviado).length} em conferência · ${active.filter(a=>!a.enviado&&a.vigente&&a.prazo<agenda.hoje).length} em atraso · ${active.filter(a=>!a.vigente).length} para revisão</p>
   <form><label>Procedimento de origem<select name="origem" required><option value="">Selecione uma atividade</option>
   ${pending.map(f=>`<option value="${esc(f.origem)}">${esc(f.escola)} · ${types[f.tipo]} · ${esc(f.origem)} · ${displayDate(f.dia)}</option>`).join('')}</select></label>
   <button type="submit">Distribuir atividade</button></form>
   ${blocked.length?`<details><summary>Inventários sem liberação móvel (${blocked.length})</summary>${blocked.map(f=>`<p>${esc(f.escola)} · ${f.modalidade==='INTERNO'?'Interno (NTE)':'Modalidade pendente'}</p>`).join('')}</details>`:''}
   <p>Altere a data das inspeções regulatórias e das visitas de Extintas no procedimento de origem. Depois, revise a distribuição.</p><div class="cards"></div>`;
  $('[data-return]').onclick=()=>{agenda=null;msg.textContent='';render();};
  $('[data-refresh]').onclick=()=>schedule();
  $('form').onsubmit=ev=>{ev.preventDefault();assign(agenda.fontes.find(f=>f.origem===ev.target.elements.origem.value));};
  for(const a of agenda.tarefas){
   const f=sourceFor(a),card=document.createElement('article'),cancelled=a.estado==='CANCELADA';
   const status=a.enviado?'Em conferência':cancelled?'Cancelada':!a.vigente?'Revisar vínculo':a.rascunho?'Rascunho':a.estado==='INICIADA'?'Em execução':'Atribuída';
   card.innerHTML=`<small>${status} · ${esc(a.origem)} · v${a.versao}</small><h2>${esc(f?.escola||'Origem indisponível')}</h2>
   <p>${a.tipos.map(t=>types[t]).join(' + ')}</p>
   <p>${displayDate(a.dia)} · Prazo ${displayDate(a.prazo)} ${!a.enviado&&!cancelled&&a.vigente&&a.prazo<agenda.hoje?'· Em atraso':''}</p>
   <p>${esc(data.equipes.find(e=>e.id===a.equipe)?.nome)} · ${esc(people[a.principal]||'Revisar responsável')}</p>
   <p>Recebimentos · ${a.recebidos} de ${a.membros.length}</p><div class="bar"></div>`;
   const action=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;card.querySelector('.bar').append(b);};
   action('Histórico',()=>schedule({acao:'historico',id:a.id}));
   if(a.enviado)action('Ver entrega',()=>schedule({acao:'entrega',id:a.id}));
   else if(!cancelled){
    if(f&&enabled(f))action('Revisar e redistribuir',()=>assign(f,a));
    action('Cancelar atribuição',()=>{
     const motivo=prompt('Justifique o cancelamento da atribuição. O procedimento de origem será preservado.');
     if(motivo?.trim())schedule({acao:'cancelar',id:a.id,versao:a.versao,motivo});
    });
   }
   $('.cards').append(card);
  }
 }
 function assign(f,a={}){
  msg.textContent='';dialog.scrollTop=0;
  const combos=agenda.fontes.filter(i=>f.tipo==='SUS'&&i.tipo==='INV'&&enabled(i)&&i.dia===f.dia&&i.referencia.split('/')[0]===f.referencia.split('/')[0]);
  main.innerHTML=`<form><h2>${esc(f.escola)}</h2><p>${types[f.tipo]} · ${esc(f.origem)}${f.tipo==='INV'?' · In loco':''}</p>
   ${f.tipo==='IRR'?'<label>Atividade<select name="tipo" required><option value="">Selecione</option><option value="FIS">Fiscalização</option><option value="ORI">Visita de orientação</option></select></label>':''}
   ${f.tipo==='SUS'?`<label>Escopo<select name="acervo"><option value="">Apenas visita</option>${combos.map(i=>`<option value="${esc(i.acervo)}">Visita + inventário in loco · ${esc(i.origem)}</option>`).join('')}</select></label><p>Somente inventários in loco da mesma escola e data são elegíveis.</p>`:''}
   <label>Data programada<input name="dia" type="date" required value="${f.dia||a.dia||''}" ${f.dia?'readonly':''}></label>
   <label>Prazo de execução<input name="prazo" type="date" required value="${a.prazo||f.dia||''}"></label>
   <label>Endereço<input name="local_visita" required maxlength="300" value="${esc(a.local_visita||f.endereco)}"></label>
   <label>Equipe<select name="equipe" required></select></label>
   <label>Destinatários<select name="modo">${options({IND:'Um técnico',GRUPO:'Técnicos selecionados',EQUIPE:'Equipe inteira'})}</select></label>
   <div data-members></div><label>Responsável principal<select required name="principal"></select></label>
   <fieldset><legend>Recursos autorizados para a execução</legend>${checks(resources,'recursos',a.recursos||[])}</fieldset>
   <label>Orientações<textarea name="orientacoes" rows="3" maxlength="1500" style="display:block;width:100%;border:1px solid #9ab2cb">${esc(a.orientacoes)}</textarea></label>
   ${a.id?'<label>Justificativa da revisão<input name="motivo" required maxlength="500"></label>':''}
   <div class="bar"><button type="button" data-back>Voltar</button><button type="submit">Confirmar distribuição</button></div></form>`;
  const form=$('form'),x=form.elements;
  if(x.tipo)x.tipo.value=a.tipos?.[0]||'';
  if(x.acervo&&combos.some(i=>i.acervo===a.acervo))x.acervo.value=a.acervo;
  x.modo.value=a.modo||'IND';
  function members(){
   const group=data.equipes.find(e=>e.id===x.equipe.value);
   const names=Object.fromEntries((group?.membros||[]).filter(id=>people[id]).map(id=>[id,people[id]]));
   const list=$('[data-members]');
   list.innerHTML=x.modo.value==='GRUPO'?checks(names,'membros',a.membros||[]):'';
   const principal=()=>{
    const ids=x.modo.value==='GRUPO'?new FormData(form).getAll('membros'):Object.keys(names);
    const old=x.principal.value||a.principal;
    x.principal.innerHTML='<option value="">Selecione</option>'+options(Object.fromEntries(ids.map(id=>[id,names[id]])));
    if(ids.includes(old))x.principal.value=old;
   };
   list.onchange=principal;principal();
  }
  function teams(){
   const available=data.equipes.filter(e=>e.ativa&&e.competencias.includes(x.tipo?.value||f.tipo)&&(!x.acervo?.value||e.competencias.includes('INV')));
   x.equipe.innerHTML='<option value="">Selecione uma equipe habilitada</option>'+options(Object.fromEntries(available.map(e=>[e.id,e.nome])));
   if(available.some(e=>e.id===a.equipe))x.equipe.value=a.equipe;
   members();
  }
  if(x.tipo)x.tipo.onchange=teams;
  if(x.acervo)x.acervo.onchange=teams;
  x.modo.onchange=x.equipe.onchange=members;teams();
  $('[data-back]').onclick=()=>{msg.textContent='';showAgenda();};
  form.onsubmit=ev=>{
   ev.preventDefault();const fd=new FormData(form),d=Object.fromEntries(fd);
   d.membros=d.modo==='IND'?[d.principal]:d.modo==='GRUPO'?fd.getAll('membros'):data.equipes.find(e=>e.id===d.equipe).membros;
   d.recursos=fd.getAll('recursos');d.ref_inv=combos.find(i=>i.acervo===d.acervo)?.referencia;
   schedule({...d,id:a.id,versao:a.versao,origem:f.origem,referencia:f.referencia,acao:a.id?'alterar':'criar'});
  };
 }
 $('[data-agenda]').onclick=()=>schedule();
 open.onclick=()=>{
  const u=user();master=u?.perfil==='Master';
  const n=Number(u?.nte_id);
  nte.replaceChildren();
  for(let i=1;i<=27;i++)if(master||n===i)nte.add(new Option(String(i).padStart(2,'0'),i));
  if(n>=1&&n<=27)nte.value=String(n);
  dialog.showModal();request();
 };
 nte.onchange=$('[data-reload]').onclick=()=>request();
 $('[data-new]').onclick=()=>edit();
 $('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',reset);
 document.addEventListener('sigee:usuario-logado',access);
 document.addEventListener('sigee:usuario-deslogado',()=>{dialog.close();reset();open.hidden=true;});
 window.SIGEE_SUPABASE_CLIENT?.auth?.onAuthStateChange?.(event=>{
  if(event==='SIGNED_OUT'){dialog.close();reset();open.hidden=true;}
 });
 access();
})();

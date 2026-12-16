// SIGEE Campo • OCF-03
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
 <div class="body"><div class="bar"><label>NTE <select data-nte></select></label><button data-reload>Atualizar</button><button data-devices>Dispositivos</button><button data-new>Nova equipe</button></div>
 <p role="alert" data-msg></p><div data-main></div></div>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),main=$('[data-main]'),nte=$('[data-nte]'),msg=$('[data-msg]');
 const user=()=>window.SIGEE_SESSION?.getUser();
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const options=obj=>Object.entries(obj).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('');
 const checks=(obj,name,selected)=>Object.entries(obj).map(([k,v])=>`<label><input type="checkbox" name="${name}" value="${esc(k)}" ${selected.includes(k)?'checked':''}> ${esc(v)}</label>`).join('');
 let data,people,master,seq=0,editing=false,busy=false;
 function reset(){
  seq++;busy=editing=false;data=people=null;main.replaceChildren();msg.textContent='';
 }
 function access(){
  if(dialog.open)dialog.close();
  reset();
  open.hidden=!['Master','Administrador'].includes(user()?.perfil);
 }
 function controls(){
  nte.disabled=busy||editing||!master;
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
   if(token===seq)msg.textContent=err.code==='P0001'?err.message:'Não foi possível acessar as equipes. Verifique a conexão, a sessão e a instalação do SQL OCF-03.';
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
    msg.textContent=err.code==='P0001'?err.message:'Falha na gestão de dispositivos. Verifique a instalação OCF-03 e atualize a lista antes de repetir.';
   }
  }finally{if(token===seq){busy=false;controls();dialog.scrollTop=0;}}
 }
 let expireCode;
 $('[data-devices]').onclick=()=>devices();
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

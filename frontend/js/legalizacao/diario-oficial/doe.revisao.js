// RC75.2 · ações explícitas de conferência e cadastro
window.SIGEE_DOE_REVISAO=function({esc,podeGerirDoe,abrirConferenciaAto,abrirEdicaoCadastro,ensureModal,carregarAtosImportados}){
 const svc=()=>window.SIGEE_LEGALIZACAO_SERVICE;
 const campos={escola_nome:'Instituição',municipio:'Município',nte_numero:'NTE',cnpj_extraido:'CNPJ publicado',
 endereco_extraido:'Endereço',ato:'Espécie',numero_publicacao:'Número do ato',tipo_ato:'Tipo regulatório',
 numero_processo:'Processo',data_publicacao:'Publicação',vigencia_inicio:'Início da vigência',vigencia_fim:'Fim da vigência'};
 let retorno=null;
 const ativo=x=>podeGerirDoe()&&!x.confirmado_em&&['AMBIGUO','PENDENTE_CONFERENCIA','IDENTIFICADO'].includes(x.status_match);
 const num=v=>String(v||'').replace(/\D/g,'');
 function revisar(x,c){
   if(!ativo(x)||!x.detalhe?.includes('[DOCUMENTO RC74]'))return;
   const original=x._original||x,d=document.createElement('dialog');
   d.style.cssText='width:min(940px,95vw);max-height:90vh;overflow:auto;border:1px solid #cad6df;border-radius:14px;color:#163653;padding:20px;font:14px/1.5 system-ui;margin:auto';
   const norm=v=>String(v??'').trim()||null;
   const t=window.SIGEE_DOE_TERRITORIO.resolver(x.municipio);
   const sugeridos={};
   if(!t.revisar&&t.nte){if(norm(t.municipio)!==norm(x.municipio))sugeridos.municipio=t.municipio;if(Number(x.nte_numero)!==t.nte)sugeridos.nte_numero=t.nte;}
   if(c&&norm(c.nome_instituicao)&&norm(c.nome_instituicao)!==norm(x.escola_nome))sugeridos.escola_nome=c.nome_instituicao;
   const foco=new Set(Object.keys(sugeridos));
   if(!x.numero_processo)foco.add('numero_processo');
   const linhas=Object.entries(campos).map(([k,label])=>{
     const type=k.startsWith('vigencia_')||k==='data_publicacao'?'date':k==='nte_numero'?'number':'text';
     return '<tr data-campo="'+k+'" '+(foco.has(k)?'':'hidden')+'><th scope="row">'+label+'</th><td>'+esc(original[k]??'—')+'</td><td><input aria-label="'+label+'" type="'+type+'" name="'+k+'" value="'+esc(sugeridos[k]??x[k]??'')+'" '+(k==='municipio'?'list="doe-cidades"':'')+' style="padding:7px;width:100%;border:1px solid #b9ccda;border-radius:5px"></td></tr>';
   }).join('');
   d.innerHTML='<form><h2 style="font-weight:700;font-size:19px">Revisar divergência documental</h2><p>Confira apenas as divergências sugeridas. A revisão não confirma o ato.</p><button type="button" data-todos class="leg-btn">Mostrar todos os campos</button>'+
    (c?'<p><b>Cadastro selecionado</b> '+esc(c.nome_instituicao)+' · INEP '+esc(c.cod_inep||'—')+' · CNPJ '+esc(c.cnpj||'—')+'</p>':'')+
    '<details><summary>Ver evidência do DOE</summary><div style="white-space:pre-wrap">'+esc(x.detalhe)+'</div></details>'+
    '<table style="width:100%;text-align:left;table-layout:fixed;margin:12px 0;overflow-wrap:anywhere"><thead><tr><th style="width:20%">Campo</th><th>Original</th><th>Revisado</th></tr></thead><tbody>'+linhas+'</tbody></table>'+
    '<datalist id="doe-cidades">'+(window.SIGEE_TERRITORIOS_MUNICIPIOS||[]).map(t=>'<option value="'+esc(t.municipio)+'"></option>').join('')+'</datalist>'+
    '<label>Justificativa obrigatória<textarea name="motivo" required minlength="10" style="display:block;width:100%;border:1px solid #b9ccda;padding:8px"></textarea></label>'+
    '<label>Referência comprobatória · informe página e INEP para denominação divergente<input name="prova" required minlength="5" style="display:block;width:100%;border:1px solid #b9ccda;padding:8px"></label>'+
    '<p role="alert" style="color:#922b21"></p><footer style="display:flex;justify-content:end;gap:10px;margin-top:14px"><button class="leg-btn" type="button">Cancelar</button><button class="leg-btn primary" type="submit">' +(c?'Salvar revisão e vincular':'Salvar revisão sem confirmar')+'</button></footer></form>';
   document.body.append(d);d.onclose=()=>d.remove();
   const f=d.querySelector('form'),b=f.querySelector('[type=submit]');
   f.querySelector('footer [type=button]').onclick=()=>d.close();
   f.querySelector('[data-todos]').onclick=()=>{const rows=[...f.querySelectorAll('[data-campo]')];const abrir=rows.some(r=>r.hidden);rows.forEach(r=>r.hidden=!abrir&&!foco.has(r.dataset.campo));f.querySelector('[data-todos]').textContent=abrir?'Mostrar apenas divergências':'Mostrar todos os campos';};
   f.prova.value=['DOE '+(x.data_publicacao||''),'página '+(x.linha_origem||'não identificada'),[x.ato,x.numero_publicacao].filter(Boolean).join(' '),c?.cod_inep?'INEP '+c.cod_inep:''].filter(Boolean).join(' · ');
   f.motivo.value='Conferência documental e regularização dos campos selecionados.';
   if(c&& (sugeridos.escola_nome|| (x.cnpj_extraido&&num(x.cnpj_extraido)!==num(c.cnpj)&&num(x.cnpj_extraido)!==num(c.cnpj_mantenedora))))f.motivo.value='';
   f.municipio.onchange=()=>{
     const t=window.SIGEE_DOE_TERRITORIO.resolver(f.municipio.value);
     if(!t.revisar){f.municipio.value=t.municipio;f.nte_numero.value=t.nte||'';}
   };
   f.onsubmit=async ev=>{
     ev.preventDefault();b.disabled=true;
     const values=Object.fromEntries(Object.keys(campos).map(k=>[k,f.elements[k].value.trim()||null]));
     if(values.nte_numero)values.nte_numero=Number(values.nte_numero);
     for(const k of Object.keys(values))if(norm(values[k])===norm(x[k]))delete values[k];
     if(!Object.keys(values).length&&!/Conferir grafias municipais divergentes|REVISÃO TERRITORIAL/.test(x.detalhe||'')){d.querySelector('[role=alert]').textContent='Nenhuma alteração necessária. Retorne à conferência.';b.disabled=false;return;}
     try{
       await svc().revisarDoe(x,values,f.motivo.value.trim(),f.prova.value.trim());
       if(c&&(c.instituicao_id||c.prontuario_id||c.escola_id)){
         try{await svc().vincularAtoImportado(x.id,{instituicao_id:c.instituicao_id||c.prontuario_id||null,escola_id:c.escola_id||null});}
         catch(e){alert('Revisão salva. Vínculo ainda pendente: '+(e.message||e));}
       }
       d.close();await abrirConferenciaAto(x.id);await carregarAtosImportados();
     }catch(e){d.querySelector('[role=alert]').textContent=e.message||String(e);b.disabled=false;}
   };
   d.showModal();
 }
 async function editar(m,x,c){
   if(!ativo(x)||retorno)return;
   const iid=c.instituicao_id||c.prontuario_id;
   try{
     if(!iid&&!c.escola_id)throw new Error('Localize uma instituição primeiro.');
     if(!iid&&!confirm('Abrir ou habilitar o prontuário da escola selecionada?'))return;
     const p=iid?await svc().obterProntuario(iid):await svc().obterProntuarioPorEscola(c.escola_id);
     if(m._doe!==x||m.classList.contains('hidden'))return;
     retorno={m,x,iid:p.instituicao.id};
     m.classList.add('hidden');await abrirEdicaoCadastro(p);
   }catch(e){retorno=null;m.classList.remove('hidden');alert(e.message||e);}
 }
 function cancelar(){if(retorno){retorno.m.classList.remove('hidden');retorno=null;}}
 async function mostrar(box,x,c){
   box.textContent=[c.nome_instituicao,'INEP '+(c.cod_inep||'—'),'CNPJ institucional '+(c.cnpj||'—'),'CNPJ da mantenedora '+(c.cnpj_mantenedora||'—')].join(' · ');
   try{await svc().validarDocumentoDoe(x,c);box.append(' · Dados compatíveis.');}
   catch(e){box.append(' · '+(e.message||e));}
 }
 async function salvo(id,payload){
   if(!retorno||String(retorno.iid)!==String(id))return false;
   const {x,m}=retorno,inst=await svc().cadastroConferenciaDoe(id);
   if(('cnpj' in payload&&num(inst.cnpj)!==num(payload.cnpj))||
      ('mantenedora_cnpj' in payload&&num(inst.cnpj_mantenedora)!==num(payload.mantenedora_cnpj))||
      String(inst.nome_instituicao).trim()!==payload.nome_instituicao.trim()||
      ('cod_inep' in payload&&num(inst.cod_inep)!==num(payload.cod_inep)))
     throw new Error('A releitura diverge dos dados enviados. Verifique instituição e mantenedora.');
   ensureModal().classList.add('hidden');retorno=null;
   await abrirConferenciaAto(x.id);
   const atual=m._doe;
   if(Number(atual.instituicao_id)!==Number(id)){
     const box=document.createElement('div');m.querySelector('[data-doe-cadastro]').append(box);
     await mostrar(box,atual,inst);
     const b=document.createElement('button');b.type='button';b.className='leg-btn mini';b.textContent='Vincular cadastro revisado';
     b.onclick=async()=>{try{await svc().vincularAtoImportado(x.id,{instituicao_id:id});await abrirConferenciaAto(x.id);}catch(e){alert(e.message||e);}};
     box.append(b);
   }
   return true;
 }
 async function montar(m,x){
   const local=m.querySelector('[data-doe-cadastro]'),b=m.querySelector('[data-doe-revisar]'),e=m.querySelector('[data-doe-editar]');
   local.replaceChildren();m._doe=x;
   b.hidden=!ativo(x)||!x.detalhe?.includes('[DOCUMENTO RC74]');e.hidden=!ativo(x)||!(x.instituicao_id||x.escola_id);
   b.onclick=()=>revisar(x);e.onclick=()=>editar(m,x,x);
   if(x._historico?.length){
     const h=document.createElement('details');
     h.innerHTML='<summary>Histórico de revisão ('+x._historico.length+')</summary>'+x._historico.map(r=>
      '<p><b>'+esc(new Date(r.registrado_em).toLocaleString('pt-BR'))+' · Usuário '+esc(r.autor)+'</b><br>'+esc(r.motivo)+' · '+esc(r.prova)+'</p>'+
      Object.entries(campos).filter(([k])=>r.anteriores[k]!==r.novos[k]).map(([k,v])=>'<div>'+v+' · '+esc(r.anteriores[k]??'—')+' → '+esc(r.novos[k]??'—')+'</div>').join('')).join('');
     local.append(h);
   }
   if(ativo(x)&&x.instituicao_id){
     const box=document.createElement('div');local.append(box);
     try{await mostrar(box,x,await svc().cadastroConferenciaDoe(x.instituicao_id));}
     catch(err){box.textContent=err.message||err;}
   }
 }
 return {montar,editar,revisar,cancelar,salvo};
};

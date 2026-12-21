/* SIGEE RC75.1 — extração modular, contrato interno. */
(function(window){'use strict';
window.SIGEE_DOE_PERSISTENCIA_FACTORY=function({assertAccess,invalidarCaches,clean,client,currentUserId,digits,habilitarProntuario,oneScoped,podeGerirDoe,scoped,sec,upper}){
async function listarBaseIdentificacaoDoe(){
  assertAccess();if(!podeGerirDoe())throw new Error('A identificação automática do Diário Oficial é autorizada apenas para os perfis Master e SEC.');
  const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');
  const carregar=async(tabela,campos,filtroNovas=false)=>{const out=[];for(let ini=0;ini<10000;ini+=1000){let q=c.from(tabela).select(campos).order('nome_instituicao',{ascending:true}).range(ini,ini+999);if(filtroNovas)q=q.is('escola_id',null);if(!podeGerirDoe())q=scoped(q);const {data,error}=await q;if(error)throw error;out.push(...(data||[]));if((data||[]).length<1000)break;}return out;};
  const [catalogo,novas]=await Promise.all([
    carregar('legalizacao_catalogo_v','prontuario_id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,tipo_cadastro,rede'),
    carregar('legalizacao_instituicoes','id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,tipo_cadastro,rede',true)
  ]);
  const mapa=new Map();
  const add=x=>{const iid=Number(x.id||x.prontuario_id)||null,eid=Number(x.escola_id)||null,k=iid?`I:${iid}`:(eid?`E:${eid}`:`N:${upper(x.nome_instituicao)}:${upper(x.municipio)}`);if(!mapa.has(k))mapa.set(k,{...x,id:iid,prontuario_id:iid,escola_id:eid,mantenedora_cnpjs:[]});};
  catalogo.forEach(add);novas.forEach(add);
  const vinculados=[...mapa.values()].filter(x=>Number(x.escola_id)),escolaIds=[...new Set(vinculados.map(x=>Number(x.escola_id)).filter(Boolean))],mestres=new Map();
  for(let i=0;i<escolaIds.length;i+=300){const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id').in('id',escolaIds.slice(i,i+300));if(error)throw error;for(const e of data||[])mestres.set(Number(e.id),e);}
  for(const x of vinculados){const e=mestres.get(Number(x.escola_id));if(!e)continue;x.nome_instituicao=e.nome_escola||e.nome||x.nome_instituicao;x.cod_inep=x.cod_inep||clean(e.cod_mec);x.municipio=clean(e.municipio)||x.municipio;x.nte_id=e.nte_id??x.nte_id;x._identidade_canonica='CADASTRO_MESTRE';}
  const porInstituicao=new Map([...mapa.values()].filter(x=>Number(x.prontuario_id)).map(x=>[Number(x.prontuario_id),x])),ids=[...porInstituicao.keys()];
  for(let i=0;i<ids.length;i+=300){const {data,error}=await c.from('legalizacao_mantenedoras').select('instituicao_id,cnpj,razao_social').in('instituicao_id',ids.slice(i,i+300));if(error)throw error;for(const m of data||[]){const alvo=porInstituicao.get(Number(m.instituicao_id));if(alvo&&digits(m.cnpj,14))alvo.mantenedora_cnpjs.push(digits(m.cnpj,14));}}
  return [...mapa.values()];
}
function diagnosticoServiceDoe303(etapa,valor,extra={}){try{const texto=String(valor?.detalhe||'');const alvo=String(valor?.numero_publicacao||valor?.numero_ato||'').replace(/\s/g,'').startsWith('303')||/\b303\s*\/\s*2026\b/i.test(texto);if(!alvo)return;const rec={etapa,tamanho:texto.length,temArt4:/Art\.?\s*4[º°o]?/i.test(texto),temContinuacao26:/Resolu[cç][aã]o\s+CEE\s+(?:n[º°o]?\.?\s*)?0?26\s*\/\s*2016/i.test(texto),final:texto.slice(-700),...extra};window.SIGEE_DOE_DIAGNOSTICO_303=window.SIGEE_DOE_DIAGNOSTICO_303||[];window.SIGEE_DOE_DIAGNOSTICO_303.push(rec);console.group(`[SIGEE DOE RC19 SERVICE] 303/2026 · ${etapa}`);console.table({tamanho:rec.tamanho,temArt4:rec.temArt4,temContinuacao26:rec.temContinuacao26});console.log(rec.final);console.log(rec);console.groupEnd();}catch(e){console.warn('[SIGEE DOE RC19 SERVICE] falha no diagnóstico',e);}}
async function importarAtosLote(rows=[]){
  assertAccess();if(!podeGerirDoe())throw new Error('A importação de atos é autorizada apenas para os perfis Master e SEC.');
  if(!Array.isArray(rows)||!rows.length)return[];for(const r of rows)diagnosticoServiceDoe303('04B_ENTRADA_SERVICE',r,{status:r.status_match});
  if(rows.length>200)throw new Error('Cada lote pode conter no máximo 200 registros.');
  const c=client();
  // Não reusar IDs do histórico. O gatilho serializa reimportações concorrentes.
  const gravados=[];
  for(const row of rows){
    const {data,error}=await c.from('legalizacao_atos_importacao').insert(row)
      .select('id,status_match,escola_id,instituicao_id').maybeSingle();
    if(error)throw error;
    if(data)gravados.push(data);
    else gravados.push({status_match:'PRESERVADO'});
  }
  invalidarCaches();return gravados;
}
function ehReferenciaNormativaImportada(r){
  const especie=upper(r?.ato),n=normalizarChaveDoe([r?.detalhe,r?.tipo_ato].filter(Boolean).join(' '));
  if(!['RESOLUCAO','PARECER'].includes(especie))return false;
  const comando=/\b(RESOLVE|DEFERIR|INDEFERIR|CREDENCIAR|RECREDENCIAR|AUTORIZAR|RENOVAR|DESCREDENCIAR|HOMOLOGAR|APROVAR)\b/.test(n);
  if(comando)return false;
  // Fragmentos como “Resolução CEE nº 26/2016, solicitando credenciamento...”
  // são referências/fundamentação do processo, não uma concessão à instituição.
  return /\b(SOLICITANDO|NOS TERMOS|CONFORME|COM BASE|ATRIBUICOES|DISPOSTO|REFERIDA|REGIDA)\b/.test(n);
}
async function listarAtosImportados(status=''){
  assertAccess();if(!podeGerirDoe())throw new Error('A conferência de importações é autorizada apenas para os perfis Master e SEC.');
  // RC57 — abrir a fila do DOE não executa saneamento específico de instituição/ato.
  // A tela de consulta deve refletir o banco, não modificá-lo silenciosamente.
  const c=client(),campos='id,lote_id,arquivo_origem,linha_origem,nte_numero,municipio,escola_nome,ato,tipo_ato,numero_publicacao,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,status_match,escola_id,instituicao_id,cnpj_extraido,detalhe,endereco_extraido,created_at,confirmado_em,confirmado_por_id',st=upper(status);
  const pagina=500,maxPaginas=12,acumulado=[];let offset=0;
  for(let p=0;p<maxPaginas;p++){
    let q=c.from('legalizacao_atos_importacao').select(campos).order('id',{ascending:false});
    if(st==='ATIVAS')q=q.in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']);else if(st)q=q.eq('status_match',st);
    const {data,error}=await q.range(offset,offset+pagina-1);if(error)throw error;const lote=data||[];if(!lote.length)break;acumulado.push(...lote);
    if(lote.length<pagina)break;offset+=pagina;
  }
  return st?acumulado:acumulado.filter(x=>!['REJEITADO','DUPLICADO'].includes(upper(x.status_match)));
}
async function obterAtoImportado(importacaoId){assertAccess();if(!podeGerirDoe())throw new Error('A conferência de importações é autorizada apenas para os perfis Master e SEC.');const id=Number(importacaoId);if(!id)throw new Error('Publicação inválida.');const c=client(),{data,error}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).maybeSingle();if(error)throw error;if(!data)throw new Error('Publicação importada não encontrada.');diagnosticoServiceDoe303('06B_OBTER_ATO_IMPORTADO',data,{id:data.id,status:data.status_match});return data;}
async function consolidarPassivoHistoricoDoe(){
  assertAccess();if(!podeGerirDoe())throw new Error('Sem permissão.');
  const lista=await listarAtosImportados();
  return {analisados:lista.length,consolidados:0,modo:'SOMENTE_LEITURA'};
}
async function resumoImportacaoAtos(){assertAccess();if(!podeGerirDoe())return null;const c=client(),contar=async status=>{let q=c.from('legalizacao_atos_importacao').select('id',{count:'exact',head:true});if(status)q=q.eq('status_match',status);const {count,error}=await q;if(error)throw error;return Number(count||0);};const [total,identificados,pendentes,ambiguos,confirmados,duplicados,rejeitados]=await Promise.all([contar(),contar('IDENTIFICADO'),contar('PENDENTE_CONFERENCIA'),contar('AMBIGUO'),contar('CONFIRMADO'),contar('DUPLICADO'),contar('REJEITADO')]);return{total,identificados,pendentes,ambiguos,confirmados,duplicados,rejeitados};}
function limparAjustesAtoImportado(ajustes={}){const permitidos=['ato','tipo_ato','numero_publicacao','numero_processo','data_publicacao','vigencia_inicio','vigencia_fim','escola_nome'];const out={};for(const k of permitidos){if(!Object.prototype.hasOwnProperty.call(ajustes,k))continue;out[k]=clean(ajustes[k]);}return out;}
function normalizarChaveDoe(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
async function validarDocumentoDoe(r,inst){
  if(!inst?.id)throw new Error('Vincule uma instituição antes de confirmar o ato.');
  if(/\[BLOQUEIO RC74\]|Conferir grafias municipais divergentes/.test(r.detalhe))throw new Error('Divergência documental. Encaminhe para revisão antes de confirmar.');
  if(normalizarChaveDoe(r.escola_nome)!==normalizarChaveDoe(inst.nome_instituicao)||
    (r.municipio&&normalizarChaveDoe(r.municipio)!==normalizarChaveDoe(inst.municipio))||
    (r.nte_numero&&inst.nte_id&&Number(r.nte_numero)!==Number(inst.nte_id)))
    throw new Error('Instituição, município ou NTE divergente da publicação.');
  if(r.cnpj_extraido&&digits(r.cnpj_extraido)!==digits(inst.cnpj)){
    const {data,error}=await client().from('legalizacao_mantenedoras').select('cnpj').eq('instituicao_id',inst.id);
    if(error)throw error;
    if(!(data||[]).some(m=>digits(m.cnpj)===digits(r.cnpj_extraido)))throw new Error('CNPJ sem correspondência na instituição ou mantenedora.');
  }
  if(/EXTINCAO/.test(r.tipo_ato)&&r.vigencia_fim)throw new Error('Extinção não admite vencimento.');
}
async function localizarInstituicoesParaVinculoAto(filtros={}){
  assertAccess();if(!podeGerirDoe())throw new Error('A localização de instituições para atos do DOE é autorizada apenas para os perfis Master e SEC.');
  const tipo=upper(filtros.tipo||'NOME'),valor=clean(filtros.valor),municipio=normalizarChaveDoe(filtros.municipio||'');if(!valor)throw new Error('Informe um valor para pesquisa.');
  const alvo=tipo==='CNPJ'?digits(valor,14):(tipo==='INEP'||tipo==='SEC'?digits(valor,30):normalizarChaveDoe(valor));
  const base=tipo==='NOME'?await listarBaseIdentificacaoDoe():[],out=[],seen=new Set(),c=client();
  const add=x=>{const iid=Number(x.prontuario_id||x.instituicao_id||((x._origem_vinculo||x.origem)==='CADASTRO_MESTRE'?null:x.id))||null,eid=Number(x.escola_id||((x._origem_vinculo||x.origem)==='CADASTRO_MESTRE'?x.id:null))||null,inep=digits(x.cod_inep||x.cod_mec,30),sec=digits(x.cod_sec,30),cnpj=digits(x.cnpj,14),k=inep?`MEC:${inep}`:(sec?`SEC:${sec}`:(cnpj?`CNPJ:${cnpj}`:(eid?`E:${eid}`:(iid?`I:${iid}`:null))));if(!k||seen.has(k))return;seen.add(k);out.push({instituicao_id:iid,prontuario_id:iid,escola_id:eid,nome_instituicao:x.nome_instituicao||x.nome_escola||x.nome||null,municipio:x.municipio||null,nte_id:x.nte_id||null,cod_inep:x.cod_inep||x.cod_mec||null,cod_sec:x.cod_sec||null,cnpj:x.cnpj||null,cnpj_mantenedora:(x.mantenedora_cnpjs||[])[0]||x.cnpj_mantenedora||null,origem:x.origem||x._origem_vinculo||null});};
  // DOE precisa localizar também instituições extintas, paralisadas e ainda sem prontuário de Legalização.
  // Por isso os identificadores oficiais consultam primeiro as tabelas cadastrais diretamente, sem filtro de situação.
  if(tipo==='INEP'){
    // Prioriza o cadastro regulatório atual, inclusive quando o nome no DOE é histórico.
    for(const v of [valor,alvo].filter((x,i,a)=>x&&a.indexOf(x)===i)){
      const {data,error}=await c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').eq('cod_inep',v).limit(30);
      if(error)throw error;
      for(const x of data||[])if(!municipio||normalizarChaveDoe(x.municipio)===municipio)add(x);
    }
    const variantes=[valor,alvo].filter((v,i,a)=>v&&a.indexOf(v)===i);
    for(const v of variantes){const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,municipio,nte_id,cod_mec').eq('cod_mec',v).limit(30);if(error)throw error;for(const e of data||[]){if(!municipio||normalizarChaveDoe(e.municipio)===municipio)add({...e,escola_id:e.id,origem:'CADASTRO_MESTRE'});}}
    if(!out.length){for(let ini=0;ini<10000&&out.length<30;ini+=1000){const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,municipio,nte_id,cod_mec').order('id',{ascending:true}).range(ini,ini+999);if(error)throw error;for(const e of data||[]){if(digits(e.cod_mec,30)===alvo&&(!municipio||normalizarChaveDoe(e.municipio)===municipio))add({...e,escola_id:e.id,origem:'CADASTRO_MESTRE'});}if((data||[]).length<1000)break;}}
  }else if(tipo==='CNPJ'&&alvo.length===14){
    const {data:di,error:ei}=await c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').limit(5000);if(ei)throw ei;for(const x of di||[]){if(digits(x.cnpj,14)===alvo&&(!municipio||normalizarChaveDoe(x.municipio)===municipio))add(x);}
    const {data:dm,error:em}=await c.from('legalizacao_mantenedoras').select('instituicao_id,cnpj').limit(5000);if(em)throw em;const ids=[...new Set((dm||[]).filter(x=>digits(x.cnpj,14)===alvo).map(x=>Number(x.instituicao_id)).filter(Boolean))];if(ids.length){const {data:ii,error:ie}=await c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').in('id',ids);if(ie)throw ie;for(const x of ii||[]){if(!municipio||normalizarChaveDoe(x.municipio)===municipio)add({...x,cnpj_mantenedora:valor});}}
  }else if(tipo==='SEC'){
    const {data,error}=await c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').limit(5000);if(error)throw error;for(const x of data||[]){if(digits(x.cod_sec,30)===alvo&&(!municipio||normalizarChaveDoe(x.municipio)===municipio))add(x);}
  }
  for(const x of base||[]){
    if(municipio&&normalizarChaveDoe(x.municipio)!==municipio)continue;
    let ok=false;
    if(tipo==='CNPJ'){const cs=[digits(x.cnpj,14),...(x.mantenedora_cnpjs||[]).map(v=>digits(v,14))].filter(Boolean);ok=cs.includes(alvo);}
    else if(tipo==='INEP')ok=digits(x.cod_inep||x.cod_mec,30)===alvo;
    else if(tipo==='SEC')ok=digits(x.cod_sec,30)===alvo;
    else{const nome=normalizarChaveDoe(x.nome_instituicao||x.nome_escola||x.nome);ok=nome===alvo||nome.includes(alvo)||alvo.includes(nome);}
    if(ok)add(x);if(out.length>=30)break;
  }
  // Fallback no cadastro mestre quando o prontuário ainda não foi habilitado.
  // Para MEC/INEP a comparação é feita após normalização para dígitos. Isso cobre
  // códigos armazenados como texto/número, com zeros à esquerda ou formatação legada.
  if(!out.length&&(tipo==='INEP'||tipo==='NOME')){
    if(tipo==='INEP'){
      for(let ini=0;ini<10000&&out.length<30;ini+=1000){
        const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,municipio,nte_id,cod_mec').order('id',{ascending:true}).range(ini,ini+999);if(error)throw error;
        for(const e of data||[]){if(digits(e.cod_mec,30)!==alvo)continue;if(municipio&&normalizarChaveDoe(e.municipio)!==municipio)continue;add({escola_id:e.id,nome_instituicao:e.nome_escola||e.nome,municipio:e.municipio,nte_id:e.nte_id,cod_inep:e.cod_mec,origem:'CADASTRO_MESTRE'});if(out.length>=30)break;}
        if((data||[]).length<1000)break;
      }
    }else{
      const nomeBusca=String(valor).trim().replace(/[%_,()]/g,' ').replace(/\s+/g,' ').trim();
      let q=c.from('escolas_sigee').select('id,nome_escola,nome,municipio,nte_id,cod_mec').or(`nome_escola.ilike.%${nomeBusca}%,nome.ilike.%${nomeBusca}%`).limit(50);
      const {data,error}=await q;if(error)throw error;
      for(const e of data||[]){if(municipio&&normalizarChaveDoe(e.municipio)!==municipio)continue;add({escola_id:e.id,nome_instituicao:e.nome_escola||e.nome,municipio:e.municipio,nte_id:e.nte_id,cod_inep:e.cod_mec,origem:'CADASTRO_MESTRE'});}
    }
  }
  return out;
}
async function vincularAtoImportado(importacaoId,referencia={}){
  assertAccess();if(!podeGerirDoe())throw new Error('A vinculação de instituições a atos do DOE é autorizada apenas para os perfis Master e SEC.');
  const id=Number(importacaoId);if(!id)throw new Error('Publicação inválida.');const c=client();
  const {data:r,error:er}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).single();if(er)throw er;if(r.confirmado_em||['CONFIRMADO','REJEITADO','DUPLICADO'].includes(upper(r.status_match)))throw new Error('Este ato já está encerrado e não pode ter o vínculo alterado.');
  let inst=null;const iid=Number(referencia.instituicao_id)||null,eid=Number(referencia.escola_id)||null;
  if(iid)inst=await oneScoped('legalizacao_instituicoes',iid,{globalDoe:true});else if(eid)inst=await habilitarProntuario(eid,{globalDoe:true});else throw new Error('Selecione uma instituição válida.');
  await validarDocumentoDoe(r,inst);
  const escolaLegada=Number(inst.escola_id||eid)||null;
  const {error}=await c.from('legalizacao_atos_importacao').update({instituicao_id:inst.id,escola_id:escolaLegada,status_match:upper(r.status_match)==='AMBIGUO'?'PENDENTE_CONFERENCIA':r.status_match}).eq('id',id);if(error)throw error;
  return{instituicao_id:inst.id,prontuario_id:inst.id,escola_id:escolaLegada,nome_instituicao:inst.nome_instituicao||null,municipio:inst.municipio||null,nte_id:inst.nte_id||null,cod_inep:inst.cod_inep||null,cod_sec:inst.cod_sec||null,cnpj:inst.cnpj||null};
}
async function rejeitarAtoImportado(importacaoId,motivo){assertAccess();if(!podeGerirDoe())throw new Error('A rejeição de atos é autorizada apenas para os perfis Master e SEC.');const id=Number(importacaoId),just=clean(motivo);if(!id)throw new Error('Publicação inválida.');if(!just||just.length<5)throw new Error('Informe o motivo da rejeição.');const c=client(),{data:r,error:er}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).single();if(er)throw er;const st=upper(r.status_match);if(st==='CONFIRMADO')throw new Error('Uma publicação já confirmada não pode ser rejeitada.');if(st==='REJEITADO')return r;const now=new Date().toISOString(),uid=currentUserId(),auditoria=`\n\n[REJEIÇÃO DOE] ${now} · usuário ${uid??'não identificado'} · motivo: ${just}`;const {data,error}=await c.from('legalizacao_atos_importacao').update({status_match:'REJEITADO',detalhe:`${r.detalhe||''}${auditoria}`.trim()}).eq('id',id).select('*').single();if(error)throw error;return data;}
return Object.freeze({listarBaseIdentificacaoDoe,diagnosticoServiceDoe303,importarAtosLote,ehReferenciaNormativaImportada,listarAtosImportados,obterAtoImportado,consolidarPassivoHistoricoDoe,resumoImportacaoAtos,limparAjustesAtoImportado,normalizarChaveDoe,validarDocumentoDoe,localizarInstituicoesParaVinculoAto,vincularAtoImportado,rejeitarAtoImportado});
};
})(window);

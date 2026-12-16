/** SIGEE Enterprise RC12.0.10A.34.4 — RLS das ofertas e rollback de abertura. */
(function(window){
'use strict';
if(window.__SIGEE_LEGALIZACAO_SERVICE_RC1210A26__)return;
window.__SIGEE_LEGALIZACAO_SERVICE_RC1210A26__=true;
const MOD='LEGALIZACAO';
function client(){try{return window.SIGEE_SUPABASE?.criarCliente?.()||window.SIGEE_SUPABASE_CLIENT||null;}catch(_){return null;}}
function user(){return window.SIGEE_SESSION?.getUser?.()||window.usuarioLogado||null;}
function master(){return window.SIGEE_MODULOS?.ehMaster?.(user())===true;}
function sec(){const p=String(user()?.perfil||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();return p==='SEC';}
function podeGerirDoe(){return master()||sec();}
function nteId(){return window.SIGEE_MODULOS?.nteNoModulo?.(MOD,user()) ?? user()?.nte_id ?? null;}
function assertAccess(){if(!window.SIGEE_MODULOS?.podeAcessar?.(MOD,user()))throw new Error('Acesso ao módulo Legalização não autorizado.');}
function assertOperacaoNte(){assertAccess();if(sec()&&!master())throw new Error('O perfil SEC acompanha os procedimentos estaduais e realiza a consolidação pelo Diário Oficial. Cadastro, checklist, SEI e inspeção são operações do NTE.');}
function scoped(q){const n=nteId();return !master()&&!sec()&&n!=null?q.eq('nte_id',n):q;}
function clean(v){const s=String(v??'').trim();return s||null;}
function digits(v,max=99){const s=String(v??'').replace(/\D/g,'').slice(0,max);return s||null;}
function cpfValido(v){const d=digits(v,11)||'';if(d.length!==11||/^(\d)\1{10}$/.test(d))return false;for(let t=9;t<11;t++){let soma=0;for(let i=0;i<t;i++)soma+=Number(d[i])*(t+1-i);let dig=(soma*10)%11;if(dig===10)dig=0;if(dig!==Number(d[t]))return false;}return true;}
function cnpjValido(v){const d=digits(v,14)||'';if(d.length!==14||/^(\d)\1{13}$/.test(d))return false;const calc=t=>{const pesos=t===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];const soma=d.slice(0,t).split('').reduce((a,n,i)=>a+Number(n)*pesos[i],0),r=soma%11;return r<2?0:11-r;};return calc(12)===Number(d[12])&&calc(13)===Number(d[13]);}
function telefoneValido(v,obrigatorio=false){const d=digits(v,11)||'';return !d&&!obrigatorio||[10,11].includes(d.length);}
function intOrNull(v){const n=parseInt(v,10);return Number.isFinite(n)?n:null;}
function upper(v){return String(v||'').trim().toUpperCase();}
function redeEstadual(i){const r=upper([i?.rede,i?.natureza,i?.dependencia_adm].filter(Boolean).join(' '));return r.includes('ESTADUAL');}
function today(){return new Date().toISOString().slice(0,10);}
function currentUserId(){return user()?.id??null;}
let resumoCache=null,resumoCacheEm=0;const RESUMO_TTL=120000;
const escolaCache=new Map();
function depPrivada(v){const d=upper(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'');return d.includes('PARTICULAR')||d.includes('PRIVAD');}
function escolaParaInstituicao(escola,extensao=null){const dep=escola?.dependencia_adm||escola?.dependencia||'',priv=depPrivada(dep),tipoExt=upper(extensao?.tipo_cadastro),redeExt=upper(extensao?.rede),depNormalizada=upper(dep).normalize('NFD').replace(/[\u0300-\u036f]/g,''),redeMestre=priv?'PRIVADA':depNormalizada.includes('MUNICIPALIZ')?'MUNICIPALIZADA':depNormalizada.includes('MUNICIPAL')?'MUNICIPAL':depNormalizada.includes('FEDERAL')?'FEDERAL':depNormalizada.includes('ESTAD')?'ESTADUAL':null;return {...(extensao||{}),id:extensao?.id||null,prontuario_id:extensao?.id||null,escola_id:escola?.id,nte_id:extensao?.nte_id??escola?.nte_id,nome_instituicao:escola?.nome_escola||escola?.nome||extensao?.nome_instituicao,cod_inep:extensao?.cod_inep||escola?.cod_mec,municipio:escola?.municipio||extensao?.municipio,tipo_cadastro:redeMestre?(priv?'PRIVADA':'PUBLICA'):(tipoExt||null),rede:redeMestre||redeExt||null,natureza:redeMestre?(priv?'PRIVADA':`PUBLICA_${redeMestre}`):(extensao?.natureza||null),dependencia_adm:dep,situacao_funcional:escola?.situacao_funcional||escola?.situacao||null,tipo_unidade:escola?.tipo_unidade||extensao?.tipo_unidade||'SEDE',escola_sede_id:escola?.escola_sede_id??extensao?.escola_sede_id??null,situacao_regulatoria:extensao?.situacao_regulatoria||'A_CONFERIR',prontuario_habilitado:true,dados_importados_status:extensao?.dados_importados_status||'A_CONFERIR',origem:extensao?.origem||'CATALOGO_SIGEE'};}
async function obterEscolaMestre(escolaId){if(!escolaId)return null;const k=String(escolaId);const c=client(),{data,error}=await c.from('escolas_sigee').select('id,cod_mec,codigo_origem,nome_escola,nome,municipio,nte_id,nte,dependencia_adm,dependencia,situacao_funcional,situacao,status_acervo,acervo,local_acervo,ativo,tipo_unidade,escola_sede_id').eq('id',escolaId).maybeSingle();if(error)throw error;if(data)escolaCache.set(k,data);return data||null;}
async function oneScoped(table,id,opts={}){assertAccess();const c=client();let q=c.from(table).select('*').eq('id',id);if(!(opts?.globalDoe&&podeGerirDoe()))q=scoped(q);const {data,error}=await q.maybeSingle();if(error)throw error;if(!data)throw new Error(opts?.globalDoe&&podeGerirDoe()?'Registro não encontrado.':'Registro não encontrado na sua abrangência.');if(table==='legalizacao_instituicoes'&&data.escola_id){const escola=await obterEscolaMestre(data.escola_id);if(escola)return escolaParaInstituicao(escola,data);}return data;}
function aplicarFiltrosCatalogo(q,filtros={}){
  if(filtros.situacao)q=q.eq('situacao_regulatoria',filtros.situacao);
  const tipo=upper(filtros.tipoCadastro);
  if(tipo)q=q.eq('tipo_cadastro',tipo);
  if(filtros.codInep){const cod=digits(filtros.codInep,20);if(cod)q=q.eq('cod_inep',cod);}
  else if(filtros.buscaNome){const b=String(filtros.buscaNome).trim().replace(/[,()]/g,' ');if(b)q=q.ilike('nome_instituicao',`%${b}%`);}
  else if(filtros.busca){const b=String(filtros.busca).trim().replace(/[,()]/g,' ');if(b)q=q.or(`nome_instituicao.ilike.%${b}%,municipio.ilike.%${b}%,cod_inep.ilike.%${b}%,cnpj.ilike.%${b}%,cod_sec.ilike.%${b}%`);}
  return q;
}
// LEG-SEC-01: compartilha somente contagens em andamento, sem cache de permissões.
const contagensCatalogoEmCurso=new Map();
async function contarFonteInstituicoes(tabela,filtros={},somenteNovas=false){
  const chave=JSON.stringify([user()?.auth_user_id,user()?.id,master(),sec(),nteId(),tabela,somenteNovas,...['situacao','tipoCadastro','codInep','buscaNome','busca'].map(k=>String(filtros[k]||'').trim())]);
  if(contagensCatalogoEmCurso.has(chave))return contagensCatalogoEmCurso.get(chave);
  const tarefa=(async()=>{
    const c=client();
    // LEG-SEC-02: situação positiva exige prontuário visível e escola visível.
    if(tabela==='legalizacao_catalogo_v'&&upper(filtros.situacao)==='EM_CREDENCIAMENTO'&&!['tipoCadastro','codInep','buscaNome','busca'].some(k=>String(filtros[k]||'').trim())){
      const {data,error}=await c.rpc('sigee_leg_contar_credenciamento',{p_nte_id:!master()&&!sec()?nteId():null});
      if(error)throw error;if(data==null)throw new Error('Contagem de credenciamento indisponível.');return Number(data);
    }
    // LEFT JOIN preserva uma linha por escola: sem filtros, contar a origem é equivalente.
    const direto=tabela==='legalizacao_catalogo_v'&&!['situacao','tipoCadastro','codInep','buscaNome','busca'].some(k=>String(filtros[k]||'').trim());
    let q=c.from(direto?'escolas_sigee':tabela).select(direto?'id':'*',{count:'exact',head:true});
    if(somenteNovas)q=q.is('escola_id',null);
    q=aplicarFiltrosCatalogo(scoped(q),filtros);
    const {count,error}=await q;if(error)throw error;if(count==null)throw new Error('Contagem de instituições indisponível.');return Number(count);
  })();
  contagensCatalogoEmCurso.set(chave,tarefa);
  try{return await tarefa;}finally{if(contagensCatalogoEmCurso.get(chave)===tarefa)contagensCatalogoEmCurso.delete(chave);}
}
async function buscarFaixaInstituicoes(tabela,filtros={},inicio=0,fim=49,somenteNovas=false){
  if(fim<inicio)return[];const c=client();let q=c.from(tabela).select('*').order('nome_instituicao',{ascending:true}).order(somenteNovas?'id':'escola_id',{ascending:true});if(somenteNovas)q=q.is('escola_id',null);q=aplicarFiltrosCatalogo(scoped(q),filtros);const {data,error}=await q.range(inicio,fim);if(error)throw error;return(data||[]).map(x=>somenteNovas?{...x,prontuario_id:x.id,origem:x.origem||'CADASTRO_LEGALIZACAO'}:x);
}
async function canonicalizarPaginaInstituicoes(items=[]){
  const ids=[...new Set((items||[]).map(x=>Number(x.escola_id)).filter(Boolean))];if(!ids.length)return items||[];
  const c=client(),mestres=new Map();
  for(let i=0;i<ids.length;i+=300){const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,dependencia_adm,dependencia').in('id',ids.slice(i,i+300));if(error)throw error;for(const e of data||[])mestres.set(Number(e.id),e);}
  return (items||[]).map(x=>{const e=mestres.get(Number(x.escola_id));return e?{...escolaParaInstituicao(e,x),_identidade_canonica:'CADASTRO_MESTRE'}:x;});
}
let reparoMarista29447518Executado=false,reparoMarista29447518EmCurso=null;
async function repararPassivoMarista29447518(){
  if(reparoMarista29447518Executado||!podeGerirDoe())return null;
  if(reparoMarista29447518EmCurso)return reparoMarista29447518EmCurso;
  reparoMarista29447518EmCurso=(async()=>{
    const c=client(),mid=20516,pid=633,inep='29447518',nome='COLEGIO MARISTA PATAMARES';
    // Guardas: o reparo só atua no cadastro diagnosticado; qualquer divergência aborta.
    const mr=await c.from('escolas_sigee').select('id,cod_mec,nome_escola,nome').eq('id',mid).maybeSingle();if(mr.error)throw mr.error;
    const pr=await c.from('legalizacao_instituicoes').select('id,escola_id,cod_inep,nome_instituicao').eq('id',pid).maybeSingle();if(pr.error)throw pr.error;
    if(!mr.data||!pr.data||digits(mr.data.cod_mec,30)!==inep||digits(pr.data.cod_inep,30)!==inep||Number(pr.data.escola_id)!==mid)return{aplicado:false,motivo:'guardas_nao_conferem'};
    // Mantém Patamares como identidade canônica do INEP 29447518.
    let r=await c.from('escolas_sigee').update({nome_escola:nome,nome:nome}).eq('id',mid).eq('cod_mec',inep);if(r.error)throw r.error;
    r=await c.from('legalizacao_instituicoes').update({nome_instituicao:nome}).eq('id',pid).eq('escola_id',mid);if(r.error)throw r.error;
    // A 300/2026 confirmada de Patamares é soberana e NÃO é alterada.
    const conf=await c.from('legalizacao_atos_importacao').select('id,lote_id,data_publicacao,ato,numero_publicacao,status_match,instituicao_id,escola_id').eq('numero_publicacao','300/2026').eq('status_match','CONFIRMADO').eq('instituicao_id',pid).limit(20);if(conf.error)throw conf.error;
    const confirmados=conf.data||[];
    // Remove somente duplicatas automáticas/pendentes da MESMA publicação 300/2026.
    // Não toca em CONFIRMADO/REJEITADO nem em qualquer outro ato ou instituição.
    if(confirmados.length){
      const pend=await c.from('legalizacao_atos_importacao').select('id,status_match,lote_id,data_publicacao,ato,numero_publicacao').eq('numero_publicacao','300/2026').in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']).limit(100);if(pend.error)throw pend.error;
      const norm=x=>upper(x||'').replace(/[^A-Z0-9]/g,'');
      const duplicadas=(pend.data||[]).filter(p=>confirmados.some(q=>{
        const mesmaEspecie=!p.ato||!q.ato||norm(p.ato)===norm(q.ato);
        const mesmaEdicao=(p.lote_id&&q.lote_id&&String(p.lote_id)===String(q.lote_id))||(p.data_publicacao&&q.data_publicacao&&String(p.data_publicacao).slice(0,10)===String(q.data_publicacao).slice(0,10));
        return mesmaEspecie&&mesmaEdicao;
      }));
      for(const d of duplicadas){r=await c.from('legalizacao_atos_importacao').delete().eq('id',d.id).in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']);if(r.error)throw r.error;}
    }
    escolaCache.delete(String(mid));atosControleCache=null;resumoCache=null;reparoMarista29447518Executado=true;
    return{aplicado:true,confirmados_preservados:confirmados.length};
  })().finally(()=>{reparoMarista29447518EmCurso=null;});
  return reparoMarista29447518EmCurso;
}
async function diagnosticarIdentidadeInstituicao(valor){
  assertAccess();if(!podeGerirDoe())throw new Error('Diagnóstico cadastral autorizado apenas para os perfis Master e SEC.');
  const c=client(),raw=clean(valor),num=digits(raw,30);if(!raw)throw new Error('Informe INEP/MEC ou nome.');
  const prontuarios=[],mestres=[],catalogo=[],uniq=(a,r,k='id')=>{const z=new Set(a.map(x=>String(x?.[k]??'')));for(const x of r||[]){const v=String(x?.[k]??'');if(v&&!z.has(v)){z.add(v);a.push(x);}}};
  if(num){let q=scoped(c.from('legalizacao_instituicoes').select('id,escola_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,nte_id,situacao_regulatoria').or(`cod_inep.eq.${num},cod_sec.eq.${num}`).limit(50)),r=await q;if(r.error)throw r.error;uniq(prontuarios,r.data);r=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,situacao_funcional,situacao').eq('cod_mec',num).limit(50);if(r.error)throw r.error;uniq(mestres,r.data);q=scoped(c.from('legalizacao_catalogo_v').select('prontuario_id,escola_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,nte_id,situacao_regulatoria').or(`cod_inep.eq.${num},cod_sec.eq.${num}`).limit(50));r=await q;if(r.error)throw r.error;uniq(catalogo,r.data,'prontuario_id');}
  else{let q=scoped(c.from('legalizacao_instituicoes').select('id,escola_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,nte_id,situacao_regulatoria').ilike('nome_instituicao',`%${raw}%`).limit(50)),r=await q;if(r.error)throw r.error;uniq(prontuarios,r.data);r=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,situacao_funcional,situacao').or(`nome_escola.ilike.%${raw}%,nome.ilike.%${raw}%`).limit(50);if(r.error)throw r.error;uniq(mestres,r.data);q=scoped(c.from('legalizacao_catalogo_v').select('prontuario_id,escola_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio,nte_id,situacao_regulatoria').ilike('nome_instituicao',`%${raw}%`).limit(50));r=await q;if(r.error)throw r.error;uniq(catalogo,r.data,'prontuario_id');}
  const ids=prontuarios.map(x=>Number(x.id)).filter(Boolean),atos=[];if(ids.length){const r=await c.from('legalizacao_atos_importacao').select('id,instituicao_id,escola_id,escola_nome,ato,tipo_ato,numero_publicacao,status_match,cnpj_extraido,vigencia_inicio,vigencia_fim,vigencia_origem').in('instituicao_id',ids).order('id',{ascending:false}).limit(200);if(r.error)throw r.error;atos.push(...(r.data||[]));}
  const divergencias=prontuarios.map(p=>{const m=mestres.find(e=>Number(e.id)===Number(p.escola_id));return{prontuario_id:p.id,escola_id:p.escola_id,nome_prontuario:p.nome_instituicao,inep_prontuario:p.cod_inep,nome_mestre:m?.nome_escola||m?.nome||null,inep_mestre:m?.cod_mec||null,mestre_localizado:!!m,diverge_nome:!!m&&normalizarChaveDoe(p.nome_instituicao)!==normalizarChaveDoe(m.nome_escola||m.nome),diverge_inep:!!m&&digits(p.cod_inep,30)!==digits(m.cod_mec,30)};});
  return{consulta:raw,prontuarios,mestres,catalogo,atos,divergencias};
}

let saneamentoDuplicata299AcademicoExecutado=false,saneamentoDuplicata299AcademicoEmCurso=null;
async function sanearDuplicataContaminada299Academico(){
  if(saneamentoDuplicata299AcademicoExecutado||!podeGerirDoe())return null;
  if(saneamentoDuplicata299AcademicoEmCurso)return saneamentoDuplicata299AcademicoEmCurso;
  saneamentoDuplicata299AcademicoEmCurso=(async()=>{const c=client();
    // Regra documental: um ato já CONFIRMADO é soberano sobre segundas ocorrências
    // não finalizadas da mesma espécie + número + data/edição + página.
    const {data:conf,error:ec}=await c.from('legalizacao_atos_importacao')
      .select('id,lote_id,arquivo_origem,linha_origem,ato,numero_publicacao,data_publicacao,status_match')
      .eq('numero_publicacao','299/2026').eq('status_match','CONFIRMADO').limit(20);
    if(ec)throw ec;if(!(conf||[]).length){saneamentoDuplicata299AcademicoExecutado=true;return{removidos:0};}
    const {data:pend,error:ep}=await c.from('legalizacao_atos_importacao')
      .select('id,lote_id,arquivo_origem,linha_origem,ato,numero_publicacao,data_publicacao,status_match')
      .eq('numero_publicacao','299/2026')
      .in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AGUARDANDO_CONFERENCIA','AMBIGUO']).limit(100);
    if(ep)throw ep;
    const norm=x=>normalizarChaveDoe(x||'');
    const pagina=x=>{const m=String(x?.linha_origem||'').match(/(?:PAG(?:INA)?|P[ÁA]G(?:INA)?)\D*(\d+)/i);return m?m[1]:'';};
    const alvo=(pend||[]).filter(p=>(conf||[]).some(q=>{
      const especie=!p.ato||!q.ato||norm(p.ato)===norm(q.ato);
      const data=String(p.data_publicacao||'').slice(0,10),dataQ=String(q.data_publicacao||'').slice(0,10);
      const mesmaData=data&&dataQ&&data===dataQ;
      const mesmoArquivo=p.arquivo_origem&&q.arquivo_origem&&String(p.arquivo_origem)===String(q.arquivo_origem);
      const pp=pagina(p),pq=pagina(q),mesmaPagina=!pp||!pq||pp===pq;
      return especie&&mesmaPagina&&(mesmaData||mesmoArquivo);
    }));
    for(const x of alvo){
      const {error}=await c.from('legalizacao_atos_importacao').delete().eq('id',x.id)
        .in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AGUARDANDO_CONFERENCIA','AMBIGUO']);
      if(error)throw error;
    }
    if(alvo.length){atosControleCache=null;resumoCache=null;}
    saneamentoDuplicata299AcademicoExecutado=true;return{removidos:alvo.length};
  })().finally(()=>{saneamentoDuplicata299AcademicoEmCurso=null;});
  return saneamentoDuplicata299AcademicoEmCurso;
}

let reparoOfertas299Executado=false,reparoOfertas299EmCurso=null;
async function repararOfertasConfirmadas299(){
  if(reparoOfertas299Executado||!podeGerirDoe())return null;if(reparoOfertas299EmCurso)return reparoOfertas299EmCurso;
  reparoOfertas299EmCurso=(async()=>{const c=client();
    const {data:rows,error}=await c.from('legalizacao_atos_importacao').select('*').eq('numero_publicacao','299/2026').eq('status_match','CONFIRMADO').limit(20);if(error)throw error;
    for(const r of rows||[]){if(!r.instituicao_id)continue;const inst=await oneScoped('legalizacao_instituicoes',Number(r.instituicao_id),{globalDoe:true});if(!inst?.id)continue;await aplicarEfeitoRegulatorioAtoConfirmado(inst,r,Number(r.escola_id)||Number(inst.escola_id)||null);
      // Releitura garante sincronismo da cópia legal após completar duração textual.
      const {data:rr,error:er}=await c.from('legalizacao_atos_importacao').select('vigencia_inicio,vigencia_fim,vigencia_origem').eq('id',r.id).maybeSingle();if(er)throw er;
      if(rr?.vigencia_fim){const {error:ea}=await c.from('legalizacao_atos_legais').update({vigencia_inicio:rr.vigencia_inicio||r.vigencia_inicio,vigencia_fim:rr.vigencia_fim,vigencia_origem:rr.vigencia_origem}).eq('importacao_id',r.id).eq('situacao_registro','CONFIRMADO');if(ea)throw ea;}
    }
    atosControleCache=null;resumoCache=null;reparoOfertas299Executado=true;return{processados:(rows||[]).length};
  })().finally(()=>{reparoOfertas299EmCurso=null;});return reparoOfertas299EmCurso;
}
// RC80: a classificação exibida no catálogo deve usar o mesmo registro
// regulatório consultado pelo prontuário. A pesquisa e seus filtros permanecem intactos.
async function sincronizarClassificacaoCatalogo(items=[]){
  const ids=[...new Set(items.map(x=>Number(x.prontuario_id||x.id)).filter(Boolean))];
  if(!ids.length)return items;
  const c=client(),map=new Map();
  for(let i=0;i<ids.length;i+=300){
    let q=c.from('legalizacao_instituicoes').select('id,tipo_cadastro,rede,natureza,origem').in('id',ids.slice(i,i+300));
    q=scoped(q);const {data,error}=await q;
    if(error)throw error;
    for(const row of data||[])map.set(Number(row.id),row);
  }
  return items.map(item=>{
    const registro=map.get(Number(item.prontuario_id||item.id));
    if(!registro)return item;
    return {...item,tipo_cadastro:registro.tipo_cadastro,rede:registro.rede,
      natureza:registro.natureza,origem:registro.origem,
      _classificacao_fonte:'LEGALIZACAO_INSTITUICOES'};
  });
}
async function consultarInstituicoes(filtros={}){
  assertAccess();const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');
  // RC57 — leitura do catálogo é estritamente read-only.
  // Saneamentos históricos não podem executar como efeito colateral de uma consulta.
  // Reparos legados permanecem isolados no código até migração administrativa explícita,
  // mas nunca são disparados por consultar/listar instituições.
  const page=Math.max(1,intOrNull(filtros.page)||1),pageSize=Math.min(100,Math.max(10,intOrNull(filtros.pageSize)||50)),from=(page-1)*pageSize,to=from+pageSize-1;
  // O catálogo histórico é baseado na view legalizacao_catalogo_v. Instituições criadas diretamente
  // em Legalização ainda não possuem escola_id e, por isso, precisam ser agregadas à consulta.
  const [novasTotal,catalogoTotal]=await Promise.all([contarFonteInstituicoes('legalizacao_instituicoes',filtros,true),contarFonteInstituicoes('legalizacao_catalogo_v',filtros,false)]);
  const total=novasTotal+catalogoTotal,items=[];
  if(from<novasTotal){const fimNovas=Math.min(to,novasTotal-1);items.push(...await buscarFaixaInstituicoes('legalizacao_instituicoes',filtros,from,fimNovas,true));}
  if(items.length<pageSize&&to>=novasTotal){const inicioCatalogo=Math.max(0,from-novasTotal),quantidade=pageSize-items.length;items.push(...await buscarFaixaInstituicoes('legalizacao_catalogo_v',filtros,inicioCatalogo,inicioCatalogo+quantidade-1,false));}
  return {items:await sincronizarClassificacaoCatalogo(await canonicalizarPaginaInstituicoes(items)),total,page,pageSize,pages:Math.max(1,Math.ceil(total/pageSize))};
}
async function listarInstituicoes(filtros={}){return (await consultarInstituicoes(filtros)).items;}
async function buscarInstituicoesAlteracao(busca,limite=12){
  assertAccess();const termo=String(busca||'').trim();if(termo.length<3)return[];
  const max=Math.min(30,Math.max(5,intOrNull(limite)||12)),saida=[];
  try{const r=await consultarInstituicoes({busca:termo,page:1,pageSize:max});saida.push(...(r.items||[]).map(x=>({...x,precisa_habilitar:false})));}catch(err){console.warn('[Legalização] consulta do catálogo regulatório falhou:',err?.message||err);}
  if(saida.length>=max)return saida.slice(0,max);
  const c=client(),b=termo.replace(/[,()]/g,' '),dig=digits(termo,20),campos='id,cod_mec,nome_escola,nome,municipio,nte_id,dependencia_adm,dependencia,situacao_funcional,situacao,tipo_unidade,escola_sede_id';let data=[];
  const escopo=q=>{if(!master()&&!sec()){const n=nteId();return n!=null?q.eq('nte_id',n):q.eq('nte_id',-1);}return q;};
  // Código MEC/INEP numérico: busca exata primeiro. Evita ILIKE em coluna que pode ser numérica no schema.
  if(dig&&dig.length>=4){
    let q=escopo(c.from('escolas_sigee').select(campos).eq('cod_mec',dig).limit(max*2));
    const r=await q.order('nome_escola',{ascending:true});if(r.error)throw r.error;data=r.data||[];
  }
  if(!data.length){
    let q=escopo(c.from('escolas_sigee').select(campos).or(`nome_escola.ilike.%${b}%,nome.ilike.%${b}%,municipio.ilike.%${b}%`).limit(max*2));
    const r=await q.order('nome_escola',{ascending:true});if(r.error)throw r.error;data=r.data||[];
  }
  const chaves=new Set(saida.flatMap(x=>[x.escola_id?`E:${x.escola_id}`:null,x.cod_inep?`C:${String(x.cod_inep).replace(/\D/g,'')}`:null].filter(Boolean)));
  for(const e of data||[]){const ck=`C:${String(e.cod_mec||'').replace(/\D/g,'')}`,ek=`E:${e.id}`;if(chaves.has(ek)||(e.cod_mec&&chaves.has(ck)))continue;const x=escolaParaInstituicao(e,null);x.precisa_habilitar=true;x.prontuario_id=null;saida.push(x);chaves.add(ek);if(e.cod_mec)chaves.add(ck);if(saida.length>=max)break;}
  return saida.slice(0,max);
}

async function contarInstituicoes(filtros={}){assertAccess();const [novas,catalogo]=await Promise.all([contarFonteInstituicoes('legalizacao_instituicoes',filtros,true),contarFonteInstituicoes('legalizacao_catalogo_v',filtros,false)]);return novas+catalogo;}
async function contarTabela(table,configurar){const c=client();let q=c.from(table).select('id',{count:'exact',head:true});if(configurar)q=configurar(q);const {count,error}=await q;if(error)throw error;return Number(count||0);}
async function listScoped(table,select='*',limit=1000){const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');let q=c.from(table).select(select);q=scoped(q);const {data,error}=await q.limit(limit);if(error)throw error;return data||[];}
async function safeListScoped(table,select='*',limit=1000){try{return await listScoped(table,select,limit);}catch(err){console.warn('[Legalização] fonte opcional indisponível:',table,err?.message||err);return[];}}
async function safeChildren(table,select,inst){try{const c=client(),ids=[...new Set((inst||[]).map(i=>Number(i.id)).filter(Boolean))];if(!ids.length)return[];const out=[];for(let i=0;i<ids.length;i+=100){const {data,error}=await c.from(table).select(select).in('instituicao_id',ids.slice(i,i+100));if(error)throw error;out.push(...(data||[]));}return out;}catch(err){console.warn('[Legalização] fonte complementar indisponível:',table,err?.message||err);return[];}}
async function resumo(force=false){
  assertAccess();if(!force&&resumoCache&&Date.now()-resumoCacheEm<RESUMO_TTL)return resumoCache;const ano=new Date().getFullYear();
  const safe=async p=>{try{return await p;}catch(err){console.warn('[Legalização] contador opcional indisponível:',err?.message||err);return null;}};
  const [instituicoes,emCredenciamento,ofertasCriticas,carimbosCriticos,emDescredenciamento,fiscalizacoes,averiguacoes]=await Promise.all([
    safe(contarInstituicoes()),safe(contarInstituicoes({situacao:'EM_CREDENCIAMENTO'})),
    safe(contarTabela('legalizacao_ofertas',q=>q.or(`situacao.in.(EM_ANALISE,EM_RENOVACAO,A_VENCER,VENCIDA),ano_fim_vigencia.lte.${ano+1}`))),
    safe(contarTabela('legalizacao_autorizacoes_carimbo',q=>q.in('situacao',['A_VENCER','VENCIDA','EM_RENOVACAO','EM_AUTORIZACAO']))),
    safe(contarTabela('legalizacao_processos',q=>scoped(q).eq('tipo','DESCREDENCIAMENTO').eq('status','EM_ANDAMENTO'))),
    safe(contarTabela('legalizacao_fiscalizacoes',q=>scoped(q).not('status','in','(REGULARIZADA,ARQUIVADA)'))),
    safe(contarTabela('legalizacao_averiguacoes',q=>scoped(q).not('status','in','(ARQUIVADA,NAO_CONFIRMADA,VINCULADA_INSTITUICAO)')))
  ]);
  resumoCache={instituicoes,emCredenciamento,ofertasCriticas,carimbosCriticos,emDescredenciamento,fiscalizacoes,averiguacoes};resumoCacheEm=Object.values(resumoCache).some(v=>v==null)?0:Date.now();return resumoCache;
}
async function idsInstituicoesNoEscopo(){
  assertAccess();if(master())return null;const c=client(),n=nteId();if(n==null)return[];const ids=[];let inicio=0;const lote=1000;while(true){const {data,error}=await c.from('legalizacao_instituicoes').select('id').eq('nte_id',n).range(inicio,inicio+lote-1);if(error)throw error;const rows=data||[];ids.push(...rows.map(x=>x.id));if(rows.length<lote)break;inicio+=lote;}return ids;
}
async function listarProcessosRegulatorios(){
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('tipo','CREDENCIAMENTO').order('updated_at',{ascending:false}).limit(1000);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[];const ids=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))];let inst=[];if(ids.length){let iq=c.from('legalizacao_instituicoes').select('id,nome_instituicao,tipo_cadastro,rede,nte_id').in('id',ids);if(!master()&&!sec())iq=iq.eq('nte_id',nteId());const r=await iq;if(!r.error)inst=r.data||[];}const im=new Map(inst.map(x=>[String(x.id),x]));const filtrada=lista.filter(x=>im.has(String(x.instituicao_id)));const uids=[...new Set(filtrada.map(x=>x.responsavel_id||x.criado_por_id).filter(Boolean))];let usuarios=[];if(uids.length){const r=await c.from('usuarios_sigee').select('id,nome,email').in('id',uids);if(!r.error)usuarios=r.data||[];}const um=new Map(usuarios.map(x=>[String(x.id),x]));return filtrada.map(x=>({...x,nte_id:im.get(String(x.instituicao_id))?.nte_id??x.nte_id,instituicao:im.get(String(x.instituicao_id))||null,responsavel:um.get(String(x.responsavel_id||x.criado_por_id))||null}));
}


async function cancelarCredenciamento(processoId,justificativa=''){
  assertAccess();if(!master()&&!sec())throw new Error('O cancelamento de credenciamento é exclusivo dos perfis SEC e Master.');const motivo=clean(justificativa);if(motivo.length<5)throw new Error('Informe uma justificativa para o cancelamento.');
  const c=client();let q=c.from('legalizacao_processos').select('*').eq('id',processoId).eq('tipo','CREDENCIAMENTO');q=scoped(q);const {data:p,error}=await q.maybeSingle();if(error)throw error;if(!p)throw new Error('Credenciamento não localizado na sua abrangência.');
  if(['CONCLUIDO','ARQUIVADO','CANCELADO','PUBLICADO'].includes(upper(p.status)))throw new Error('Este procedimento já está encerrado e não pode ser cancelado.');
  const now=new Date().toISOString();const {data,error:e}=await c.from('legalizacao_processos').update({status:'CANCELADO',etapa_atual:'CANCELADO',observacao:[clean(p.observacao),`CANCELAMENTO: ${motivo}`].filter(Boolean).join(' | '),atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.id).select('*').single();if(e)throw e;
  const {error:ei}=await c.from('legalizacao_inspecoes').update({status:'CANCELADA',updated_at:now}).eq('processo_id',p.id).not('status','in','(CONCLUIDA,EXCLUIDA)');if(ei)throw ei;
  await historicoProcesso(p.id,'PROCEDIMENTO_CANCELADO','Procedimento de credenciamento cancelado.',{justificativa:motivo,status_anterior:p.status,etapa_anterior:p.etapa_atual});resumoCache=null;return data;
}

async function garantirChecklistDescredenciamento(processo){
  assertAccess();if(!processo?.id)return[];const c=client();
  const {data:exist,error:ee}=await c.from('legalizacao_checklist_processo').select('*').eq('processo_id',processo.id).order('id',{ascending:true});if(ee)throw ee;
  let itens=exist||[];
  if(!itens.length){
    const subtipo=upper(processo.subtipo);
    const {data:catalogo,error:ec}=await c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo','DESCREDENCIAMENTO').eq('ativo',true).or(`subtipo_aplicavel.is.null,subtipo_aplicavel.eq.${subtipo}`).order('ordem',{ascending:true});if(ec)throw ec;
    if((catalogo||[]).length){
      const rows=(catalogo||[]).map(x=>({processo_id:processo.id,catalogo_id:x.id,status:'NAO_APRESENTADO'}));
      const {data:criados,error:ei}=await c.from('legalizacao_checklist_processo').insert(rows).select('*');if(ei)throw ei;itens=criados||[];
    }
  }
  const ids=[...new Set(itens.map(x=>x.catalogo_id).filter(Boolean))];let cats=[];
  if(ids.length){const r=await c.from('legalizacao_checklist_catalogo').select('*').in('id',ids).order('ordem',{ascending:true});if(r.error)throw r.error;cats=r.data||[];}
  const cm=new Map(cats.map(x=>[String(x.id),x]));
  return itens.map(x=>({...x,catalogo:cm.get(String(x.catalogo_id))||null})).sort((a,b)=>(a.catalogo?.ordem||0)-(b.catalogo?.ordem||0));
}
async function listarDescredenciamentosRegulatorios(){
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('tipo','DESCREDENCIAMENTO').order('updated_at',{ascending:false}).limit(1000);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[],ids=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))];let inst=[];if(ids.length){let iq=c.from('legalizacao_instituicoes').select('id,nome_instituicao,tipo_cadastro,rede,nte_id').in('id',ids);if(!master())iq=iq.eq('nte_id',nteId());const r=await iq;if(!r.error)inst=r.data||[];}const im=new Map(inst.map(x=>[String(x.id),x]));const base=lista.filter(x=>im.has(String(x.instituicao_id))).map(x=>({...x,nte_id:im.get(String(x.instituicao_id))?.nte_id??x.nte_id,instituicao:im.get(String(x.instituicao_id))||null}));
  const procIds=base.map(x=>Number(x.id)).filter(Boolean);let handoffMap=new Map();if(procIds.length){const hr=await c.from('extintas_descredenciamentos').select('id,legalizacao_processo_id,status,etapa_atual').in('legalizacao_processo_id',procIds).neq('status','CANCELADA_ERRO');if(!hr.error)handoffMap=new Map((hr.data||[]).map(h=>[String(h.legalizacao_processo_id),h]));}
  return await Promise.all(base.map(async x=>{const handoff=handoffMap.get(String(x.id))||null;try{return {...x,extintas_chamado_id:handoff?.id||null,extintas_status:handoff?.status||null,extintas_etapa:handoff?.etapa_atual||null,checklist:await garantirChecklistDescredenciamento(x)};}catch(err){console.warn('[Legalização] checklist de descredenciamento indisponível',x.id,err);return {...x,extintas_chamado_id:handoff?.id||null,extintas_status:handoff?.status||null,extintas_etapa:handoff?.etapa_atual||null,checklist:[],checklist_erro:String(err?.message||err||'Falha ao carregar checklist')};}}));
}
async function listarOfertasAtivasDescredenciamento(instituicaoId){
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId);
  const {data,error}=await c.from('legalizacao_ofertas').select('id,instituicao_id,processo_id,etapa_modalidade,curso_tecnico,eixo_tecnologico,ano_inicio_vigencia,ano_fim_vigencia,situacao').eq('instituicao_id',inst.id).order('id',{ascending:true});if(error)throw error;
  return (data||[]).filter(x=>!['DESCREDENCIADA','ENCERRADA','EXTINTA','CANCELADA','INATIVA'].includes(upper(x.situacao)));
}
async function iniciarDescredenciamento(instituicaoId,payload={}){
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId),objeto=upper(payload.objeto_descredenciamento),sei=clean(payload.numero_sei),dataProtocolo=clean(payload.data_protocolo);
  if(!['INSTITUICAO','OFERTA_ENSINO'].includes(objeto))throw new Error('Selecione se o descredenciamento é da instituição ou de oferta de ensino.');if(!sei)throw new Error('O Processo SEI é obrigatório no início do descredenciamento.');if(!dataProtocolo)throw new Error('Informe a data de protocolo do Processo SEI.');
  const dep=upper(inst.dependencia_adm||inst.dependencia||inst.dependencia_administrativa),tipoCadastro=upper(inst.tipo_cadastro),rede=upper(inst.rede),privada=/PRIVAD|PARTICULAR/.test([dep,tipoCadastro,rede].join(' ')),estadual=!privada&&(/ESTADUAL/.test(dep)||rede==='ESTADUAL'||(/PUBLIC/.test(tipoCadastro)&&/ESTADUAL/.test(rede)));
  if(objeto==='INSTITUICAO'&&estadual&&!podeGerirDoe())throw new Error('Pedido de Paralisação de escola estadual é exclusivo dos perfis MASTER e SEC.');
  let subtipo=upper(payload.subtipo);if(objeto==='INSTITUICAO'&&estadual)subtipo='ESTADUAL';if(objeto==='INSTITUICAO'&&subtipo==='COMPULSORIO')throw new Error('Descredenciamento compulsório deve ser iniciado exclusivamente no módulo Escolas Extintas.');if(objeto==='INSTITUICAO'&&!estadual&&subtipo!=='VOLUNTARIO')throw new Error('Na Legalização Escolar, selecione descredenciamento voluntário.');if(objeto==='OFERTA_ENSINO')subtipo='RETIRADA_OFERTA';
  const {data:exist,error:ee}=await c.from('legalizacao_processos').select('id,status,objeto_descredenciamento').eq('instituicao_id',inst.id).eq('tipo','DESCREDENCIAMENTO').limit(50);if(ee)throw ee;
  if(objeto==='INSTITUICAO'&&(exist||[]).some(x=>!['CONCLUIDO','ARQUIVADO','CANCELADO'].includes(upper(x.status))&&upper(x.objeto_descredenciamento||'INSTITUICAO')==='INSTITUICAO'))throw new Error('Já existe descredenciamento institucional ativo para esta instituição.');
  const ofertas=await listarOfertasAtivasDescredenciamento(inst.id),selecionadas=objeto==='INSTITUICAO'?ofertas:ofertas.filter(x=>String(x.id)===String(payload.oferta_id));if(objeto==='OFERTA_ENSINO'&&!selecionadas.length)throw new Error('Selecione uma oferta de ensino ativa para descredenciar.');
  const registro={instituicao_id:inst.id,nte_id:inst.nte_id,tipo:'DESCREDENCIAMENTO',subtipo,numero_sei:sei,data_protocolo:dataProtocolo,status:'EM_ANDAMENTO',etapa_atual:objeto==='INSTITUICAO'&&estadual?'PEDIDO_PARALISACAO':'ANALISE_DOCUMENTAL',prazo_etapa:clean(payload.prazo_etapa),observacao:clean(payload.observacao),objeto_descredenciamento:objeto,procedimento_origem:objeto==='INSTITUICAO'&&estadual?'PEDIDO_PARALISACAO':'DESCREDENCIAMENTO',responsavel_id:currentUserId(),criado_por_id:currentUserId(),atualizado_por_id:currentUserId()};const {data:p,error}=await c.from('legalizacao_processos').insert(registro).select('*').single();if(error)throw error;
  if(selecionadas.length){const snaps=selecionadas.map(o=>({processo_id:p.id,instituicao_id:inst.id,oferta_id:o.id,etapa_modalidade:o.etapa_modalidade||null,curso_tecnico:o.curso_tecnico||null,eixo_tecnologico:o.eixo_tecnologico||null,situacao_na_abertura:o.situacao||null,abrangencia:objeto==='INSTITUICAO'?'EXTINCAO_INSTITUCIONAL':'RETIRADA_OFERTA'}));const rs=await c.from('legalizacao_descredenciamento_ofertas').insert(snaps);if(rs.error)throw rs.error;}
  const filtroChecklist=objeto==='INSTITUICAO'?(estadual?'ESTADUAL':subtipo):'RETIRADA_OFERTA';const {data:catalogo,error:ec}=await c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo','DESCREDENCIAMENTO').eq('ativo',true).or(`subtipo_aplicavel.is.null,subtipo_aplicavel.eq.${filtroChecklist}`).order('ordem',{ascending:true});if(ec)throw ec;if((catalogo||[]).length){const rows=catalogo.map(x=>({processo_id:p.id,catalogo_id:x.id,status:'NAO_APRESENTADO'}));const {error:er}=await c.from('legalizacao_checklist_processo').insert(rows);if(er)throw er;}
  if(objeto==='INSTITUICAO')await c.from('legalizacao_instituicoes').update({situacao_regulatoria:estadual?'EM_PARALISACAO':'EM_DESCREDENCIAMENTO',atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',inst.id);
  const desc=objeto==='INSTITUICAO'?(estadual?'Pedido de paralisação estadual iniciado.':`Descredenciamento institucional ${subtipo==='VOLUNTARIO'?'voluntário':'compulsório'} iniciado.`):'Descredenciamento de oferta de ensino iniciado.';await historicoProcesso(p.id,'ABERTURA_DESCREDENCIAMENTO',desc,{numero_sei:sei,data_protocolo:dataProtocolo,objeto,ofertas:selecionadas.map(x=>x.id)});resumoCache=null;return {...p,ofertas_abrangidas:selecionadas};
}
async function encaminharDescredenciamentoParaExtintas(processoId){
  assertAccess();const c=client(),uid=currentUserId();if(uid==null)throw new Error('Usuário da sessão não identificado.');
  const {data,error}=await c.rpc('sigee_extintas_receber_descredenciamento',{p_processo_id:Number(processoId),p_usuario_id:String(uid)});
  if(error){const msg=String(error?.message||error||'');if(/could not find the function|sigee_extintas_receber_descredenciamento/i.test(msg))throw new Error('Instale o SQL de integração com Escolas Extintas antes de encaminhar o processo.');throw error;}
  return Array.isArray(data)?data[0]:data;
}
function normalizarCatalogoOfertas(lista=[]){
  const rows=[...(lista||[])];
  const codigos=new Set(rows.map(x=>upper(x.codigo)));
  const ocultar=new Set();
  // Catálogo legado e catálogo atual coexistem no banco. A UI usa uma opção canônica
  // por etapa, preservando os IDs antigos para vínculos históricos já existentes.
  if(codigos.has('ENSINO_FUNDAMENTAL_I'))ocultar.add('EF_ANOS_INICIAIS');
  if(codigos.has('ENSINO_FUNDAMENTAL_II'))ocultar.add('EF_ANOS_FINAIS');
  if(codigos.has('EDUCACAO_INFANTIL')){ocultar.add('EI_CRECHE');ocultar.add('EI_PRE_ESCOLA');}
  if(codigos.has('EDUCACAO_PROFISSIONAL_TECNICA'))ocultar.add('EPT_TECNICO');
  return rows.filter(x=>!ocultar.has(upper(x.codigo)));
}
function textoRegulatorioOferta(x={}){return upper([x.codigo,x.nome,x.titulo,x.descricao,x.etapa,x.modalidade,x.etapa_modalidade,x.grupo,x.tipo_processo,x.subtipo_aplicavel].filter(Boolean).join(' '));}
function chaveEtapaOferta(x={}){
  const t=textoRegulatorioOferta(x);
  if(/(^|[^A-Z0-9])EF1([^A-Z0-9]|$)|FUNDAMENTAL I([^I]|$)|ANOS INICIAIS/.test(t))return'EF1';
  if(/(^|[^A-Z0-9])EF2([^A-Z0-9]|$)|FUNDAMENTAL II|ANOS FINAIS/.test(t))return'EF2';
  if(/(^|[^A-Z0-9])EM([^A-Z0-9]|$)|ENSINO MEDIO/.test(t))return'EM';
  if(/EDUCACAO INFANTIL|CRECHE|PRE.?ESCOLA/.test(t))return'EI';
  if(/TECNIC|PROFISSIONAL/.test(t))return'EPT';
  return null;
}
function atoRequisitoOferta(r={}){
  const t=textoRegulatorioOferta(r);
  if(/RENOVACAO.?RECONHECIMENTO/.test(t))return'RENOVACAO_RECONHECIMENTO';
  if(/RENOVACAO/.test(t))return'RENOVACAO';
  if(/RECONHECIMENTO/.test(t))return'RECONHECIMENTO';
  if(/AUTORIZACAO/.test(t))return'AUTORIZACAO';
  return null;
}
function requisitoOfertaAplicavel(r,catalogoSelecionado=[],ato='AUTORIZACAO'){
  const selecionados=(catalogoSelecionado||[]).filter(Boolean),ids=new Set(selecionados.map(o=>String(o.id))),rid=r?.oferta_catalogo_id;
  // RC12.0.10A.36.3.22: o tipo do ato é uma barreira obrigatória.
  // Antes, requisitos vinculados diretamente a uma oferta (oferta_catalogo_id)
  // retornavam true antes desta validação, permitindo RENOVACAO em AUTORIZACAO.
  const atoReq=atoRequisitoOferta(r),atoProc=upper(ato||'AUTORIZACAO');
  if(atoReq){
    if(atoProc==='RENOVACAO_RECONHECIMENTO'){if(!['RENOVACAO_RECONHECIMENTO','RENOVACAO','RECONHECIMENTO'].includes(atoReq))return false;}
    else if(atoReq!==atoProc)return false;
  }
  if(rid!=null&&rid!==''&&!ids.has(String(rid)))return false;
  const etapaReq=chaveEtapaOferta(r);if(!etapaReq)return true;
  return selecionados.some(o=>chaveEtapaOferta(o)===etapaReq);
}
const CATALOGO_MESTRE_CURSOS_TECNICOS=[
{curso_tecnico:"Técnico em Agente Comunitário de Saúde",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Análises Clínicas",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Citopatologia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Controle Ambiental",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Cuidados de Idosos",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Dependência Química",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Enfermagem",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Equipamentos Biomédicos",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Estética",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Farmácia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Gerência em Saúde",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Hemoterapia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Imobilizações Ortopédicas",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Imagem Pessoal",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Massoterapia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Meio Ambiente",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Meteorologia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Necropsia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Nutrição e Dietética",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Óptica",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Órteses e Próteses",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Podologia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Prótese Dentária",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Radiologia",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Registros e Informações em Saúde",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Saúde Bucal",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Vigilância em Saúde",eixo_tecnologico:"Ambiente e Saúde"},
{curso_tecnico:"Técnico em Análises Químicas",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Automação Industrial",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Eletroeletrônica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Eletrônica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Eletrotécnica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Eletromecânica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Fabricação Mecânica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Fundição",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Instrumentação Industrial",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção Aeronáutica em Aviônicos",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção Aeronáutica em Célula",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção Aeronáutica em Grupo Motopropulsor",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção Automotiva",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção de Máquinas Industriais",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção de Máquinas Navais",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Manutenção de Sistemas Metroferroviários",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Mecânica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Mecânica de Precisão",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Mecatrônica",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Metalurgia",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Metrologia",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Refrigeração e Climatização",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Sistemas a Gás",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Sistemas de Energia Renovável",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Soldagem",eixo_tecnologico:"Controle e Processos Industriais"},
{curso_tecnico:"Técnico em Alimentação Escolar",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Biblioteconomia",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Brinquedoteca",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Desenvolvimento Comunitário",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Infraestrutura Escolar",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Laboratório de Ciências da Natureza",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Ludoteca",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Multimeios Didáticos",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Orientação Comunitária",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Produção de Materiais Didáticos Bilíngues em Libras/Língua Portuguesa",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Secretaria Escolar",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Tradução e Interpretação de Libras",eixo_tecnologico:"Desenvolvimento Educacional e Social"},
{curso_tecnico:"Técnico em Administração",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Comércio",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Comércio Exterior",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Condomínio",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Contabilidade",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Cooperativismo",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Finanças",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Logística",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Marketing",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Qualidade",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Recursos Humanos",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Secretariado",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Seguros",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Serviços Jurídicos",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Serviços Públicos",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Transações Imobiliárias",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Vendas",eixo_tecnologico:"Gestão e Negócios"},
{curso_tecnico:"Técnico em Computação Gráfica",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Desenvolvimento de Sistemas",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Informática",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Informática para Internet",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Manutenção e Suporte em Informática",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Programação de Jogos Digitais",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Redes de Computadores",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Sistemas de Comutação",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Sistemas de Transmissão",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Telecomunicações",eixo_tecnologico:"Informação e Comunicação"},
{curso_tecnico:"Técnico em Aeroportuário",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Agrimensura",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Carpintaria",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Desenho de Construção Civil",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Edificações",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Estradas",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Geodésia e Cartografia",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Geoprocessamento",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Hidrologia",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Portos",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Saneamento",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Trânsito",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Transporte Aquaviário",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Transporte de Cargas",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Transporte Metroferroviário",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Transporte Rodoviário",eixo_tecnologico:"Infraestrutura"},
{curso_tecnico:"Técnico em Artilharia",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Aviação",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Comunicações Aeronáuticas",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Controle de Tráfego Aéreo",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Desenho Militar",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Eletricidade e Instrumentos Aeronáuticos",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Equipamentos de Voo",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Estrutura e Pintura de Aeronaves",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Fotointeligência",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Guarda e Segurança",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Hidrografia",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Informações Aeronáuticas",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Manobras e Equipamentos de Convés",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Material Bélico",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Mecânica de Aeronaves",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Mergulho",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Operação de Radar",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Operação de Sonar",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Sinais Navais",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Suprimento",eixo_tecnologico:"Militar"},
{curso_tecnico:"Técnico em Agroindústria",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Alimentos",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Apicultura",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Cervejaria",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Confeitaria",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Panificação",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Processamento de Pescado",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Viticultura e Enologia",eixo_tecnologico:"Produção Alimentícia"},
{curso_tecnico:"Técnico em Artes Circenses",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Artes Visuais",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Artesanato",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Canto",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Cenografia",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Composição e Arranjo",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Comunicação Visual",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Conservação e Restauro",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Dança",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design de Calçados",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design de Embalagens",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design de Interiores",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design de Joias",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design de Móveis",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Design Gráfico",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Estilismo e Coordenação de Moda",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Fabricação de Instrumentos Musicais",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Figurino Cênico",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Instrumento Musical",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Modelagem do Vestuário",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Multimídia",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Museologia",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Paisagismo",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Processos Fotográficos",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Produção Cultural",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Produção de Áudio e Vídeo",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Produção de Moda",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Publicidade",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Rádio e Televisão",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Regência",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Teatro",eixo_tecnologico:"Produção Cultural e Design"},
{curso_tecnico:"Técnico em Açúcar e Álcool",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Biocombustíveis",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Biotecnologia",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Calçados",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Celulose e Papel",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Cerâmica",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Construção Naval",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Curtimento",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Joalheria",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Móveis",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Petróleo e Gás",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Petroquímica",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Planejamento e Controle da Produção",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Plásticos",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Processamento de Madeira",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Processos Gráficos",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Química",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Têxtil",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Vestuário",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Vidro",eixo_tecnologico:"Produção Industrial"},
{curso_tecnico:"Técnico em Agricultura",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Agroecologia",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Agronegócio",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Agropecuária",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Aquicultura",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Cafeicultura",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Florestas",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Fruticultura",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Geologia",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Mineração",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Pesca",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Recursos Minerais",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Recursos Pesqueiros",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Zootecnia",eixo_tecnologico:"Recursos Naturais"},
{curso_tecnico:"Técnico em Defesa Civil",eixo_tecnologico:"Segurança"},
{curso_tecnico:"Técnico em Segurança do Trabalho",eixo_tecnologico:"Segurança"},
{curso_tecnico:"Técnico em Agenciamento de Viagem",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Cozinha",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Eventos",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Guia de Turismo",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Hospedagem",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Lazer",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"},
{curso_tecnico:"Técnico em Serviços de Restaurante e Bar",eixo_tecnologico:"Turismo, Hospitalidade e Lazer"}
];
function chaveCanonicaCursoTecnico(v){return normalizarOfertaAto(v).replace(/^TECNICO\s+EM\s+/,'').replace(/^CURSO\s+TECNICO\s+EM\s+/,'').trim();}
async function listarCatalogoCursosTecnicos(){
  assertAccess();const c=client(),map=new Map(),add=(curso,eixo,fonte='SIGEE')=>{curso=clean(curso);eixo=clean(eixo);if(!curso||!eixo)return;const k=chaveCanonicaCursoTecnico(curso);if(!map.has(k)||fonte==='CNCT')map.set(k,{curso_tecnico:curso,eixo_tecnologico:eixo,fonte});};
  for(const x of CATALOGO_MESTRE_CURSOS_TECNICOS)add(x.curso_tecnico,x.eixo_tecnologico,'CNCT');
  const consultas=await Promise.allSettled([
    c.from('legalizacao_ofertas').select('curso_tecnico,eixo_tecnologico').not('curso_tecnico','is',null).not('eixo_tecnologico','is',null).limit(5000),
    c.from('legalizacao_processos_ofertas').select('curso_nome,eixo_tecnologico').not('curso_nome','is',null).not('eixo_tecnologico','is',null).limit(5000)
  ]);
  consultas.forEach((r,i)=>{
    if(r.status!=='fulfilled'||r.value?.error){console.warn('[Legalização] Enriquecimento opcional do catálogo indisponível',i,r.status==='fulfilled'?r.value.error:r.reason);return;}
    for(const o of r.value.data||[])add(i===0?o.curso_tecnico:o.curso_nome,o.eixo_tecnologico);
  });
  return [...map.values()].sort((m,n)=>m.curso_tecnico.localeCompare(n.curso_tecnico,'pt-BR'));
}
async function buscarTodasPaginasDoe(criarConsulta,{tamanho=500,maxPaginas=100}={}){
  const registros=[];
  for(let pagina=0;pagina<maxPaginas;pagina++){
    const inicio=pagina*tamanho;
    const {data,error}=await criarConsulta().range(inicio,inicio+tamanho-1);
    if(error)throw error;
    const lote=data||[];registros.push(...lote);
    if(lote.length<tamanho)return registros;
  }
  throw new Error('Consulta DOE ultrapassou o limite de paginação segura; reconciliação interrompida para evitar dados truncados.');
}
async function identificarCursosTecnicosNaEvidencia(r,legal=null){
  const bruto=limparMetadadosInternosDoe([r?.detalhe,legal?.detalhe].filter(Boolean).join('\n')),catalogo=await listarCatalogoCursosTecnicos(),achados=[];
  const esp=bruto.match(/Especializa(?:ç|c)[aã]o\s+T[eé]cnica(?:\s+de\s+N[ií]vel\s+M[eé]dio)?\s+em\s+([^,;.\n]+)/i),eixo=bruto.match(/Eixo\s+Tecnol[oó]gico\s+([^,;.\n]+)/i);
  if(esp){const nome=`Especialização Técnica em ${clean(esp[1])}`,ax=clean(eixo?.[1])||'';if(nome&&ax)achados.push({curso_tecnico:nome,eixo_tecnologico:ax,fonte:'ATO_DOE'});}
  const candidatos=[],rx=[/Curso\s+de\s+Educa(?:ç|c)[aã]o\s+Profissional\s+T[eé]cnica\s+de\s+N[ií]vel\s+M[eé]dio\s+em\s+([^,;.\n]+)/gi,/Curso\s+T[eé]cnico(?:\s+de\s+N[ií]vel\s+M[eé]dio)?\s+em\s+([^,;.\n]+)/gi];
  for(const reCurso of rx){let m;while((m=reCurso.exec(bruto))!==null)candidatos.push(clean(m[1]));}
  for(const nomeExtraido of candidatos){const k=chaveCanonicaCursoTecnico(nomeExtraido),hit=catalogo.find(c=>chaveCanonicaCursoTecnico(c.curso_tecnico)===k);if(hit)achados.push(hit);}
  const vistos=new Set();return achados.filter(x=>{const k=chaveCanonicaCursoTecnico(x.curso_tecnico);if(vistos.has(k))return false;vistos.add(k);return true;});
}
async function listarCatalogoOfertas(){
  assertAccess();const c=client();const {data,error}=await c.from('legalizacao_oferta_catalogo').select('*').eq('ativo',true).order('ordem',{ascending:true});if(error)throw error;return normalizarCatalogoOfertas(data||[]);
}
async function vincularOfertasAoCredenciamento(processo,inst,payload={}){
  const c=client(),raw=Array.isArray(payload.oferta_catalogo_ids)?payload.oferta_catalogo_ids:[payload.oferta_catalogo_ids],ids=[...new Set(raw.map(Number).filter(Boolean))];if(!ids.length)return{ofertas:[],requisitos_gerados:0};
  const {data:catalogo,error:ec}=await c.from('legalizacao_oferta_catalogo').select('*').in('id',ids).eq('ativo',true);if(ec)throw ec;if((catalogo||[]).length!==ids.length)throw new Error('Uma ou mais ofertas selecionadas não estão disponíveis no catálogo regulatório.');
  const regime=upper(processo.regime_educacional||'EDUCACAO_BASICA'),ehProf=o=>{const t=upper([o.codigo,o.nome,o.titulo,o.descricao,o.etapa,o.modalidade,o.etapa_modalidade,o.grupo].filter(Boolean).join(' '));return t.includes('TECNIC')||t.includes('PROFISSIONAL')||o.exige_curso_especifico===true;};if(regime==='EDUCACAO_PROFISSIONAL_TECNICA'&&(catalogo||[]).some(o=>!ehProf(o)))throw new Error('Neste credenciamento selecione somente curso(s) da Educação Profissional Técnica.');if(regime==='EDUCACAO_BASICA'&&(catalogo||[]).some(ehProf))throw new Error('Curso técnico exige Credenciamento de Educação Profissional Técnica de Nível Médio, em regime regulatório próprio.');
  const exigeCurso=(catalogo||[]).some(o=>o.exige_curso_especifico===true),cursoNome=clean(payload.curso_nome),eixo=clean(payload.eixo_tecnologico),forma=upper(payload.forma_articulacao);if(exigeCurso&&!cursoNome)throw new Error('Informe o nome do curso técnico para a oferta de Educação Profissional.');if(exigeCurso&&!['INTEGRADA','CONCOMITANTE','SUBSEQUENTE'].includes(forma))throw new Error('Informe a forma de articulação do curso técnico.');if(forma==='INTEGRADA'&&!redeEstadual(inst))throw new Error('Ensino Médio integrado à Educação Profissional está habilitado neste fluxo somente para instituições da Rede Estadual.');
  const {data:exist,error:ee}=await c.from('legalizacao_processos_ofertas').select('id,oferta_catalogo_id,curso_nome').eq('processo_id',processo.id);if(ee)throw ee;const existentes=exist||[],novos=[];
  for(const id of ids){const oc=(catalogo||[]).find(o=>Number(o.id)===Number(id)),cn=oc?.exige_curso_especifico?cursoNome:null;const dup=existentes.some(x=>Number(x.oferta_catalogo_id)===Number(id)&&String(x.curso_nome||'').trim().toUpperCase()===String(cn||'').trim().toUpperCase());if(!dup)novos.push({processo_id:processo.id,instituicao_id:inst.id,oferta_catalogo_id:id,curso_nome:cn,eixo_tecnologico:oc?.exige_curso_especifico?eixo:null,detalhamento_oferta:{modalidades:[...new Set((Array.isArray(payload.modalidades)?payload.modalidades:(payload.modalidades?[payload.modalidades]:[])).map(clean).filter(Boolean))],forma_articulacao:exigeCurso?forma:null},status:'EM_ANALISE'});}
  if(novos.length){const {error:ev}=await c.from('legalizacao_processos_ofertas').insert(novos);if(ev)throw ev;}
  const {data:reqCat,error:er}=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').eq('ativo',true).or(`oferta_catalogo_id.is.null,oferta_catalogo_id.in.(${ids.join(',')})`).order('ordem',{ascending:true});if(er)throw er;
  const requisitosAplicaveis=(reqCat||[]).filter(r=>requisitoOfertaAplicavel(r,catalogo||[],'AUTORIZACAO'));
  const unicos=new Map();for(const r of requisitosAplicaveis){const chave=String(r.id);if(!unicos.has(chave))unicos.set(chave,r);}const reqRows=[...unicos.values()].map(r=>({processo_id:processo.id,instituicao_id:inst.id,requisito_catalogo_id:r.id,status:'NAO_APRESENTADO'}));
  if(reqRows.length){const {error:erp}=await c.from('legalizacao_oferta_requisitos_processo').upsert(reqRows,{onConflict:'processo_id,requisito_catalogo_id',ignoreDuplicates:true});if(erp)throw erp;}
  return{ofertas:catalogo||[],requisitos_gerados:reqRows.length,novas_ofertas:novos.length};
}
async function adicionarOfertasCredenciamento(processoId,payload={}){
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('id',processoId).eq('tipo','CREDENCIAMENTO');q=scoped(q);const {data:p,error}=await q.maybeSingle();if(error)throw error;if(!p)throw new Error('Credenciamento não localizado na sua abrangência.');if(['CONCLUIDO','ARQUIVADO','CANCELADO'].includes(upper(p.status)))throw new Error('O credenciamento já está encerrado.');const inst=await oneScoped('legalizacao_instituicoes',p.instituicao_id);const r=await vincularOfertasAoCredenciamento(p,inst,payload);await historicoProcesso(p.id,'OFERTAS_ADICIONADAS','Oferta(s) adicionada(s) ao ato de credenciamento.',{ofertas:r.ofertas.map(o=>o.codigo),novas:r.novas_ofertas});return r;
}
async function atualizarRequisitoOferta(itemId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client(),status=upper(payload.status),valid=['NAO_APRESENTADO','APRESENTADO','EM_ANALISE','CONFORME','NAO_CONFORME','NAO_SE_APLICA'];if(!valid.includes(status))throw new Error('Situação de requisito inválida.');const {data:ant,error:ea}=await c.from('legalizacao_oferta_requisitos_processo').select('*').eq('id',itemId).single();if(ea)throw ea;const {data:p,error:ep}=await c.from('legalizacao_processos').select('id,nte_id,etapa_atual').eq('id',ant.processo_id).single();if(ep)throw ep;if(!master()&&Number(p.nte_id)!==Number(nteId()))throw new Error('Item fora da sua abrangência.');if(!master()&&!sec()&&['AGUARDANDO_INSPECAO','INSPECAO','ANALISE_FINAL','AGUARDANDO_PUBLICACAO','PUBLICADO','CREDENCIAMENTO_CONCLUIDO'].includes(upper(p.etapa_atual)))throw new Error('A etapa anterior está concluída e bloqueada para edição.');const {data,error}=await c.from('legalizacao_oferta_requisitos_processo').update({status,observacao:clean(payload.observacao),analisado_por_id:currentUserId(),analisado_em:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',itemId).select('*').single();if(error)throw error;await tentarAvancoAutomaticoInspecao(ant.processo_id);return data;
}
async function listarProcessosOfertaRegulatorios(){
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').in('tipo',['AUTORIZACAO','RENOVACAO']).order('updated_at',{ascending:false}).limit(500);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[],pids=lista.map(x=>x.id),iids=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))];let vinc=[],inst=[],cat=[],req=[];
  if(pids.length){let r=await c.from('legalizacao_processos_ofertas').select('*').in('processo_id',pids);if(r.error)throw r.error;vinc=r.data||[];r=await c.from('legalizacao_oferta_requisitos_processo').select('id,processo_id,requisito_catalogo_id,status').in('processo_id',pids);if(!r.error)req=r.data||[];}
  if(iids.length){const r=await c.from('legalizacao_instituicoes').select('id,nome_instituicao,tipo_cadastro,rede').in('id',iids);if(!r.error)inst=r.data||[];}
  const cids=[...new Set(vinc.map(x=>x.oferta_catalogo_id).filter(Boolean))];if(cids.length){const r=await c.from('legalizacao_oferta_catalogo').select('*').in('id',cids);if(!r.error)cat=r.data||[];}
  const im=new Map(inst.map(x=>[String(x.id),x])),cm=new Map(cat.map(x=>[String(x.id),x]));
  return lista.map(x=>{const ofertas=vinc.filter(v=>String(v.processo_id)===String(x.id)).map(v=>({...v,catalogo:cm.get(String(v.oferta_catalogo_id))||null}));const requisitos=req.filter(r=>String(r.processo_id)===String(x.id));return {...x,instituicao:im.get(String(x.instituicao_id))||null,ofertas,requisitos};});
}
function competenciaProcedimentoOferta(catalogo=[]){
  const texto=(catalogo||[]).map(o=>[o.codigo,o.nome,o.titulo,o.descricao,o.etapa,o.modalidade,o.etapa_modalidade,o.grupo].filter(Boolean).join(' ')).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  if(/ENSINO MEDIO|MEDIO/.test(texto))return{competencia_regulatoria:'CEE_BA',orgao_instrutor:'SEC_BA'};
  if(/FUNDAMENTAL|ANOS INICIAIS|ANOS FINAIS/.test(texto))return{competencia_regulatoria:'NTE',orgao_instrutor:'NTE'};
  if(/EDUCACAO INFANTIL|INFANTIL/.test(texto))return{competencia_regulatoria:'MUNICIPAL',orgao_instrutor:'MUNICIPIO'};
  return{competencia_regulatoria:'A_DEFINIR',orgao_instrutor:'SEC_BA'};
}
async function iniciarProcedimentoOferta(instituicaoId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId);
  const subtipo=upper(payload.subtipo||'AUTORIZACAO'),validos=['AUTORIZACAO','RENOVACAO','RECONHECIMENTO','RENOVACAO_RECONHECIMENTO'];if(!validos.includes(subtipo))throw new Error('Tipo de procedimento de oferta inválido.');
  if(subtipo==='AUTORIZACAO'){
    if(!intOrNull(payload.ano_base_matriculas))throw new Error('Ano-base é obrigatório para a autorização.');
    for(const [rotulo,pfx] of [['Diretor','diretor'],['Secretário(a)','secretario']]){if(!clean(payload[pfx+'_nome'])||!clean(payload[pfx+'_email']))throw new Error(`Preencha nome e e-mail do ${rotulo.toLowerCase()}.`);if(!cpfValido(payload[pfx+'_cpf']))throw new Error(`CPF do ${rotulo.toLowerCase()} inválido.`);if(!telefoneValido(payload[pfx+'_whatsapp'],true))throw new Error(`WhatsApp do ${rotulo.toLowerCase()} inválido.`);}
  }
  const ids=[...new Set((Array.isArray(payload.oferta_catalogo_ids)?payload.oferta_catalogo_ids:[payload.oferta_catalogo_ids]).map(Number).filter(Boolean))];if(!ids.length)throw new Error('Selecione ao menos uma etapa/modalidade para o procedimento.');
  const {data:catalogo,error:ec}=await c.from('legalizacao_oferta_catalogo').select('*').in('id',ids).eq('ativo',true);if(ec)throw ec;if((catalogo||[]).length!==ids.length)throw new Error('Uma ou mais ofertas selecionadas não estão disponíveis no catálogo regulatório.');const exigeCurso=(catalogo||[]).some(o=>o.exige_curso_especifico===true),cursoNome=clean(payload.curso_nome),eixo=clean(payload.eixo_tecnologico),forma=upper(payload.forma_articulacao);if(exigeCurso&&!cursoNome)throw new Error('Informe o nome do curso técnico para a oferta de Educação Profissional.');if(exigeCurso&&!['INTEGRADA','CONCOMITANTE','SUBSEQUENTE'].includes(forma))throw new Error('Informe a forma de articulação do curso técnico.');if(forma==='INTEGRADA'&&!redeEstadual(inst))throw new Error('Ensino Médio integrado à Educação Profissional está habilitado neste fluxo somente para instituições da Rede Estadual.');
  const competencia=competenciaProcedimentoOferta(catalogo||[]);const tipoProcesso=['RENOVACAO','RENOVACAO_RECONHECIMENTO'].includes(subtipo)?'RENOVACAO':'AUTORIZACAO';const base={instituicao_id:inst.id,nte_id:inst.nte_id,tipo:tipoProcesso,subtipo,numero_sei:null,competencia_regulatoria:competencia.competencia_regulatoria,orgao_instrutor:competencia.orgao_instrutor,status:'EM_ANDAMENTO',etapa_atual:'INSTRUCAO_DOCUMENTAL',data_protocolo:null,prazo_etapa:clean(payload.prazo_etapa),observacao:clean(payload.observacao),responsavel_id:currentUserId(),criado_por_id:currentUserId(),atualizado_por_id:currentUserId()};
  const {data:p,error:ep}=await c.from('legalizacao_processos').insert(base).select('*').single();if(ep)throw ep;
  if(subtipo==='AUTORIZACAO'){
    const {error:ua}=await c.from('legalizacao_instituicoes').update({ano_base_matriculas:intOrNull(payload.ano_base_matriculas),atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',inst.id);if(ua)throw ua;
    for(const tipoResp of ['DIRETOR','SECRETARIO']){const pfx=tipoResp==='DIRETOR'?'diretor':'secretario',resp={tipo:tipoResp,nome:clean(payload[pfx+'_nome']),cpf:digits(payload[pfx+'_cpf'],11),telefone:null,whatsapp:digits(payload[pfx+'_whatsapp'],11),email:clean(payload[pfx+'_email'])};const rr=await c.from('legalizacao_responsaveis').select('id').eq('instituicao_id',inst.id).eq('tipo',tipoResp).order('created_at',{ascending:false}).limit(1);if(rr.error)throw rr.error;if(rr.data?.[0]){const ur=await c.from('legalizacao_responsaveis').update(resp).eq('id',rr.data[0].id);if(ur.error)throw ur.error;}else{const ir=await c.from('legalizacao_responsaveis').insert({instituicao_id:inst.id,...resp});if(ir.error)throw ir.error;}}
  }
  let aberturaConcluida=false;
  try{
    const vinculos=ids.map(id=>{const oc=(catalogo||[]).find(o=>Number(o.id)===Number(id));return {processo_id:p.id,instituicao_id:inst.id,oferta_catalogo_id:id,curso_nome:oc?.exige_curso_especifico?cursoNome:null,eixo_tecnologico:oc?.exige_curso_especifico?eixo:null,detalhamento_oferta:{modalidades:[...new Set((Array.isArray(payload.modalidades)?payload.modalidades:(payload.modalidades?[payload.modalidades]:[])).map(clean).filter(Boolean))],forma_articulacao:exigeCurso?forma:null},status:'EM_ANALISE'};});const {error:ev}=await c.from('legalizacao_processos_ofertas').insert(vinculos);if(ev)throw ev;
    const {data:reqCat,error:er}=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').eq('ativo',true).or(`oferta_catalogo_id.is.null,oferta_catalogo_id.in.(${ids.join(',')})`).order('ordem',{ascending:true});if(er)throw er;
    const requisitosAplicaveis=(reqCat||[]).filter(r=>requisitoOfertaAplicavel(r,catalogo||[],subtipo));const unicos=new Map();for(const r of requisitosAplicaveis){const chave=String(r.codigo||r.id);if(!unicos.has(chave)||r.oferta_catalogo_id)unicos.set(chave,r);}const reqRows=[...unicos.values()].map(r=>({processo_id:p.id,instituicao_id:inst.id,requisito_catalogo_id:r.id,status:'NAO_APRESENTADO'}));if(reqRows.length){const {error:erp}=await c.from('legalizacao_oferta_requisitos_processo').insert(reqRows);if(erp)throw erp;}
    await historicoProcesso(p.id,'ABERTURA_OFERTA','Procedimento de oferta criado com etapas/modalidades e requisitos parametrizados.',{numero_sei:null,subtipo,ofertas:(catalogo||[]).map(o=>o.codigo),requisitos:reqRows.length,competencia:competencia.competencia_regulatoria,regra_sei:'ULTIMA_ETAPA',ano_base:subtipo==='AUTORIZACAO'?intOrNull(payload.ano_base_matriculas):null});
    aberturaConcluida=true;resumoCache=null;return {...p,ofertas:catalogo||[],requisitos_gerados:reqRows.length,competencia};
  }catch(err){
    // A abertura é lógica/transacional no cliente: se qualquer etapa filha falhar, remove o processo recém-criado.
    try{await c.from('legalizacao_oferta_requisitos_processo').delete().eq('processo_id',p.id);}catch(_){ }
    try{await c.from('legalizacao_processos_historico').delete().eq('processo_id',p.id);}catch(_){ }
    try{await c.from('legalizacao_processos_ofertas').delete().eq('processo_id',p.id);}catch(_){ }
    try{await c.from('legalizacao_processos').delete().eq('id',p.id);}catch(_){ }
    const msg=String(err?.message||err||'Falha ao concluir abertura do procedimento.');
    throw new Error(msg+' O procedimento incompleto foi revertido automaticamente.');
  }finally{if(!aberturaConcluida)resumoCache=null;}
}

async function listarOfertasRegulatorias(){
  assertAccess();const inst=await listarInstituicoes();const lista=await safeChildren('legalizacao_ofertas','id,instituicao_id,processo_id,etapa_modalidade,curso_tecnico,eixo_tecnologico,ano_inicio_vigencia,ano_fim_vigencia,situacao,updated_at',inst);const im=new Map(inst.map(x=>[String(x.id),x]));return lista.map(x=>({...x,instituicao:im.get(String(x.instituicao_id))||null}));
}
async function listarCarimbosRegulatorios(){
  assertAccess();const inst=await listarInstituicoes();const lista=await safeChildren('legalizacao_autorizacoes_carimbo','id,instituicao_id,responsavel_id,tipo,ano_inicio,ano_fim,situacao,numero_sei,updated_at',inst);const im=new Map(inst.map(x=>[String(x.id),x]));const rids=[...new Set(lista.map(x=>x.responsavel_id).filter(Boolean))];let resp=[];if(rids.length){const c=client(),r=await c.from('legalizacao_responsaveis').select('id,nome,tipo').in('id',rids);if(!r.error)resp=r.data||[];}const rm=new Map(resp.map(x=>[String(x.id),x]));return lista.map(x=>({...x,instituicao:im.get(String(x.instituicao_id))||null,responsavel:rm.get(String(x.responsavel_id))||null}));
}

let atosControleCache=null,atosControleCacheEm=0;const ATOS_CONTROLE_TTL=120000;
async function listarAtosHistoricosControle(force=false,limit=1200){
  assertAccess();if(!force&&atosControleCache&&Date.now()-atosControleCacheEm<ATOS_CONTROLE_TTL)return atosControleCache;
  const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');const lim=Math.min(2500,Math.max(100,intOrNull(limit)||1200));
  const {data,error}=await c.from('legalizacao_atos_legais').select('id,instituicao_id,escola_id,ato,tipo_ato,numero_ato,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,detalhe,fonte,situacao_registro,created_at').order('data_publicacao',{ascending:false,nullsFirst:false}).limit(lim);if(error)throw error;
  const atos=data||[],ids=[...new Set(atos.map(x=>Number(x.instituicao_id)).filter(Boolean))],inst=[];
  for(let i=0;i<ids.length;i+=300){let q=c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,tipo_cadastro,rede,municipio,cod_inep').in('id',ids.slice(i,i+300));q=scoped(q);const r=await q;if(r.error)throw r.error;inst.push(...(r.data||[]));}
  const im=new Map(inst.map(x=>[String(x.id),x]));atosControleCache=atos.filter(x=>im.has(String(x.instituicao_id))).map(x=>({...x,instituicao:im.get(String(x.instituicao_id))}));atosControleCacheEm=Date.now();return atosControleCache;
}

async function listarBasePendenciasRegulatorias(){
  assertAccess();const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');
  const instituicoes=[];const lote=1000;let inicio=0;
  while(true){
    let q=c.from('legalizacao_catalogo_v').select('prontuario_id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,municipio,tipo_cadastro,rede,situacao_regulatoria,dados_importados_status').order('nome_instituicao',{ascending:true});q=scoped(q);
    const {data,error}=await q.range(inicio,inicio+lote-1);if(error)throw error;const rows=data||[];instituicoes.push(...rows);if(rows.length<lote)break;inicio+=lote;
  }
  const prontuarios=[...new Set(instituicoes.map(x=>Number(x.prontuario_id)).filter(Boolean))];const atos=[];
  for(let i=0;i<prontuarios.length;i+=500){
    const ids=prontuarios.slice(i,i+500);const {data,error}=await c.from('legalizacao_atos_legais').select('id,instituicao_id,ato,tipo_ato,numero_ato,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,detalhe,fonte,situacao_registro,created_at').in('instituicao_id',ids).limit(10000);if(error)throw error;atos.push(...(data||[]));
  }
  return{instituicoes,atos,gerado_em:new Date().toISOString()};
}
async function listarNtes(){const c=client();if(!c)return[];const {data,error}=await c.from('ntes_sigee').select('*').order('id',{ascending:true});if(error)return[];return data||[];}

async function listarInspecoesGerais(){
  assertAccess();const c=client();let q=c.from('legalizacao_inspecoes').select('*').order('created_at',{ascending:false}).limit(500);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[];if(!lista.length)return[];
  const instIds=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))],procIds=[...new Set(lista.map(x=>x.processo_id).filter(Boolean))];
  let inst=[],proc=[];if(instIds.length){const r=await c.from('legalizacao_instituicoes').select('id,nome_instituicao,nte_id').in('id',instIds);if(r.error)throw r.error;inst=r.data||[];}if(procIds.length){const r=await c.from('legalizacao_processos').select('id,numero_sei,tipo,status,etapa_atual').in('id',procIds);if(r.error)throw r.error;proc=r.data||[];}
  const im=new Map(inst.map(x=>[String(x.id),x])),pm=new Map(proc.map(x=>[String(x.id),x]));return lista.map(x=>({...x,instituicao:im.get(String(x.instituicao_id))||null,processo:pm.get(String(x.processo_id))||null}));
}
async function listarInspecoesRegulatorias(){
  assertAccess();const c=client();let q=c.from('legalizacao_inspecoes').select('*').or('tipo_inspecao.eq.REGULATORIA,natureza.eq.MANUTENCAO_REGULATORIA').neq('status','EXCLUIDA').order('created_at',{ascending:false}).limit(500);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[];if(!lista.length)return[];
  const ids=lista.map(x=>x.id),instIds=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))],procIds=[...new Set(lista.map(x=>x.processo_id).filter(Boolean))];
  let itens=[],inst=[],proc=[];
  if(ids.length){const r=await c.from('legalizacao_inspecao_itens').select('*').in('inspecao_id',ids).order('ordem',{ascending:true});if(r.error)throw r.error;itens=r.data||[];}
  if(instIds.length){const r=await c.from('legalizacao_instituicoes').select('id,nome_instituicao,nte_id,municipio,cod_inep').in('id',instIds);if(r.error)throw r.error;inst=r.data||[];}
  if(procIds.length){const r=await c.from('legalizacao_processos').select('id,numero_sei,tipo,subtipo,status,etapa_atual').in('id',procIds);if(r.error)throw r.error;proc=r.data||[];}
  const by=new Map();for(const x of itens){const k=String(x.inspecao_id);if(!by.has(k))by.set(k,[]);by.get(k).push(x);}const im=new Map(inst.map(x=>[String(x.id),x])),pm=new Map(proc.map(x=>[String(x.id),x]));
  return lista.map(x=>({...x,itens:by.get(String(x.id))||[],instituicao:im.get(String(x.instituicao_id))||null,processo:pm.get(String(x.processo_id))||null})).filter(x=>{const p=x.processo;if(!p)return false;if(upper(x.status)==='EXCLUIDA')return false;const st=upper(p.status),et=upper(p.etapa_atual);if(['CANCELADO','CANCELADA','CONCLUIDO','ARQUIVADO','PUBLICADO','ATO_PUBLICADO','CREDENCIAMENTO_CONCLUIDO'].includes(st))return false;return et==='AGUARDANDO_INSPECAO';});
}
async function listarHistoricoRegulatorio(){
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('id,instituicao_id,nte_id,tipo,numero_sei,status,etapa_atual,data_protocolo,created_at,updated_at').order('updated_at',{ascending:false}).limit(700);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[];if(!lista.length)return[];
  const instIds=[...new Set(lista.map(x=>x.instituicao_id).filter(Boolean))];let inst=[];if(instIds.length){const r=await c.from('legalizacao_instituicoes').select('id,nome_instituicao,nte_id').in('id',instIds);if(r.error)throw r.error;inst=r.data||[];}const im=new Map(inst.map(x=>[String(x.id),x]));return lista.map(x=>({...x,instituicao:im.get(String(x.instituicao_id))||null}));
}

async function buscarUnidadesEnsinoPublicas(busca='',nteSelecionado=null){
  assertAccess();const c=client();if(!c)return[];const termo=clean(busca),territorial=nteId();
  const nteAlvo=territorial!=null&&territorial!==''?Number(territorial):Number(nteSelecionado||0);
  if(!nteAlvo)return[];
  let q=c.from('escolas_sigee').select('id,cod_mec,nome_escola,nome,municipio,nte_id,dependencia_adm,tipo_unidade,escola_sede_id,ativo').eq('nte_id',nteAlvo).eq('ativo',true).is('escola_sede_id',null).order('nome_escola',{ascending:true}).limit(100);
  if(termo){const safe=termo.replace(/[,()]/g,' ');q=q.or(`nome_escola.ilike.%${safe}%,nome.ilike.%${safe}%,cod_mec.ilike.%${safe}%,municipio.ilike.%${safe}%`);}
  const {data,error}=await q;if(error)throw error;
  return (data||[]).filter(x=>{const d=upper(x.dependencia_adm||''),nome=upper(x.nome_escola||x.nome||'');return d.includes('ESTAD')&&!d.includes('PRIV')&&upper(x.tipo_unidade||'SEDE')!=='ANEXO'&&!x.escola_sede_id&&!/^ANEXO(?:\s|\-|$)/.test(nome)&&Number(x.nte_id)===nteAlvo;});
}

async function criarInstituicao(payload){
  assertAccess();const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');const global=master()||sec(),n=global?payload.nte_id:nteId();if(n==null||n==='')throw new Error('NTE obrigatório.');
  const categoria=upper(payload.categoria_unidade||'INSTITUICAO'),anexo=categoria==='ANEXO';
  const tipo=anexo?'PUBLICA':upper(payload.tipo_cadastro||'PRIVADA'),rede=tipo==='PRIVADA'?'PRIVADA':upper(payload.rede||'ESTADUAL');
  if(!global&&(anexo||tipo!=='PRIVADA'))throw new Error('O perfil Técnico/NTE pode cadastrar somente escolas privadas. Escolas públicas estaduais e Anexos são cadastrados exclusivamente pelos perfis SEC e Master.');
  if(anexo&&!global)throw new Error('O cadastro de Anexo é exclusivo dos perfis SEC e Master.');
  let sede=null;if(anexo){const sedeId=Number(payload.escola_sede_id||0);if(!sedeId)throw new Error('Selecione a unidade de ensino existente à qual o anexo será vinculado.');const sr=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,dependencia_adm,tipo_unidade,ativo').eq('id',sedeId).maybeSingle();if(sr.error)throw sr.error;sede=sr.data;if(!sede)throw new Error('Unidade de ensino vinculada não localizada.');if(upper(sede.tipo_unidade)==='ANEXO')throw new Error('Um anexo não pode ser vinculado a outro anexo.');const dep=upper(sede.dependencia_adm||'');if(!dep.includes('ESTAD')||dep.includes('PRIV'))throw new Error('Anexo só pode ser vinculado a instituição pública estadual.');if(sede.ativo===false)throw new Error('A unidade de ensino vinculada precisa estar ativa no cadastro.');if(Number(sede.nte_id)!==Number(n))throw new Error('O anexo só pode ser vinculado a uma unidade de ensino do mesmo NTE do cadastro.');if(nteId()!=null&&nteId()!==''&&Number(sede.nte_id)!==Number(nteId()))throw new Error('Usuário territorial só pode vincular anexos a escolas do seu próprio NTE.');}
  const registro={nte_id:Number(n),nome_instituicao:anexo?String(sede.nome_escola||sede.nome||'').trim():String(payload.nome_instituicao||'').trim(),tipo_cadastro:tipo,rede,tipo_unidade:anexo?'ANEXO':'SEDE',escola_sede_id:anexo?Number(sede.id):null,
    natureza:tipo==='PRIVADA'?'PRIVADA':(rede==='MUNICIPAL'?'PUBLICA_MUNICIPAL':'PUBLICA_ESTADUAL'),cod_sec:(tipo==='PUBLICA'&&rede==='ESTADUAL'&&sec())?clean(payload.cod_sec):null,cod_inep:anexo?clean(sede.cod_mec):clean(payload.cod_inep),cnpj:null,municipio:clean(payload.municipio),
    telefone:null,whatsapp:digits(payload.whatsapp,11),email:clean(payload.email),logradouro:clean(payload.logradouro),numero:clean(payload.numero),complemento:clean(payload.complemento),bairro:clean(payload.bairro),cep:digits(payload.cep,8),uf:'BA',
    porte:tipo==='PRIVADA'?null:clean(payload.porte),matriculas_referencia:tipo==='PRIVADA'?null:intOrNull(payload.matriculas_referencia),sistema_municipal_ensino:rede==='MUNICIPAL'?clean(payload.sistema_municipal_ensino):null,
    situacao_regulatoria:'EM_CADASTRO',origem:'CADASTRO_LEGALIZACAO',legado_sigee:false,criado_por_id:currentUserId(),atualizado_por_id:currentUserId()};
  if(!registro.nome_instituicao)throw new Error('Nome fantasia é obrigatório.');
  if(!['PUBLICA','PRIVADA'].includes(tipo))throw new Error('Tipo da instituição é obrigatório.');
  if(!registro.logradouro)throw new Error('Logradouro é obrigatório.');
  if(!registro.cep)throw new Error('CEP é obrigatório.');
  if(!registro.municipio)throw new Error('Município é obrigatório.');
  if((registro.cep||'').length!==8)throw new Error('CEP inválido. Informe 8 dígitos.');
  if(!telefoneValido(registro.whatsapp,true))throw new Error('WhatsApp da escola é obrigatório. Informe DDD + número.');
  const municipiosNte=window.obterMunicipiosNTE?.(registro.nte_id)||[];
  if(municipiosNte.length&&!municipiosNte.some(x=>String(x.municipio||'').localeCompare(String(registro.municipio||''),'pt-BR',{sensitivity:'base'})===0))throw new Error('O município informado não pertence ao território do NTE do usuário.');
  const normalizar=v=>String(v||'').trim().replace(/[,()]/g,' ');
  const chaves=[];if(registro.cod_inep)chaves.push(`cod_inep.eq.${normalizar(registro.cod_inep)}`);
  if(chaves.length&&!anexo){let q=c.from('legalizacao_catalogo_v').select('prontuario_id,escola_id,nome_instituicao,cod_inep,cnpj,municipio').or(chaves.join(',')).limit(5);q=scoped(q);const {data:dup,error:ed}=await q;if(ed)throw ed;if((dup||[]).length)throw new Error(`Já existe instituição com o mesmo INEP/MEC: ${(dup[0].nome_instituicao||'cadastro existente')}. Use “Localizar escola” e abra o prontuário existente.`);}
  const nomeBusca=normalizar(registro.nome_instituicao);if(nomeBusca&&registro.municipio){let q=c.from('legalizacao_catalogo_v').select('prontuario_id,escola_id,nome_instituicao,cod_inep,municipio').ilike('nome_instituicao',nomeBusca).ilike('municipio',normalizar(registro.municipio)).limit(5);q=scoped(q);const {data:dupNome,error:en}=await q;if(en)throw en;if((dupNome||[]).length)throw new Error(`Já existe uma instituição com este nome fantasia no município informado: ${dupNome[0].nome_instituicao}. Confirme o cadastro existente antes de criar uma nova ficha.`);}
  const {data,error}=await c.from('legalizacao_instituicoes').insert(registro).select('*').single();if(error)throw error;resumoCache=null;return data;
}
async function atualizarInstituicao(instituicaoId,payload){
  assertAccess();if(!master()&&!sec())throw new Error('A edição do cadastro institucional é exclusiva dos perfis SEC e Master.');const c=client();if(!c)throw new Error('Cliente Supabase indisponível.');
  let q=c.from('legalizacao_instituicoes').select('*').eq('id',instituicaoId);q=scoped(q);const {data:anterior,error:ea}=await q.maybeSingle();if(ea)throw ea;if(!anterior)throw new Error('Instituição não localizada na sua abrangência.');
  const global=master()||sec(),n=global?(payload.nte_id||anterior.nte_id):nteId();if(n==null||n==='')throw new Error('NTE obrigatório.');if(!global&&Number(n)!==Number(anterior.nte_id))throw new Error('O NTE da instituição não pode ser alterado pelo usuário territorial.');
  const tipo=upper(payload.tipo_cadastro||anterior.tipo_cadastro||'PUBLICA'),rede=tipo==='PRIVADA'?'PRIVADA':upper(payload.rede||anterior.rede||'ESTADUAL');
  const registro={nte_id:Number(n),nome_instituicao:clean(payload.nome_instituicao),tipo_cadastro:tipo,rede,natureza:tipo==='PRIVADA'?'PRIVADA':(rede==='MUNICIPAL'?'PUBLICA_MUNICIPAL':'PUBLICA_ESTADUAL'),cod_sec:tipo==='PUBLICA'&&rede==='ESTADUAL'?(sec()?clean(payload.cod_sec):anterior.cod_sec):null,cod_inep:clean(payload.cod_inep),municipio:clean(payload.municipio),telefone:anterior.telefone,whatsapp:digits(payload.whatsapp,11),email:clean(payload.email),logradouro:clean(payload.logradouro),numero:clean(payload.numero),complemento:clean(payload.complemento),bairro:clean(payload.bairro),cep:digits(payload.cep,8),uf:'BA',porte:tipo==='PRIVADA'?null:clean(payload.porte),matriculas_referencia:tipo==='PRIVADA'?null:intOrNull(payload.matriculas_referencia),sistema_municipal_ensino:rede==='MUNICIPAL'?clean(payload.sistema_municipal_ensino):null,atualizado_por_id:currentUserId(),updated_at:new Date().toISOString(),situacao_imovel:clean(payload.situacao_imovel)||anterior.situacao_imovel||null,ano_base_matriculas:intOrNull(payload.ano_base_matriculas)||anterior.ano_base_matriculas||null};
  const importado=anterior.legado_sigee===true||!!anterior.escola_id||upper(anterior.origem||'')!=='CADASTRO_LEGALIZACAO';
  if(!registro.nome_instituicao)throw new Error('Nome fantasia é obrigatório.');if(!['PUBLICA','PRIVADA'].includes(tipo))throw new Error('Tipo da instituição é obrigatório.');
  if(!importado){if(!registro.logradouro)throw new Error('Logradouro é obrigatório.');if(registro.cep.length!==8)throw new Error('CEP inválido. Informe 8 dígitos.');if(!registro.municipio)throw new Error('Município é obrigatório.');}
  else if(registro.cep&&registro.cep.length!==8)throw new Error('CEP inválido. Informe 8 dígitos.');
  const municipiosNte=window.obterMunicipiosNTE?.(registro.nte_id)||[];if(registro.municipio&&municipiosNte.length&&!municipiosNte.some(x=>String(x.municipio||'').localeCompare(String(registro.municipio||''),'pt-BR',{sensitivity:'base'})===0))throw new Error('O município informado não pertence ao território do NTE do usuário.');
  if(!telefoneValido(registro.whatsapp,true))throw new Error('WhatsApp da escola é obrigatório. Informe DDD + número.');
  const {data,error}=await c.from('legalizacao_instituicoes').update(registro).eq('id',anterior.id).select('*').single();if(error)throw error;
  if(digits(data?.cod_inep,30)!==digits(registro.cod_inep,30))throw new Error('Código INEP/MEC não confirmado no banco de dados. Verifique o cadastro antes de continuar.');
  // A sincronização dos campos comuns ocorre na mesma transação no banco.
  if(anterior.escola_id) escolaCache.delete(String(anterior.escola_id));
  if(payload.diretor_nome||payload.diretor_cpf||payload.diretor_whatsapp||payload.diretor_email||payload.secretario_nome||payload.secretario_cpf||payload.secretario_whatsapp||payload.secretario_email){for(const tipoResp of ['DIRETOR','SECRETARIO']){const pfx=tipoResp==='DIRETOR'?'diretor':'secretario',resp={tipo:tipoResp,nome:clean(payload[pfx+'_nome']),cpf:digits(payload[pfx+'_cpf'],11),telefone:null,whatsapp:digits(payload[pfx+'_whatsapp'],11),email:clean(payload[pfx+'_email'])};if(resp.cpf&&!cpfValido(resp.cpf))throw new Error(`CPF do ${tipoResp==='DIRETOR'?'diretor':'secretário'} inválido.`);if(resp.whatsapp&&!telefoneValido(resp.whatsapp))throw new Error(`WhatsApp do ${tipoResp==='DIRETOR'?'diretor':'secretário'} inválido.`);const rr=await c.from('legalizacao_responsaveis').select('id').eq('instituicao_id',anterior.id).eq('tipo',tipoResp).order('created_at',{ascending:false}).limit(1);if(rr.error)throw rr.error;if(rr.data?.[0]){const ur=await c.from('legalizacao_responsaveis').update(resp).eq('id',rr.data[0].id);if(ur.error)throw ur.error;}else if(resp.nome){const ir=await c.from('legalizacao_responsaveis').insert({instituicao_id:anterior.id,...resp});if(ir.error)throw ir.error;}}}
  if(payload.mantenedora_razao_social||payload.mantenedora_cnpj||payload.mantenedora_representante||payload.mantenedora_whatsapp||payload.mantenedora_email||payload.mantenedora_municipio){const mt={razao_social:clean(payload.mantenedora_razao_social),cnpj:digits(payload.mantenedora_cnpj,14),representante_legal:clean(payload.mantenedora_representante),telefone:null,whatsapp:digits(payload.mantenedora_whatsapp,11),email:clean(payload.mantenedora_email),municipio:clean(payload.mantenedora_municipio),uf:'BA'};if(mt.cnpj&&!cnpjValido(mt.cnpj))throw new Error('CNPJ da mantenedora inválido.');if(mt.whatsapp&&!telefoneValido(mt.whatsapp))throw new Error('WhatsApp da mantenedora inválido.');if(mt.municipio&&municipiosNte.length&&!municipiosNte.some(x=>String(x.municipio||'').localeCompare(String(mt.municipio),'pt-BR',{sensitivity:'base'})===0))throw new Error('O município da mantenedora deve pertencer ao NTE da instituição.');const rm=await c.from('legalizacao_mantenedoras').select('id').eq('instituicao_id',anterior.id).order('created_at',{ascending:false}).limit(1);if(rm.error)throw rm.error;if(rm.data?.[0]){const ur=await c.from('legalizacao_mantenedoras').update(mt).eq('id',rm.data[0].id);if(ur.error)throw ur.error;}else if(mt.razao_social){const ir=await c.from('legalizacao_mantenedoras').insert({instituicao_id:anterior.id,...mt});if(ir.error)throw ir.error;}}

  const mudouNte=Number(anterior.nte_id)!==Number(registro.nte_id);if(mudouNte){for(const tabela of ['legalizacao_processos','legalizacao_fiscalizacoes','legalizacao_inspecoes','legalizacao_averiguacoes']){try{const r=await c.from(tabela).update({nte_id:registro.nte_id}).eq('instituicao_id',anterior.id);if(r.error&&!/relation|column|schema cache|does not exist/i.test(String(r.error.message||'')))throw r.error;}catch(e){console.warn('[Legalização] sincronismo territorial complementar falhou em',tabela,e?.message||e);}}}
  const campos=Object.keys(registro).filter(k=>!['atualizado_por_id','updated_at'].includes(k)&&String(anterior[k]??'')!==String(registro[k]??''));try{const u=user();await c.from('logs_sigee').insert({usuario_id:currentUserId(),nome:u?.nome||null,email:u?.email||null,acao:'Cadastro institucional atualizado.',created_at:new Date().toISOString(),nte:String(registro.nte_id),perfil:u?.perfil||null,detalhes:`Instituição ${anterior.id} · ${registro.nome_instituicao} · Campos alterados: ${campos.join(', ')||'nenhum'}${mudouNte?` · Transferência territorial: NTE-${anterior.nte_id} → NTE-${registro.nte_id}`:''}`,modulo:'legalizacao',etapa:'CADASTRO',sessao_id:window.SIGEE_SESSAO_ID||null});}catch(e){console.warn('[Legalização] Cadastro salvo, mas o log complementar falhou:',e);}resumoCache=null;const escolaFinal=Number(data.escola_id||anterior.escola_id)||null;return escolaFinal?escolaParaInstituicao(await obterEscolaMestre(escolaFinal),data):data;
}
async function excluirInstituicao(instituicaoId){
  assertAccess();
  if(!(master()||sec()))throw new Error('A exclusão de cadastro é exclusiva dos perfis MASTER e SEC.');
  const c=client();
  const {data:inst,error:ei}=await c.from('legalizacao_instituicoes').select('*').eq('id',instituicaoId).maybeSingle();
  if(ei)throw ei;
  if(!inst)throw new Error('Cadastro institucional não localizado.');
  const escolaMestreId=Number(inst.escola_id||0)||null;
  if(escolaMestreId){
    const bloqueios=[];
    const checagens=[
      ['Anexo(s) vinculado(s)','escolas_sigee','escola_sede_id',escolaMestreId],
      ['Processo(s) em Escolas Extintas','extintas_descredenciamentos','escola_id',escolaMestreId],
      ['Fluxo(s) estadual(is) em Escolas Extintas','extintas_estaduais_fluxo','escola_id',escolaMestreId]
    ];
    for(const [rotulo,tabela,coluna,valor] of checagens){
      const r=await c.from(tabela).select('id',{count:'exact',head:true}).eq(coluna,valor);
      if(r.error&&!/relation|column|schema cache|does not exist/i.test(String(r.error.message||'')))throw r.error;
      if((r.count||0)>0)bloqueios.push(rotulo);
    }
    if(bloqueios.length)throw new Error('Exclusão não permitida. O cadastro possui vínculo(s) que precisam ser preservados: '+bloqueios.join(', ')+'.');
  }

  // Integridade regulatória absoluta: nenhum perfil, inclusive Master, pode excluir
  // uma instituição que já possua ato publicado incorporado ao prontuário.
  const {count:atosPublicados,error:eAtos}=await c.from('legalizacao_atos_legais').select('id',{count:'exact',head:true}).eq('instituicao_id',inst.id);
  if(eAtos&&!/relation|column|schema cache|does not exist/i.test(String(eAtos.message||'')))throw eAtos;
  if((atosPublicados||0)>0)throw new Error('Exclusão não permitida. Esta instituição possui ato(s) publicado(s) vinculado(s) ao prontuário. Por integridade do histórico regulatório, o cadastro institucional não pode ser excluído.');

  // Sem ato publicado, o Master pode remover um cadastro criado na Legalização.
  // Os registros operacionais dependentes são eliminados antes da ficha principal
  // para não deixar referências órfãs.
  const {data:processos,error:eProc}=await c.from('legalizacao_processos').select('id,tipo,subtipo,status,etapa_atual,numero_sei').eq('instituicao_id',inst.id);
  if(eProc&&!/relation|column|schema cache|does not exist/i.test(String(eProc.message||'')))throw eProc;
  const processosReg=processos||[],ativos=processosReg.filter(x=>upper(x.status)!=='CANCELADO'),cancelados=processosReg.filter(x=>upper(x.status)==='CANCELADO');
  if(ativos.length)throw new Error('Exclusão não permitida. Esta instituição ainda possui processo(s) regulatório(s) não cancelado(s). Preserve o histórico regulatório ou encerre/cancele os procedimentos cabíveis antes de excluir o cadastro.');
  // Processo CANCELADO não representa vínculo operacional ativo e não bloqueia a exclusão do cadastro.
  // Antes da remoção física, registra-se no log a referência mínima do cancelamento para rastreabilidade.
  if(cancelados.length){
    try{const u=user();await c.from('logs_sigee').insert({usuario_id:currentUserId(),nome:u?.nome||null,email:u?.email||null,acao:'Cadastro institucional excluído após cancelamento dos procedimentos regulatórios.',created_at:new Date().toISOString(),nte:String(inst.nte_id||''),perfil:u?.perfil||null,detalhes:`Instituição ${inst.id} · ${inst.nome_instituicao} · Procedimentos cancelados preservados em log antes da exclusão: ${cancelados.map(x=>`${x.id}/${x.tipo||''}/${x.numero_sei||'SEM SEI'}`).join('; ')}`,modulo:'legalizacao',etapa:'CADASTRO',sessao_id:window.SIGEE_SESSAO_ID||null});}catch(_){ }
    const pidsCancelados=cancelados.map(x=>x.id).filter(Boolean);
    // Limpa somente dependências dos processos CANCELADOS; nenhum processo ativo/concluído é tocado.
    for(const [tabela,coluna] of [['legalizacao_oferta_requisitos_processo','processo_id'],['legalizacao_checklist_historico','processo_id'],['legalizacao_checklist_processo','processo_id'],['legalizacao_processos_ofertas','processo_id'],['legalizacao_descredenciamento_ofertas','processo_id'],['legalizacao_processos_historico','processo_id']]){
      const r=await c.from(tabela).delete().in(coluna,pidsCancelados);
      if(r.error&&!/relation|column|schema cache|does not exist/i.test(String(r.error.message||'')))throw r.error;
    }
    const rp=await c.from('legalizacao_processos').delete().in('id',pidsCancelados);
    if(rp.error)throw rp.error;
  }
  const {data:inspecoes,error:eInsp}=await c.from('legalizacao_inspecoes').select('id').eq('instituicao_id',inst.id);
  if(eInsp&&!/relation|column|schema cache|does not exist/i.test(String(eInsp.message||'')))throw eInsp;
  const iids=(inspecoes||[]).map(x=>x.id).filter(Boolean);
  if(iids.length){const r=await c.from('legalizacao_inspecao_itens').delete().in('inspecao_id',iids);if(r.error&&!/relation|column|schema cache|does not exist/i.test(String(r.error.message||'')))throw r.error;}
  for(const tabela of ['legalizacao_inspecoes','legalizacao_fiscalizacoes','legalizacao_handoff_acervo','legalizacao_ofertas','legalizacao_autorizacoes_carimbo','legalizacao_responsaveis','legalizacao_mantenedoras']){
    const r=await c.from(tabela).delete().eq('instituicao_id',inst.id);
    if(r.error&&!/relation|column|schema cache|does not exist/i.test(String(r.error.message||'')))throw r.error;
  }
  const {error}=await c.from('legalizacao_instituicoes').delete().eq('id',inst.id);if(error)throw error;
  if(escolaMestreId){
    const er=await c.from('escolas_sigee').delete().eq('id',escolaMestreId);
    if(er.error)throw new Error('O cadastro regulatório foi removido, mas o cadastro mestre possui vínculo protegido no banco e não pôde ser excluído: '+(er.error.message||er.error));
  }
  try{const u=user();await c.from('logs_sigee').insert({usuario_id:currentUserId(),nome:u?.nome||null,email:u?.email||null,acao:'Cadastro institucional excluído por MASTER/SEC.',created_at:new Date().toISOString(),nte:String(inst.nte_id||''),perfil:u?.perfil||null,detalhes:`Instituição ${inst.id} · ${inst.nome_instituicao} · Exclusão permitida após validação de inexistência de ato publicado.`,modulo:'legalizacao',etapa:'CADASTRO',sessao_id:window.SIGEE_SESSAO_ID||null});}catch(_){ }
  resumoCache=null;return true;
}

async function confirmarCadastroMigrado(instituicaoId){
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId);if(upper(inst.situacao_regulatoria)!=='A_CONFIRMAR')throw new Error('Este cadastro não está aguardando confirmação.');
  const registro={situacao_regulatoria:'EM_CADASTRO',atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()};
  const {data,error}=await c.from('legalizacao_instituicoes').update(registro).eq('id',inst.id).select('*').single();if(error)throw error;resumoCache=null;return data;
}
async function habilitarProntuario(escolaId,opts={}){
  assertAccess();const c=client(),escola=await obterEscolaMestre(escolaId);if(!escola)throw new Error('Escola não localizada no cadastro mestre do SIGEE.');const escopoGlobalDoe=opts?.globalDoe&&podeGerirDoe();if(!escopoGlobalDoe&&!master()&&Number(escola.nte_id)!==Number(nteId()))throw new Error('Escola fora da sua abrangência.');
  const {data:exist,error:ee}=await c.from('legalizacao_instituicoes').select('*').eq('escola_id',escola.id).order('id',{ascending:false}).limit(1);if(ee)throw ee;let ext=(exist||[])[0]||null;
  if(ext){if(['A_CONFIRMAR','NAO_HABILITADO'].includes(upper(ext.situacao_regulatoria))){const {data,error}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:'A_CONFERIR',dados_importados_status:'A_CONFERIR',atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',ext.id).select('*').single();if(error)throw error;ext=data;}resumoCache=null;return escolaParaInstituicao(escola,ext);}
  const priv=depPrivada(escola.dependencia_adm||escola.dependencia),dep=upper(escola.dependencia_adm||escola.dependencia);
  const registro={escola_id:escola.id,nte_id:escola.nte_id,nome_instituicao:escola.nome_escola||escola.nome,tipo_cadastro:priv?'PRIVADA':'PUBLICA',rede:priv?'PRIVADA':(dep.includes('MUNIC')?'MUNICIPAL':(dep.includes('FEDERAL')?'FEDERAL':'ESTADUAL')),natureza:priv?'PRIVADA':(dep.includes('MUNIC')?'PUBLICA_MUNICIPAL':(dep.includes('FEDERAL')?'PUBLICA_FEDERAL':'PUBLICA_ESTADUAL')),cod_inep:clean(escola.cod_mec),municipio:clean(escola.municipio),situacao_regulatoria:'A_CONFERIR',dados_importados_status:'A_CONFERIR',origem:'CATALOGO_SIGEE',legado_sigee:true,criado_por_id:currentUserId(),atualizado_por_id:currentUserId()};
  const {data,error}=await c.from('legalizacao_instituicoes').insert(registro).select('*').single();if(error)throw error;resumoCache=null;resumoCache=null;return escolaParaInstituicao(escola,data);
}
async function relacaoMatrizAnexoInstituicao(inst){
  const c=client(),escolaId=Number(inst?.escola_id||0);
  if(!escolaId)return{eh_anexo:false,unidade_responsavel:null,anexos_vinculados:[]};
  const er=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,tipo_unidade,escola_sede_id,situacao_funcional,situacao,status_acervo,acervo').eq('id',escolaId).maybeSingle();
  if(er.error)throw er.error;const e=er.data;
  if(!e)return{eh_anexo:false,unidade_responsavel:null,anexos_vinculados:[]};
  const eh=upper(e.tipo_unidade)==='ANEXO'||Number(e.escola_sede_id||0)>0;
  if(eh){
    const sr=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,situacao_funcional,situacao,status_acervo,acervo').eq('id',Number(e.escola_sede_id)).maybeSingle();
    if(sr.error)throw sr.error;
    return{eh_anexo:true,unidade_responsavel:sr.data||null,anexos_vinculados:[]};
  }
  const ar=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id,situacao_funcional,situacao,status_acervo,acervo').eq('escola_sede_id',escolaId).order('nome_escola',{ascending:true});
  if(ar.error)throw ar.error;
  return{eh_anexo:false,unidade_responsavel:null,anexos_vinculados:ar.data||[]};
}
async function obterProntuario(instituicaoId){
  const c=client(),instituicao=await oneScoped('legalizacao_instituicoes',instituicaoId);
  const iid=instituicao.id;
  const queries=await Promise.all([
    c.from('legalizacao_mantenedoras').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_responsaveis').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_autorizacoes_carimbo').select('*').eq('instituicao_id',iid).order('ano_fim',{ascending:false}),
    c.from('legalizacao_ofertas').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_processos').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_fiscalizacoes').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_inspecoes').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_handoff_acervo').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false}),
    c.from('legalizacao_atos_legais').select('id,importacao_id,ato,tipo_ato,numero_ato,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,detalhe,fonte,situacao_registro,created_at').eq('instituicao_id',iid).order('data_publicacao',{ascending:false}),
    c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('instituicao_id',iid).order('created_at',{ascending:false})
  ]);
  for(const r of queries){if(r.error)throw r.error;}
  let [mantenedoras,responsaveis,carimbos,ofertas,processos,fiscalizacoes,inspecoes,handoffs,atosLegais,irregularidades]=queries.map(r=>r.data||[]);

  // RC6 — saneamento de atos legados/reclassificados. Uma mesma publicação não pode
  // permanecer duas vezes no prontuário apenas porque foi reimportada com classificação
  // corrigida. Para instituição + espécie + número + data, uma decisão negativa confirmada
  // prevalece sobre uma classificação favorável anterior da mesma publicação.
  const gruposAtos=new Map();
  for(const a of atosLegais||[]){
    const especie=upper(a.ato||'RESOLUCAO'),numero=String(a.numero_ato||'').replace(/\s+/g,'').toUpperCase(),dataPub=String(a.data_publicacao||'').slice(0,10);
    if(!numero)continue;const k=`${especie}|${numero}|${dataPub}`;if(!gruposAtos.has(k))gruposAtos.set(k,[]);gruposAtos.get(k).push(a);
  }
  const removerLegados=[];
  for(const grupo of gruposAtos.values()){
    if(grupo.length<2)continue;
    const negativa=a=>/\b(INDEFERIMENTO|INDEFERIR|INDEFERIDO|INDEFERIDA|DESFAVORAVEL)\b/.test(normalizarOfertaAto([a.tipo_ato,a.detalhe].filter(Boolean).join(' ')));
    const negativos=grupo.filter(negativa);if(!negativos.length)continue;
    negativos.sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));const manter=negativos[0];
    for(const a of grupo)if(a.id!==manter.id)removerLegados.push(a.id);
  }
  if(removerLegados.length){
    atosLegais=atosLegais.filter(a=>!removerLegados.includes(a.id));
    if(podeGerirDoe()){try{const {error:eSan}=await c.from('legalizacao_atos_legais').delete().in('id',removerLegados);if(eSan)console.warn('[SIGEE Legalização] Não foi possível remover atos legados duplicados.',eSan);}catch(e){console.warn('[SIGEE Legalização] Falha no saneamento persistente de atos legados.',e);}}
  }
  const importacaoIds=[...new Set((atosLegais||[]).map(x=>Number(x.importacao_id)).filter(Boolean))];
  if(importacaoIds.length){
    try{
      const {data:imports,error:eimp}=await c.from('legalizacao_atos_importacao').select('id,lote_id,arquivo_origem,linha_origem,nte_numero,municipio,escola_nome,numero_publicacao,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,status_match,cnpj_extraido,detalhe,endereco_extraido,created_at,confirmado_em,confirmado_por_id').in('id',importacaoIds);
      if(!eimp&&imports?.length){
        const usuarioIds=[...new Set(imports.map(x=>Number(x.confirmado_por_id)).filter(Boolean))],usuarios=new Map();
        if(usuarioIds.length){try{const {data:us,error:eu}=await c.from('usuarios_sigee').select('id,nome,email').in('id',usuarioIds);if(!eu)for(const u of us||[])usuarios.set(String(u.id),u);}catch(_){}}
        const im=new Map(imports.map(x=>[String(x.id),{...x,confirmado_por_nome:(()=>{const u=usuarios.get(String(x.confirmado_por_id));return u?.nome_completo||u?.nome||u?.email||null;})()}]));
        atosLegais=atosLegais.map(a=>({...a,importacao:im.get(String(a.importacao_id))||null}));
      }
    }catch(err){console.warn('[SIGEE Legalização] Não foi possível enriquecer os atos com metadados do DOE.',err);}
  }
  if(inspecoes.length){
    const ids=inspecoes.map(x=>x.id);
    const {data:ii,error:eii}=await c.from('legalizacao_inspecao_itens').select('*').in('inspecao_id',ids).order('ordem',{ascending:true});if(eii)throw eii;
    const by=new Map();for(const x of ii||[]){const k=String(x.inspecao_id);if(!by.has(k))by.set(k,[]);by.get(k).push(x);}
    inspecoes=inspecoes.map(x=>({...x,itens:by.get(String(x.id))||[]}));
  }
  const cred=processos.find(p=>upper(p.tipo)==='CREDENCIAMENTO'&&!['CONCLUIDO','ARQUIVADO','CANCELADO'].includes(upper(p.status)))||processos.find(p=>upper(p.tipo)==='CREDENCIAMENTO')||null;
  const descredenciamento=processos.find(p=>upper(p.tipo)==='DESCREDENCIAMENTO'&&!['CONCLUIDO','ARQUIVADO','CANCELADO'].includes(upper(p.status)))||processos.find(p=>upper(p.tipo)==='DESCREDENCIAMENTO')||null;
  let checklist=[],credOfertas=[],ofertaChecklist=[],checklistDescredenciamento=[];if(cred){
    const {data:it,error:ei}=await c.from('legalizacao_checklist_processo').select('*').eq('processo_id',cred.id).order('id',{ascending:true});if(ei)throw ei;
    const ids=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let cat=[];if(ids.length){const {data,error}=await c.from('legalizacao_checklist_catalogo').select('*').in('id',ids).order('ordem',{ascending:true});if(error)throw error;cat=data||[];}
    const by=new Map(cat.map(x=>[String(x.id),x]));checklist=(it||[]).map(x=>({...x,catalogo:by.get(String(x.catalogo_id))||null})).sort((a,b)=>(a.catalogo?.ordem||0)-(b.catalogo?.ordem||0));
    let r=await c.from('legalizacao_processos_ofertas').select('*').eq('processo_id',cred.id).order('id',{ascending:true});if(r.error)throw r.error;credOfertas=r.data||[];const cids=[...new Set(credOfertas.map(x=>x.oferta_catalogo_id).filter(Boolean))];let oc=[];if(cids.length){r=await c.from('legalizacao_oferta_catalogo').select('*').in('id',cids);if(r.error)throw r.error;oc=r.data||[];}const om=new Map(oc.map(x=>[String(x.id),x]));credOfertas=credOfertas.map(x=>({...x,catalogo:om.get(String(x.oferta_catalogo_id))||null}));
    r=await c.from('legalizacao_oferta_requisitos_processo').select('*').eq('processo_id',cred.id).order('id',{ascending:true});if(r.error)throw r.error;const ori=r.data||[],rids=[...new Set(ori.map(x=>x.requisito_catalogo_id).filter(Boolean))];let rc=[];if(rids.length){r=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').in('id',rids).order('ordem',{ascending:true});if(r.error)throw r.error;rc=r.data||[];}const rm=new Map(rc.map(x=>[String(x.id),x]));ofertaChecklist=ori.map(x=>({...x,catalogo:rm.get(String(x.requisito_catalogo_id))||null})).filter(x=>x.catalogo&&requisitoOfertaAplicavel(x.catalogo,oc,'AUTORIZACAO')).sort((a,b)=>(a.catalogo?.ordem||0)-(b.catalogo?.ordem||0));
  }
  if(descredenciamento){checklistDescredenciamento=await garantirChecklistDescredenciamento(descredenciamento);}
  const relacao_matriz_anexo=await relacaoMatrizAnexoInstituicao(instituicao);
  // RC53 — Fonte única do acervo: o prontuário lê o MESMO recolhimento/inventário
  // usado por Escolas Extintas/Custódia. Não cria, copia nem mantém acervo paralelo.
  let acervo_atual=null;
  let escolaId=Number(instituicao.escola_id||0);
  if(!escolaId&&instituicao.cod_inep){
    const cod=digits(instituicao.cod_inep,30);
    if(cod){const rr=await c.from('escolas_sigee').select('id').eq('cod_mec',cod).limit(1).maybeSingle();if(!rr.error&&rr.data?.id)escolaId=Number(rr.data.id);}
  }
  if(escolaId){
    const [er,cr,dr,ar]=await Promise.all([
      c.from('escolas_sigee').select('id,status_acervo,acervo,local_acervo,nte_id').eq('id',escolaId).maybeSingle(),
      c.from('vw_escolas_acervo_custodia_atual').select('escola_origem_id,custodia_tipo,custodia_nte_id,custodia_escola_id,local_atual_acervo,destino_descricao,data_movimentacao').eq('escola_origem_id',escolaId).maybeSingle(),
      c.from('extintas_descredenciamentos').select('id,numero_sei,created_at').eq('escola_id',escolaId).order('created_at',{ascending:false}).limit(50),
      c.from('extintas_acervo_recolhimentos').select('*').eq('escola_id',escolaId).order('created_at',{ascending:false}).limit(50)
    ]);
    const escola=er.error?{}:(er.data||{}),custodia=cr.error?null:(cr.data||null),chamados=dr.error?[]:(dr.data||[]);
    let acervos=ar.error?[]:(ar.data||[]);
    // Compatibilidade com acervos históricos vinculados somente ao chamado.
    const chamadosIds=chamados.map(x=>Number(x.id)).filter(Boolean);
    if(chamadosIds.length){
      const ah=await c.from('extintas_acervo_recolhimentos').select('*').in('chamado_id',chamadosIds).order('created_at',{ascending:false}).limit(100);
      if(!ah.error){const ids=new Set(acervos.map(x=>String(x.id)));for(const x of ah.data||[])if(!ids.has(String(x.id))){acervos.push(x);ids.add(String(x.id));}}
    }
    // O registro canônico é o inventário efetivamente preenchido, mesma regra da Custódia.
    const totalRec=x=>Number(x?.total_caixas||0)+Number(x?.total_classificadores||0)+Number(x?.total_livros||0);
    acervos.sort((a,b)=>{const d=totalRec(b)-totalRec(a);if(d)return d;return new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0);});
    const acervo=acervos[0]||null;
    let itens=[];
    if(acervo?.id){const ir=await c.from('extintas_acervo_itens').select('*').eq('recolhimento_id',acervo.id).order('ordem');if(!ir.error)itens=ir.data||[];}
    const caixasItens=itens.reduce((n,x)=>n+Number(x.quantidade_unidades??x.quantidade_caixas??0)*(String(x.tipo_acondicionamento||'CAIXA').toUpperCase()==='CAIXA'?1:0),0);
    const tipo=upper(custodia?.custodia_tipo||'');
    let localEfetivo='';
    if(tipo==='NTE')localEfetivo=`NTE ${custodia?.custodia_nte_id||escola.nte_id||instituicao.nte_id||'—'}`;
    else if(tipo==='EGBA')localEfetivo='EGBA';
    else if(tipo==='INSTITUICAO')localEfetivo=clean(custodia?.destino_descricao||custodia?.local_atual_acervo)||'Outra Unidade de Ensino';
    else localEfetivo=clean(custodia?.local_atual_acervo||acervo?.local_acervo||escola.local_acervo);
    const existeAcervo=!!(acervo||custodia||upper(escola.status_acervo)==='RECOLHIDO'||upper(escola.acervo)==='RECOLHIDO');
    if(existeAcervo)acervo_atual={...escola,...(acervo||{}),status_acervo:acervo?.fase_atual||escola.status_acervo||escola.acervo||'RECOLHIDO',local_acervo_informado:localEfetivo||null,custodia,itens,total_caixas_inventario:caixasItens||Number(acervo?.total_caixas||0),fonte_unica_acervo:true};
  }
  return {relacao_matriz_anexo,instituicao,mantenedoras,responsaveis,carimbos,ofertas,processos,fiscalizacoes,inspecoes,handoffs,atosLegais,irregularidades,acervo_atual,credenciamento:cred,checklist,credOfertas,ofertaChecklist,descredenciamento,checklistDescredenciamento};
}
async function historicoProcesso(processoId,tipo,descricao,meta=null){const c=client();const {error}=await c.from('legalizacao_processos_historico').insert({processo_id:processoId,tipo,descricao,meta,usuario_id:currentUserId()});if(error)throw error;}
async function iniciarCredenciamento(instituicaoId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId);
  const subtipo=upper(payload.subtipo||'CREDENCIAMENTO');if(!['CREDENCIAMENTO','RECREDENCIAMENTO'].includes(subtipo))throw new Error('Tipo de procedimento inválido.');const regime=upper(payload.regime_educacional||'EDUCACAO_BASICA');if(!['EDUCACAO_BASICA','EDUCACAO_PROFISSIONAL_TECNICA'].includes(regime))throw new Error('Regime regulatório inválido.');
  const situacaoImovel=upper(payload.situacao_imovel);if(!['PROPRIO','ALUGADO'].includes(situacaoImovel))throw new Error('Informe a situação do imóvel.');
  if(!clean(payload.mantenedora_razao_social)||!clean(payload.mantenedora_representante)||!clean(payload.mantenedora_email)||!clean(payload.mantenedora_municipio))throw new Error('Preencha os dados obrigatórios da mantenedora.');
  if(!cnpjValido(payload.mantenedora_cnpj))throw new Error('CNPJ da mantenedora inválido.');
  if(!telefoneValido(payload.mantenedora_whatsapp,true))throw new Error('WhatsApp da mantenedora inválido. Informe DDD + número.');
  const municipiosMantenedora=window.obterMunicipiosNTE?.(inst.nte_id)||[];if(municipiosMantenedora.length&&!municipiosMantenedora.some(x=>String(x.municipio||'').localeCompare(String(payload.mantenedora_municipio||''),'pt-BR',{sensitivity:'base'})===0))throw new Error('O município da mantenedora deve pertencer ao NTE da instituição.');
  const {data:exist,error:ee}=await c.from('legalizacao_processos').select('id,status').eq('instituicao_id',inst.id).eq('tipo','CREDENCIAMENTO').limit(20);if(ee)throw ee;if((exist||[]).some(x=>!['CONCLUIDO','ARQUIVADO','CANCELADO'].includes(upper(x.status))))throw new Error('Já existe credenciamento/recredenciamento ativo para esta instituição.');
  const obsOriginal=clean(payload.observacao),obsLegado=subtipo==='RECREDENCIAMENTO'?`[RECREDENCIAMENTO]${obsOriginal?' '+obsOriginal:''}`:obsOriginal;
  const base={instituicao_id:inst.id,nte_id:inst.nte_id,tipo:'CREDENCIAMENTO',numero_sei:null,status:'EM_ANDAMENTO',etapa_atual:'RECEBIMENTO_DOCUMENTAL',data_protocolo:null,observacao:obsOriginal,criado_por_id:currentUserId(),atualizado_por_id:currentUserId()};
  const enriquecido={...base,subtipo,regime_educacional:regime,responsavel_id:currentUserId(),prazo_etapa:clean(payload.prazo_etapa)};
  let p=null;let r=await c.from('legalizacao_processos').insert(enriquecido).select('*').single();
  if(r.error){const msg=String(r.error.message||'');const colunaOpcional=/subtipo|regime_educacional|responsavel_id|prazo_etapa|schema cache|column/i.test(msg);if(!colunaOpcional)throw r.error;const legado={...base,observacao:obsLegado};r=await c.from('legalizacao_processos').insert(legado).select('*').single();if(r.error)throw r.error;p={...r.data,subtipo,regime_educacional:regime,responsavel_id:currentUserId(),prazo_etapa:clean(payload.prazo_etapa)};}else p=r.data;
  const tipoChecklist=regime==='EDUCACAO_PROFISSIONAL_TECNICA'?'CREDENCIAMENTO_PROFISSIONAL':'CREDENCIAMENTO';let cq=c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo',tipoChecklist).eq('ativo',true).order('ordem',{ascending:true});
  cq=upper(inst.tipo_cadastro)==='PRIVADA'?cq.eq('aplica_privada',true):cq.eq('aplica_publica',true);
  const {data:catalogo,error:ec}=await cq;if(ec)throw ec;if(regime==='EDUCACAO_PROFISSIONAL_TECNICA'&&!(catalogo||[]).length)throw new Error('O checklist de Credenciamento da Educação Profissional Técnica ainda não está parametrizado no catálogo (Res. CEE nº 289/2022).');
  if((catalogo||[]).length){const rows=catalogo.map(x=>({processo_id:p.id,catalogo_id:x.id,status:'NAO_APRESENTADO'}));const {error:er}=await c.from('legalizacao_checklist_processo').insert(rows);if(er)throw er;}
  const {error:ui}=await c.from('legalizacao_instituicoes').update({situacao_imovel:situacaoImovel,situacao_regulatoria:'EM_CREDENCIAMENTO',atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',inst.id);if(ui)throw ui;
  const mantenedora={razao_social:clean(payload.mantenedora_razao_social),cnpj:digits(payload.mantenedora_cnpj,14),representante_legal:clean(payload.mantenedora_representante),telefone:null,whatsapp:digits(payload.mantenedora_whatsapp,11),email:clean(payload.mantenedora_email),municipio:clean(payload.mantenedora_municipio),uf:'BA'};
  const rm=await c.from('legalizacao_mantenedoras').select('id').eq('instituicao_id',inst.id).order('created_at',{ascending:false}).limit(1);if(rm.error)throw rm.error;if(rm.data?.[0]){const ur=await c.from('legalizacao_mantenedoras').update(mantenedora).eq('id',rm.data[0].id);if(ur.error)throw ur.error;}else{const ir=await c.from('legalizacao_mantenedoras').insert({instituicao_id:inst.id,...mantenedora});if(ir.error)throw ir.error;}
  await historicoProcesso(p.id,'ABERTURA',`${subtipo==='RECREDENCIAMENTO'?'Recredenciamento':'Credenciamento'} iniciado no SIGEE para recebimento documental.`,{numero_sei:null,data_protocolo:null,tipo_cadastro:inst.tipo_cadastro,subtipo,prazo_etapa:clean(payload.prazo_etapa),situacao_imovel:situacaoImovel,mantenedora:mantenedora.razao_social,regime_educacional:regime,fluxo:'CHECKLIST_OFERTA_SEI_INSPECAO_DOE'});resumoCache=null;return p;
}


async function atualizarPrazoDocumental(processoId,valor){
  assertOperacaoNte();if(!master()&&!['ADMINISTRADOR','TECNICO','TÉCNICO'].includes(upper(user()?.perfil)))throw new Error('Perfil sem autorização para editar prazo.');
  const p=await processoCredenciamento(processoId),prazo=clean(valor);
  if(upper(p.etapa_atual)!=='RECEBIMENTO_DOCUMENTAL'||p.numero_sei||['CONCLUIDO','ARQUIVADO','CANCELADO','PUBLICADO'].includes(upper(p.status)))throw new Error('A etapa documental não está aberta.');
  if(prazo&&(!/^\d{4}-\d{2}-\d{2}$/.test(prazo)||!Number.isFinite(Date.parse(prazo+'T00:00:00Z'))||new Date(prazo+'T00:00:00Z').toISOString().slice(0,10)!==prazo))throw new Error('Data inválida.');
  let q=client().from('legalizacao_processos').update({prazo_etapa:prazo,atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',p.id).eq('etapa_atual','RECEBIMENTO_DOCUMENTAL').eq('status',p.status).is('numero_sei',null);q=scoped(q);const {data,error}=await q.select('*').single();if(error)throw error;
  await historicoProcesso(p.id,'PRAZO_DOCUMENTAL_ALTERADO','Prazo documental atualizado.',{prazo_anterior:p.prazo_etapa??null,prazo_novo:prazo});return data;
}

async function registrarProcessoSeiCredenciamento(processoId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client(),p=await processoCredenciamento(processoId);if(clean(p.numero_sei))throw new Error('Este procedimento já possui Processo SEI registrado.');
  const {data:ofertasVinc,error:eov}=await c.from('legalizacao_processos_ofertas').select('id').eq('processo_id',p.id);if(eov)throw eov;if(!(ofertasVinc||[]).length)throw new Error('Defina ao menos uma Oferta de Ensino/curso antes de registrar o Processo SEI do credenciamento.');
  const {data:reqOferta,error:ero}=await c.from('legalizacao_oferta_requisitos_processo').select('status,requisito_catalogo_id').eq('processo_id',p.id);if(ero)throw ero;const reqIds=[...new Set((reqOferta||[]).map(x=>x.requisito_catalogo_id).filter(Boolean))];let obrigOferta=new Set();if(reqIds.length){const {data:catsOferta,error:eco}=await c.from('legalizacao_oferta_requisitos_catalogo').select('id,obrigatorio').in('id',reqIds);if(eco)throw eco;obrigOferta=new Set((catsOferta||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}const pendOferta=(reqOferta||[]).filter(x=>obrigOferta.has(String(x.requisito_catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pendOferta.length)throw new Error(`Ainda existem ${pendOferta.length} requisito(s) obrigatório(s) no Checklist da Oferta de Ensino/curso. Conclua os dois checklists antes de registrar o Processo SEI.`);
  const sei=clean(payload.numero_sei);if(!sei)throw new Error('Informe o número do Processo SEI.');
  const {data:it,error:ei}=await c.from('legalizacao_checklist_processo').select('status,catalogo_id').eq('processo_id',p.id);if(ei)throw ei;
  const catIds=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let obrigatorios=new Set();if(catIds.length){const {data:cats,error:ec}=await c.from('legalizacao_checklist_catalogo').select('id,obrigatorio').in('id',catIds);if(ec)throw ec;obrigatorios=new Set((cats||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}
  const pend=(it||[]).filter(x=>obrigatorios.has(String(x.catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pend.length)throw new Error(`Ainda existem ${pend.length} documento(s) obrigatório(s) não encaminhado(s). O Processo SEI só pode ser registrado após o encaminhamento documental.`);

  const dataProtocolo=clean(payload.data_protocolo)||today(),now=new Date().toISOString();
  const {data,error}=await c.from('legalizacao_processos').update({numero_sei:sei,data_protocolo:dataProtocolo,etapa_atual:'ANALISE_DOCUMENTAL',status:'EM_ANDAMENTO',atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.id).select('*').single();if(error)throw error;
  await historicoProcesso(p.id,'PROCESSO_SEI_REGISTRADO','Documentação encaminhada e Processo SEI registrado pelo NTE.',{numero_sei:sei,data_protocolo:dataProtocolo});await tentarAvancoAutomaticoInspecao(p.id);return data;
}

async function registrarProcessoSeiOferta(processoId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('id',processoId).in('tipo',['AUTORIZACAO','RENOVACAO']);q=scoped(q);const {data:p,error:ep}=await q.maybeSingle();if(ep)throw ep;if(!p)throw new Error('Procedimento de oferta não localizado na sua abrangência.');if(clean(p.numero_sei))throw new Error('Este procedimento já possui Processo SEI registrado.');
  const {data:it,error:ei}=await c.from('legalizacao_oferta_requisitos_processo').select('status,requisito_catalogo_id').eq('processo_id',p.id);if(ei)throw ei;const ids=[...new Set((it||[]).map(x=>x.requisito_catalogo_id).filter(Boolean))];let cats=[];if(ids.length){const rc=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').in('id',ids);if(rc.error)throw rc.error;cats=rc.data||[];}const rv=await c.from('legalizacao_processos_ofertas').select('oferta_catalogo_id').eq('processo_id',p.id);if(rv.error)throw rv.error;const oids=[...new Set((rv.data||[]).map(x=>x.oferta_catalogo_id).filter(Boolean))];let oc=[];if(oids.length){const ro=await c.from('legalizacao_oferta_catalogo').select('*').in('id',oids);if(ro.error)throw ro.error;oc=ro.data||[];}const cm=new Map(cats.map(x=>[String(x.id),x])),aplicaveis=new Set(cats.filter(x=>x.obrigatorio&&requisitoOfertaAplicavel(x,oc,p.subtipo||p.tipo)).map(x=>String(x.id)));
  const pend=(it||[]).filter(x=>aplicaveis.has(String(x.requisito_catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pend.length)throw new Error(`Ainda existem ${pend.length} requisito(s) obrigatório(s) não encaminhado(s). O Processo SEI só pode ser registrado após a juntada documental.`);
  const sei=clean(payload.numero_sei);if(!sei)throw new Error('Informe o número do Processo SEI.');const dataProtocolo=clean(payload.data_protocolo)||today(),now=new Date().toISOString();const {data,error}=await c.from('legalizacao_processos').update({numero_sei:sei,data_protocolo:dataProtocolo,etapa_atual:'ANALISE_DOCUMENTAL',status:'EM_ANDAMENTO',atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.id).select('*').single();if(error)throw error;await historicoProcesso(p.id,'PROCESSO_SEI_REGISTRADO','Juntada documental concluída e Processo SEI registrado pelo NTE.',{numero_sei:sei,data_protocolo:dataProtocolo});return data;
}

async function atualizarChecklist(itemId,payload={}){
  assertOperacaoNte();
  assertAccess();const c=client(),status=upper(payload.status);const valid=['NAO_APRESENTADO','APRESENTADO','EM_ANALISE','CONFORME','NAO_CONFORME','NAO_SE_APLICA'];if(!valid.includes(status))throw new Error('Situação de checklist inválida.');
  const {data:ant,error:ea}=await c.from('legalizacao_checklist_processo').select('*').eq('id',itemId).single();if(ea)throw ea;const {data:proc,error:eproc}=await c.from('legalizacao_processos').select('id,nte_id,etapa_atual').eq('id',ant.processo_id).single();if(eproc)throw eproc;if(!master()&&Number(proc.nte_id)!==Number(nteId()))throw new Error('Item fora da sua abrangência.');if(!master()&&!sec()&&['AGUARDANDO_INSPECAO','INSPECAO','ANALISE_FINAL','AGUARDANDO_PUBLICACAO','PUBLICADO','CREDENCIAMENTO_CONCLUIDO'].includes(upper(proc.etapa_atual)))throw new Error('A etapa de Credenciamento já foi concluída e está bloqueada para edição. O procedimento tramita agora na etapa seguinte.');
  const registro={status,observacao:clean(payload.observacao),analisado_por_id:currentUserId(),analisado_em:new Date().toISOString()};const {data,error}=await c.from('legalizacao_checklist_processo').update(registro).eq('id',itemId).select('*').single();if(error)throw error;
  const {error:eh}=await c.from('legalizacao_checklist_historico').insert({checklist_item_id:itemId,processo_id:ant.processo_id,status_anterior:ant.status,status_novo:status,observacao:clean(payload.observacao),usuario_id:currentUserId()});if(eh)throw eh;await tentarAvancoAutomaticoInspecao(ant.processo_id);return data;
}
async function tentarAvancoAutomaticoInspecao(processoId){
  const c=client();const {data:p,error}=await c.from('legalizacao_processos').select('*').eq('id',processoId).single();if(error||!p||!clean(p.numero_sei))return null;
  const tipo=upper(p.tipo),sub=upper(p.subtipo);if(!['CREDENCIAMENTO','AUTORIZACAO','RENOVACAO','RECREDENCIAMENTO'].includes(tipo)&&!['CREDENCIAMENTO','AUTORIZACAO','RENOVACAO','RECREDENCIAMENTO'].includes(sub)&&!(tipo==='ALTERACAO_CADASTRAL'&&sub==='ENDERECO'))return null;
  if(['AGUARDANDO_INSPECAO','INSPECAO','ANALISE_FINAL','AGUARDANDO_PUBLICACAO','PUBLICADO','CONCLUIDO'].includes(upper(p.etapa_atual)))return null;
  const {data:it}=await c.from('legalizacao_checklist_processo').select('status,catalogo_id').eq('processo_id',processoId);const ids=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let obrig=new Set();if(ids.length){const {data:cats}=await c.from('legalizacao_checklist_catalogo').select('id,obrigatorio').in('id',ids);obrig=new Set((cats||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}if((it||[]).some(x=>obrig.has(String(x.catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status))))return null;
  const {data:oi}=await c.from('legalizacao_oferta_requisitos_processo').select('status,requisito_catalogo_id').eq('processo_id',processoId);const oids=[...new Set((oi||[]).map(x=>x.requisito_catalogo_id).filter(Boolean))];let oob=new Set();if(oids.length){const {data:cats}=await c.from('legalizacao_oferta_requisitos_catalogo').select('id,obrigatorio').in('id',oids);oob=new Set((cats||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}if((oi||[]).some(x=>oob.has(String(x.requisito_catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status))))return null;
  return prepararInspecao(processoId);
}
async function emitirDiligencia(processoId,observacao){assertAccess();const c=client();const {data:p,error:ep}=await c.from('legalizacao_processos').select('*').eq('id',processoId).single();if(ep)throw ep;if(!master()&&Number(p.nte_id)!==Number(nteId()))throw new Error('Processo fora da sua abrangência.');const {error}=await c.from('legalizacao_processos').update({status:'EM_DILIGENCIA',etapa_atual:'DILIGENCIA',diligencia_em:new Date().toISOString(),observacao:clean(observacao)||p.observacao,atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',processoId);if(error)throw error;await historicoProcesso(processoId,'DILIGENCIA','Processo colocado em diligência documental.',{observacao:clean(observacao)});}
async function retomarAnalise(processoId){assertAccess();const c=client();const {data:p,error:ep}=await c.from('legalizacao_processos').select('*').eq('id',processoId).single();if(ep)throw ep;if(!master()&&Number(p.nte_id)!==Number(nteId()))throw new Error('Processo fora da sua abrangência.');const {error}=await c.from('legalizacao_processos').update({status:'EM_ANDAMENTO',etapa_atual:'ANALISE_DOCUMENTAL',atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',processoId);if(error)throw error;await historicoProcesso(processoId,'RETOMADA_ANALISE','Análise documental retomada após diligência.');}
async function prepararInspecao(processoId){
  assertOperacaoNte();
  assertAccess();const c=client();const {data:p,error:ep}=await c.from('legalizacao_processos').select('*').eq('id',processoId).single();if(ep)throw ep;if(!master()&&Number(p.nte_id)!==Number(nteId()))throw new Error('Processo fora da sua abrangência.');if(!clean(p.numero_sei))throw new Error('O ato regulatório precisa possuir Processo SEI vinculado antes de gerar a inspeção.');
  const {data:it,error:ei}=await c.from('legalizacao_checklist_processo').select('status,catalogo_id').eq('processo_id',processoId);if(ei)throw ei;const catIds=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let obrigatorios=new Set();if(catIds.length){const {data:cats,error:ec}=await c.from('legalizacao_checklist_catalogo').select('id,obrigatorio').in('id',catIds);if(ec)throw ec;obrigatorios=new Set((cats||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}
  const pend=(it||[]).filter(x=>obrigatorios.has(String(x.catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pend.length)throw new Error(`Ainda existem ${pend.length} item(ns) obrigatório(s) pendente(s) no checklist institucional.`);
  const {data:ori,error:eori}=await c.from('legalizacao_oferta_requisitos_processo').select('status,requisito_catalogo_id').eq('processo_id',processoId);if(eori)throw eori;const orids=[...new Set((ori||[]).map(x=>x.requisito_catalogo_id).filter(Boolean))];let obrigOferta=new Set();if(orids.length){const {data:orcat,error:eorc}=await c.from('legalizacao_oferta_requisitos_catalogo').select('id,obrigatorio').in('id',orids);if(eorc)throw eorc;obrigOferta=new Set((orcat||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}const pendOferta=(ori||[]).filter(x=>obrigOferta.has(String(x.requisito_catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pendOferta.length)throw new Error(`Ainda existem ${pendOferta.length} requisito(s) obrigatório(s) de oferta pendente(s).`);
  const {data:ins,error:eins}=await c.from('legalizacao_inspecoes').select('*').eq('processo_id',processoId).not('status','in','(EXCLUIDA,CANCELADA)').order('created_at',{ascending:false}).limit(1);if(eins)throw eins;let insp=(ins||[])[0]||null;
  if(!insp){const motivo=['AUTORIZACAO','RENOVACAO'].includes(upper(p.tipo))?(upper(p.subtipo)||upper(p.tipo)):upper(p.tipo)==='ALTERACAO_CADASTRAL'?'MUDANCA_CADASTRAL':(upper(p.subtipo)||'CREDENCIAMENTO');const {data:ni,error}=await c.from('legalizacao_inspecoes').insert({processo_id:processoId,instituicao_id:p.instituicao_id,nte_id:p.nte_id,natureza:'MANUTENCAO_REGULATORIA',tipo_inspecao:'REGULATORIA',motivo,status:'AGENDAMENTO',responsavel_id:currentUserId()}).select('*').single();if(error)throw error;insp=ni;}
  const {data:existItens,error:eex}=await c.from('legalizacao_inspecao_itens').select('id').eq('inspecao_id',insp.id).limit(1);if(eex)throw eex;
  if(!(existItens||[]).length){const {data:cat,error:ecat}=await c.from('legalizacao_inspecao_catalogo').select('*').eq('ativo',true).order('ordem',{ascending:true});if(ecat)throw ecat;if((cat||[]).length){const rows=cat.map(x=>({inspecao_id:insp.id,codigo_item:x.codigo_item,categoria:x.categoria,descricao:x.descricao,referencia_normativa:x.referencia_normativa,resultado:'PENDENTE',ordem:x.ordem}));const {error:eri}=await c.from('legalizacao_inspecao_itens').insert(rows);if(eri)throw eri;}}
  const now=new Date().toISOString();const {error}=await c.from('legalizacao_processos').update({status:'EM_ANDAMENTO',etapa_atual:'AGUARDANDO_INSPECAO',checklist_concluido_em:now,checklist_concluido_por_id:currentUserId(),atualizado_por_id:currentUserId(),updated_at:now}).eq('id',processoId);if(error)throw error;await historicoProcesso(processoId,'CHECKLIST_CONCLUIDO','Checklist documental concluído; processo preparado para inspeção.');return insp;
}
async function agendarInspecao(inspecaoId,dataAgendada){
  assertOperacaoNte();assertAccess();const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Inspeção fora da sua abrangência.');if(['EXCLUIDA','CANCELADA','CONCLUIDA'].includes(upper(i.status)))throw new Error('Inspeção encerrada. Prepare uma nova inspeção.');if(!dataAgendada)throw new Error('Informe a data da inspeção.');const now=new Date().toISOString();const {data,error}=await c.from('legalizacao_inspecoes').update({data_agendada:dataAgendada,status:'AGENDADA',responsavel_id:i.responsavel_id||currentUserId(),updated_at:now}).eq('id',inspecaoId).select('*').single();if(error)throw error;await historicoProcesso(i.processo_id,'INSPECAO_AGENDADA','Inspeção agendada.',{data_agendada:dataAgendada});return data;}
async function reagendarInspecao(inspecaoId,novaData,justificativa){assertAccess();if(master()||sec())throw new Error('O reagendamento operacional da inspeção é exclusivo do perfil Técnico/NTE.');const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Inspeção fora da sua abrangência.');if(['EXCLUIDA','CANCELADA','REALIZADA','CONCLUIDA'].includes(upper(i.status))||i.data_realizada)throw new Error('Não é possível alterar a data após o registro da realização.');if(!novaData)throw new Error('Informe a nova data da inspeção.');if(!justificativa||!String(justificativa).trim())throw new Error('A justificativa é obrigatória para alterar a data da inspeção.');const anterior=i.data_agendada||null;if(!anterior)return agendarInspecao(inspecaoId,novaData);if(String(anterior)===String(novaData))throw new Error('A nova data deve ser diferente da data atualmente agendada.');const now=new Date().toISOString();const {data,error}=await c.from('legalizacao_inspecoes').update({data_agendada:novaData,status:'AGENDADA',updated_at:now}).eq('id',inspecaoId).select('*').single();if(error)throw error;await historicoProcesso(i.processo_id,'INSPECAO_REAGENDADA','Data da inspeção alterada mediante justificativa.',{data_anterior:anterior,nova_data:novaData,justificativa:String(justificativa).trim(),inspecao_id:inspecaoId});return data;}
async function corrigirDataInspecaoRealizada(inspecaoId,novaData,justificativa){assertAccess();const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Inspeção fora da sua abrangência.');if(upper(i.status)==='CONCLUIDA')throw new Error('Não é possível alterar a data de uma inspeção concluída.');if(!(i.data_realizada||upper(i.status)==='REALIZADA'))throw new Error('A inspeção ainda não foi registrada como realizada.');if(!novaData)throw new Error('Informe a data correta da inspeção.');if(!justificativa||!String(justificativa).trim())throw new Error('A justificativa é obrigatória para corrigir a data da inspeção realizada.');const anterior=i.data_realizada||i.data_agendada||null;if(String(anterior)===String(novaData))throw new Error('A nova data deve ser diferente da data atualmente registrada.');const now=new Date().toISOString();const {data,error}=await c.from('legalizacao_inspecoes').update({data_agendada:novaData,data_realizada:novaData,status:'REALIZADA',updated_at:now}).eq('id',inspecaoId).select('*').single();if(error)throw error;await historicoProcesso(i.processo_id,'DATA_INSPECAO_REALIZADA_CORRIGIDA','Data da inspeção realizada corrigida mediante justificativa.',{data_anterior:anterior,nova_data:novaData,justificativa:String(justificativa).trim(),inspecao_id:inspecaoId});return data;}
async function atualizarItemInspecao(itemId,payload={}){assertAccess();const c=client(),resultado=upper(payload.resultado);if(!['PENDENTE','CONFORME','NAO_CONFORME','NAO_SE_APLICA'].includes(resultado))throw new Error('Resultado de inspeção inválido.');const {data:ant,error:ea}=await c.from('legalizacao_inspecao_itens').select('*').eq('id',itemId).single();if(ea)throw ea;const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',ant.inspecao_id).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Item fora da sua abrangência.');if(!['AGENDADA','REALIZADA','EM_INSPECAO'].includes(upper(i.status))||!i.data_agendada)throw new Error('Agende a inspeção antes de preencher o checklist.');const {data,error}=await c.from('legalizacao_inspecao_itens').update({resultado,observacao:clean(payload.observacao),orientacao:clean(payload.orientacao),analisado_por_id:currentUserId(),analisado_em:new Date().toISOString()}).eq('id',itemId).select('*').single();if(error)throw error;return data;}
async function registrarRealizacaoInspecao(inspecaoId,dataRealizada){assertAccess();const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Inspeção fora da sua abrangência.');const d=dataRealizada||today(),now=new Date().toISOString();const {data,error}=await c.from('legalizacao_inspecoes').update({data_realizada:d,status:'REALIZADA',responsavel_id:i.responsavel_id||currentUserId(),updated_at:now}).eq('id',inspecaoId).select('*').single();if(error)throw error;await historicoProcesso(i.processo_id,'INSPECAO_REALIZADA','Verificação in loco registrada.',{data_realizada:d});return data;}
async function excluirInspecao(inspecaoId,justificativa){
  assertAccess();if(!master()&&!sec())throw new Error('Somente SEC/MASTER podem excluir uma inspeção regulatória.');
  const motivo=clean(justificativa);if(!motivo||motivo.length<5)throw new Error('Informe uma justificativa para a exclusão da inspeção.');
  const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;
  if(upper(i.status)==='CONCLUIDA')throw new Error('Inspeção concluída não pode ser excluída por esta ação administrativa.');
  const now=new Date().toISOString();
  if(['EXCLUIDA','CANCELADA'].includes(upper(i.status)))throw new Error('Inspeção já encerrada administrativamente.');
  const {data,error}=await c.from('legalizacao_inspecoes').update({status:'EXCLUIDA',updated_at:now}).eq('id',inspecaoId).eq('status',i.status).select('*').single();if(error)throw error;
  try{
  await historicoProcesso(i.processo_id,'INSPECAO_EXCLUIDA_ADMINISTRATIVAMENTE','Inspeção retirada da fila operacional por SEC/MASTER.',{inspecao_id:i.id,numero_inspecao:i.numero_inspecao,data_agendada:i.data_agendada,data_realizada:i.data_realizada,status_anterior:i.status,justificativa:motivo,excluido_por_id:currentUserId()});
  }catch(err){throw new Error('Inspeção excluída, mas o histórico não foi gravado: '+(err.message||String(err)));}
  return data;
}
async function concluirInspecao(inspecaoId,payload={}){
  assertOperacaoNte();assertAccess();const c=client();const {data:i,error:ei}=await c.from('legalizacao_inspecoes').select('*').eq('id',inspecaoId).single();if(ei)throw ei;if(!master()&&Number(i.nte_id)!==Number(nteId()))throw new Error('Inspeção fora da sua abrangência.');if(!i.data_agendada||!['AGENDADA','REALIZADA','EM_INSPECAO'].includes(upper(i.status)))throw new Error('A inspeção precisa estar agendada antes da conclusão.');const {data:it,error:eii}=await c.from('legalizacao_inspecao_itens').select('id,resultado').eq('inspecao_id',inspecaoId);if(eii)throw eii;const pend=(it||[]).filter(x=>upper(x.resultado)==='PENDENTE');if(pend.length)throw new Error(`Ainda existem ${pend.length} item(ns) sem conclusão na inspeção.`);const rg=upper(payload.resultado_global);if(!['FAVORAVEL','FAVORAVEL_COM_RESSALVAS','DESFAVORAVEL'].includes(rg))throw new Error('Informe a conclusão técnica da inspeção.');const texto=clean(payload.relatorio_tecnico);if(!texto)throw new Error('Registre a conclusão/relatório técnico.');const now=new Date().toISOString();const {data,error}=await c.from('legalizacao_inspecoes').update({data_realizada:i.data_realizada||today(),status:'CONCLUIDA',resultado_global:rg,relatorio_tecnico:texto,conclusao:texto,relatorio_concluido_em:now,relatorio_concluido_por_id:currentUserId(),updated_at:now}).eq('id',inspecaoId).select('*').single();if(error)throw error;const etapaDestino=rg==='DESFAVORAVEL'?'ANALISE_FINAL':'AGUARDANDO_PUBLICACAO';const {error:ep}=await c.from('legalizacao_processos').update({status:'EM_ANDAMENTO',etapa_atual:etapaDestino,parecer_final:texto,decisao_final:rg==='DESFAVORAVEL'?'INDEFERIDO':'DEFERIDO',analise_final_concluida_em:rg==='DESFAVORAVEL'?null:now,analise_final_por_id:rg==='DESFAVORAVEL'?null:currentUserId(),atualizado_por_id:currentUserId(),updated_at:now}).eq('id',i.processo_id);if(ep)throw ep;await historicoProcesso(i.processo_id,rg==='DESFAVORAVEL'?'RELATORIO_TECNICO_DESFAVORAVEL':'AGUARDANDO_PUBLICACAO_DOE',rg==='DESFAVORAVEL'?'Inspeção concluída com resultado desfavorável; procedimento encaminhado para análise técnica e diligência.':'Inspeção concluída com resultado favorável; procedimento encaminhado automaticamente para Atos Legais, aguardando publicação no Diário Oficial.',{resultado_global:rg,numero_inspecao:i.numero_inspecao});return data;}
async function processoCredenciamento(processoId){assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('id',processoId).eq('tipo','CREDENCIAMENTO');q=scoped(q);const {data,error}=await q.maybeSingle();if(error)throw error;if(!data)throw new Error('Credenciamento não localizado na sua abrangência.');return data;}
async function concluirAnaliseFinal(processoId,payload={}){
  const c=client(),p=await processoCredenciamento(processoId);if(upper(p.etapa_atual)!=='ANALISE_FINAL')throw new Error('O processo não está na etapa de Análise Final.');
  const parecer=clean(payload.parecer_final);if(!parecer)throw new Error('Registre o parecer da análise final.');
  const {data:ins,error:ei}=await c.from('legalizacao_inspecoes').select('id,status,resultado_global').eq('processo_id',p.id).order('created_at',{ascending:false}).limit(1);if(ei)throw ei;const ultima=(ins||[])[0];if(!ultima||upper(ultima.status)!=='CONCLUIDA')throw new Error('A inspeção precisa estar concluída.');if(upper(ultima.resultado_global)==='DESFAVORAVEL')throw new Error('A inspeção desfavorável não pode seguir para publicação. Registre a diligência cabível.');
  const now=new Date().toISOString(),registro={parecer_final:parecer,decisao_final:'DEFERIDO',analise_final_concluida_em:now,analise_final_por_id:currentUserId(),status:'EM_ANDAMENTO',etapa_atual:'AGUARDANDO_PUBLICACAO',atualizado_por_id:currentUserId(),updated_at:now};
  const {data,error}=await c.from('legalizacao_processos').update(registro).eq('id',p.id).select('*').single();if(error)throw error;await historicoProcesso(p.id,'ANALISE_FINAL_CONCLUIDA','Análise final deferida; processo aguardando publicação.',{decisao:'DEFERIDO'});return data;
}
async function registrarPublicacao(processoId,payload={}){
  const c=client(),p=await processoCredenciamento(processoId);if(upper(p.etapa_atual)!=='AGUARDANDO_PUBLICACAO')throw new Error('O processo não está aguardando publicação.');
  const numero=clean(payload.numero_ato),dataAto=clean(payload.data_ato),dataPublicacao=clean(payload.data_publicacao),referencia=clean(payload.referencia_doe);if(!numero||!dataAto||!dataPublicacao||!referencia)throw new Error('Informe número e data do ato, data da publicação e referência do DOE.');
  const inicio=clean(payload.vigencia_inicio),fim=clean(payload.vigencia_fim);if(inicio&&fim&&fim<inicio)throw new Error('O fim da vigência não pode ser anterior ao início.');
  const link=clean(payload.doe_url);if(link&&!/^https?:\/\//i.test(link))throw new Error('O link do DOE deve iniciar com http:// ou https://.');
  const now=new Date().toISOString(),registro={tipo_ato:clean(payload.tipo_ato)||'CREDENCIAMENTO',numero_ato:numero,data_ato:dataAto,data_publicacao:dataPublicacao,referencia_doe:referencia,doe_url:link,vigencia_inicio:inicio,vigencia_fim:fim,publicado_em:now,publicado_por_id:currentUserId(),status:'EM_ANDAMENTO',etapa_atual:'PUBLICADO',atualizado_por_id:currentUserId(),updated_at:now};
  const {data,error}=await c.from('legalizacao_processos').update(registro).eq('id',p.id).select('*').single();if(error)throw error;
  const atoLegal={instituicao_id:p.instituicao_id,ato:clean(payload.tipo_ato)||'CREDENCIAMENTO',tipo_ato:clean(payload.tipo_ato)||'CREDENCIAMENTO',numero_ato:numero,data_publicacao:dataPublicacao,numero_processo:p.numero_sei,vigencia_inicio:inicio,vigencia_fim:fim,vigencia_origem:'PUBLICACAO_DOE',detalhe:`Ato publicado no DOE. ${referencia}`,fonte:link||referencia,situacao_registro:'CONFIRMADO',criado_por_id:currentUserId()};const {error:ea}=await c.from('legalizacao_atos_legais').insert(atoLegal);if(ea)throw ea;
  atosControleCache=null;await historicoProcesso(p.id,'PUBLICACAO_REGISTRADA','Publicação no Diário Oficial registrada no SIGEE.',{numero_ato:numero,data_publicacao:dataPublicacao,referencia_doe:referencia});return data;
}
async function concluirCredenciamento(processoId){
  const c=client(),p=await processoCredenciamento(processoId);if(upper(p.etapa_atual)!=='PUBLICADO'||!p.data_publicacao||!p.numero_ato)throw new Error('Registre a publicação antes de concluir o credenciamento.');
  const now=new Date().toISOString();const {data,error}=await c.from('legalizacao_processos').update({status:'CONCLUIDO',etapa_atual:'CREDENCIAMENTO_CONCLUIDO',credenciamento_concluido_em:now,credenciamento_concluido_por_id:currentUserId(),atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.id).select('*').single();if(error)throw error;
  const {error:ei}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:'CREDENCIADA',atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.instituicao_id);if(ei)throw ei;await historicoProcesso(p.id,'CREDENCIAMENTO_CONCLUIDO','Credenciamento concluído após registro da publicação.',{numero_ato:p.numero_ato,data_publicacao:p.data_publicacao});resumoCache=null;return data;
}

async function listarAlteracoesCadastrais(){assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*,instituicao:legalizacao_instituicoes(id,nome_instituicao,municipio,nte_id)').eq('tipo','ALTERACAO_CADASTRAL').order('created_at',{ascending:false}).limit(300);q=scoped(q);const {data,error}=await q;if(error)throw error;const lista=data||[],ids=lista.map(x=>x.id);if(!ids.length)return lista;const {data:it,error:ei}=await c.from('legalizacao_checklist_processo').select('*').in('processo_id',ids).order('id',{ascending:true});if(ei)throw ei;const cids=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let cats=[];if(cids.length){const r=await c.from('legalizacao_checklist_catalogo').select('*').in('id',cids).order('ordem',{ascending:true});if(r.error)throw r.error;cats=r.data||[];}const cm=new Map(cats.map(x=>[String(x.id),x]));return lista.map(x=>({...x,checklist:(it||[]).filter(i=>String(i.processo_id)===String(x.id)).map(i=>({...i,catalogo:cm.get(String(i.catalogo_id))||null}))}));}
async function obterDadosAtuaisAlteracao(instituicaoId){
  assertAccess();const c=client(),inst=await oneScoped('legalizacao_instituicoes',instituicaoId);let escola=null;
  if(inst.escola_id){try{escola=await obterEscolaMestre(inst.escola_id);}catch(_){escola=null;}}
  const {data:mt,error:em}=await c.from('legalizacao_mantenedoras').select('id,razao_social,cnpj,ativa,created_at').eq('instituicao_id',inst.id).order('created_at',{ascending:false}).limit(20);if(em)throw em;
  const mantenedora=(mt||[]).find(x=>x.ativa!==false)||(mt||[])[0]||null;
  return {instituicao_id:inst.id,escola_id:inst.escola_id||null,denominacao_atual:clean(inst.nome_instituicao||escola?.nome_escola||escola?.nome),mantenedora_atual:mantenedora?{razao_social:clean(mantenedora.razao_social),cnpj:digits(mantenedora.cnpj,14)}:null,endereco_atual:{cep:digits(inst.cep||escola?.cep,8),logradouro:clean(inst.logradouro||escola?.logradouro||escola?.endereco),numero:clean(inst.numero||escola?.numero),complemento:clean(inst.complemento||escola?.complemento),bairro:clean(inst.bairro||escola?.bairro),municipio:clean(inst.municipio||escola?.municipio),uf:clean(inst.uf||escola?.uf)||'BA'}};
}
async function iniciarAlteracaoCadastral(instituicaoId,payload={}){
  assertOperacaoNte();assertAccess();const inst=await oneScoped('legalizacao_instituicoes',instituicaoId),c=client(),vigente=await obterDadosAtuaisAlteracao(instituicaoId);const subt=upper(payload.subtipo||'');if(!['ENDERECO','DENOMINACAO','MANTENEDORA'].includes(subt))throw new Error('Tipo de alteração cadastral inválido.');if(!clean(payload.observacao))throw new Error('Registre a justificativa/observação da alteração cadastral.');
  const dados={};if(subt==='DENOMINACAO'){dados.denominacao_anterior=clean(vigente.denominacao_atual||inst.nome_instituicao);dados.denominacao_nova=clean(payload.denominacao_nova);if(!dados.denominacao_nova)throw new Error('Informe a nova denominação da instituição.');if(dados.denominacao_nova.toLocaleUpperCase('pt-BR')===dados.denominacao_anterior.toLocaleUpperCase('pt-BR'))throw new Error('A nova denominação deve ser diferente da denominação vigente.');}
  if(subt==='MANTENEDORA'){dados.mantenedora_razao_social_nova=clean(payload.mantenedora_razao_social_nova);dados.mantenedora_cnpj_novo=digits(payload.mantenedora_cnpj_novo,14);if(!dados.mantenedora_razao_social_nova)throw new Error('Informe a razão social da nova mantenedora.');if(!dados.mantenedora_cnpj_novo||!cnpjValido(dados.mantenedora_cnpj_novo))throw new Error('Informe um CNPJ válido para a nova mantenedora.');const {data:mt,error:em}=await c.from('legalizacao_mantenedoras').select('razao_social,cnpj').eq('instituicao_id',inst.id).order('created_at',{ascending:false}).limit(1);if(em)throw em;dados.mantenedora_razao_social_anterior=clean(vigente.mantenedora_atual?.razao_social||mt?.[0]?.razao_social);dados.mantenedora_cnpj_anterior=digits(vigente.mantenedora_atual?.cnpj||mt?.[0]?.cnpj,14)||null;}
  if(subt==='ENDERECO'){dados.cep_anterior=digits(vigente.endereco_atual?.cep,8)||null;dados.logradouro_anterior=clean(vigente.endereco_atual?.logradouro)||null;dados.numero_anterior=clean(vigente.endereco_atual?.numero)||null;dados.complemento_anterior=clean(vigente.endereco_atual?.complemento)||null;dados.bairro_anterior=clean(vigente.endereco_atual?.bairro)||null;dados.municipio_anterior=clean(vigente.endereco_atual?.municipio)||null;dados.cep_novo=digits(payload.cep_novo,8);dados.logradouro_novo=clean(payload.logradouro_novo);dados.numero_novo=clean(payload.numero_novo);dados.complemento_novo=clean(payload.complemento_novo);dados.bairro_novo=clean(payload.bairro_novo);dados.municipio_novo=clean(payload.municipio_novo);if(!dados.cep_novo||!dados.logradouro_novo||!dados.municipio_novo)throw new Error('Informe CEP, logradouro e município do novo endereço.');}
  const now=new Date().toISOString(),row={instituicao_id:inst.id,nte_id:inst.nte_id,tipo:'ALTERACAO_CADASTRAL',subtipo:subt,numero_sei:null,data_protocolo:null,prazo_etapa:clean(payload.prazo_etapa),observacao:clean(payload.observacao),dados_alteracao:dados,status:'EM_ANDAMENTO',etapa_atual:`CHECKLIST_MUDANCA_${subt}`,responsavel_id:currentUserId(),criado_por_id:currentUserId(),atualizado_por_id:currentUserId(),created_at:now,updated_at:now};
  const {data,error}=await c.from('legalizacao_processos').insert(row).select('*').single();if(error)throw error;
  let cq=c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo',`MUDANCA_${subt}`).eq('ativo',true).order('ordem',{ascending:true});cq=upper(inst.tipo_cadastro)==='PRIVADA'?cq.eq('aplica_privada',true):cq.eq('aplica_publica',true);const {data:cat,error:ec}=await cq;if(ec)throw ec;if(!(cat||[]).length)throw new Error(`Checklist de Mudança de ${subt.toLowerCase()} não parametrizado. Execute o SQL desta entrega.`);const rows=cat.map(x=>({processo_id:data.id,catalogo_id:x.id,status:'NAO_APRESENTADO'}));const {error:ei}=await c.from('legalizacao_checklist_processo').insert(rows);if(ei)throw ei;
  const fluxo=subt==='ENDERECO'?'CHECKLIST_SEI_INSPECAO_DOE':'CHECKLIST_SEI_AGUARDANDO_PUBLICACAO_DOE';await historicoProcesso(data.id,'ABERTURA_ALTERACAO_CADASTRAL','Procedimento de alteração cadastral aberto. O cadastro vigente somente será modificado após a publicação e consolidação do ato no Diário Oficial.',{subtipo:subt,dados_alteracao:dados,fluxo});return data;
}
async function registrarProcessoSeiAlteracao(processoId,payload={}){
  assertOperacaoNte();assertAccess();const c=client();let q=c.from('legalizacao_processos').select('*').eq('id',processoId).eq('tipo','ALTERACAO_CADASTRAL');q=scoped(q);const {data:p,error:ep}=await q.maybeSingle();if(ep)throw ep;if(!p)throw new Error('Procedimento de alteração cadastral não localizado.');if(clean(p.numero_sei))throw new Error('Este procedimento já possui Processo SEI registrado.');
  const {data:it,error:ei}=await c.from('legalizacao_checklist_processo').select('status,catalogo_id').eq('processo_id',p.id);if(ei)throw ei;const ids=[...new Set((it||[]).map(x=>x.catalogo_id).filter(Boolean))];let obrig=new Set();if(ids.length){const {data:cats,error:ec}=await c.from('legalizacao_checklist_catalogo').select('id,obrigatorio').in('id',ids);if(ec)throw ec;obrig=new Set((cats||[]).filter(x=>x.obrigatorio).map(x=>String(x.id)));}const pend=(it||[]).filter(x=>obrig.has(String(x.catalogo_id))&&!['APRESENTADO','CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pend.length)throw new Error(`Ainda existem ${pend.length} item(ns) obrigatório(s) pendentes no checklist.`);
  const sei=clean(payload.numero_sei);if(!sei)throw new Error('Informe o número do Processo SEI.');const dataProtocolo=clean(payload.data_protocolo)||today(),subt=upper(p.subtipo),etapa=subt==='ENDERECO'?'ANALISE_DOCUMENTAL':'AGUARDANDO_PUBLICACAO',now=new Date().toISOString();const {data,error}=await c.from('legalizacao_processos').update({numero_sei:sei,data_protocolo:dataProtocolo,etapa_atual:etapa,atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.id).select('*').single();if(error)throw error;await historicoProcesso(p.id,'PROCESSO_SEI_REGISTRADO',subt==='ENDERECO'?'Checklist concluído e Processo SEI registrado. Procedimento liberado para inspeção no novo endereço.':'Checklist documental concluído e Processo SEI registrado. Procedimento encaminhado para Aguardando Publicação, sem inspeção.',{numero_sei:sei,data_protocolo:dataProtocolo,subtipo:subt,proxima_etapa:etapa});return data;
}

async function registrarAcaoIrregularidade(acompanhamentoId,payload={}){assertAccess();const c=client();const id=Number(acompanhamentoId),acao=String(payload.acao||'').toUpperCase(),data=clean(payload.data_acao),obs=clean(payload.observacao);if(!id||!data||!obs)throw new Error('Informe a data e o registro da ação.');let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('id',id);q=scoped(q);const {data:ac,error:e0}=await q.maybeSingle();if(e0)throw e0;if(!ac)throw new Error('Acompanhamento não localizado no território.');const esperado={VISITA_TECNICA_ORIENTACAO:'NOTIFICACAO_01',NOTIFICACAO_01:'NOTIFICACAO_02',NOTIFICACAO_02:'NOTIFICACAO_03'}[String(ac.etapa_atual||'VISITA_TECNICA_ORIENTACAO').toUpperCase()];if(!esperado||acao!==esperado)throw new Error('A ação informada não corresponde à próxima etapa disponível.');let prazo=null,dias=null,sei=null,status='EM_ACOMPANHAMENTO';if(acao==='NOTIFICACAO_03'){sei=clean(payload.numero_sei);if(!sei)throw new Error('Informe o Processo SEI do encaminhamento ao Ministério Público.');status='ENCAMINHADO_MP';}else{dias=Number(payload.prazo_dias);if(![15,20,25,30,35,40,45,50,60].includes(dias))throw new Error('Selecione o prazo concedido para esta ação.');const d=new Date(data+'T12:00:00');d.setDate(d.getDate()+dias);prazo=d.toISOString().slice(0,10);}const upd={etapa_atual:acao,status,prazo_atual:prazo,prazo_dias:dias,updated_at:new Date().toISOString()};if(acao==='NOTIFICACAO_03'){upd.numero_sei_mp=sei;upd.data_encaminhamento_mp=data;}const {error:e1}=await c.from('legalizacao_irregularidade_acompanhamentos').update(upd).eq('id',id);if(e1)throw e1;const label={NOTIFICACAO_01:'Notificação 01',NOTIFICACAO_02:'Notificação 02 (Reiteração)',NOTIFICACAO_03:'Notificação 03 (Encaminhamento ao Ministério Público)'}[acao];const desc=acao==='NOTIFICACAO_03'?`${label}. Processo SEI: ${sei}. ${obs}`:`${label}. Prazo concedido: ${dias} dias. ${obs}`;const {error:e2}=await c.from('legalizacao_irregularidade_eventos').insert({acompanhamento_id:id,tipo_evento:acao,data_evento:data,prazo_limite:prazo,descricao:desc,criado_por_id:currentUserId()});if(e2)throw e2;return true;}

async function garantirChecklistIrregularidade(acompanhamentoId){
  assertAccess();const c=client(),id=Number(acompanhamentoId);if(!id)throw new Error('Acompanhamento inválido.');
  let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('id',id);q=scoped(q);const {data:ac,error:ea}=await q.maybeSingle();if(ea)throw ea;if(!ac)throw new Error('Acompanhamento não localizado no território.');
  const {data:inst,error:einst}=await c.from('legalizacao_instituicoes').select('id,credenciada_res_26_2016').eq('id',ac.instituicao_id).maybeSingle();if(einst)throw einst;
  const {data:exist,error:ee}=await c.from('legalizacao_irregularidade_checklist').select('*').eq('acompanhamento_id',id).order('irregularidade_codigo',{ascending:true}).order('ordem',{ascending:true});if(ee)throw ee;
  const existentes=exist||[],irregs=Array.isArray(ac.irregularidades)?ac.irregularidades:[];if(!irregs.length)return existentes;
  const existentesPorIrreg=new Set(existentes.map(x=>upper(x.irregularidade_codigo)).filter(Boolean));
  const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]+/g,' ').trim().toUpperCase();
  const {data:ofertas,error:eo}=await c.from('legalizacao_oferta_catalogo').select('*').eq('ativo',true).order('ordem',{ascending:true});if(eo)throw eo;
  const alvo={
    AUTORIZACAO_VENCIDA_EF1:['FUNDAMENTAL I','ANOS INICIAIS'],OFERTA_SEM_AUTORIZACAO_EF1:['FUNDAMENTAL I','ANOS INICIAIS'],
    AUTORIZACAO_VENCIDA_EF2:['FUNDAMENTAL II','ANOS FINAIS'],OFERTA_SEM_AUTORIZACAO_EF2:['FUNDAMENTAL II','ANOS FINAIS'],
    AUTORIZACAO_VENCIDA_EM:['ENSINO MEDIO'],OFERTA_SEM_AUTORIZACAO_EM:['ENSINO MEDIO']
  };
  const rows=[];
  // Instituições sem credenciamento confirmado conforme a Resolução CEE/BA nº 26/2016
  // precisam instruir o credenciamento institucional junto com a regularização das ofertas.
  // O bloco é único para o acompanhamento e não substitui os checklists de autorização/renovação.
  const codigoCredRes26='CREDENCIAMENTO_RES_26_2016';
  if(inst?.credenciada_res_26_2016!==true&&!existentesPorIrreg.has(codigoCredRes26)){
    const {data:catsCred,error:ecred}=await c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo','CREDENCIAMENTO').eq('ativo',true).order('ordem',{ascending:true});if(ecred)throw ecred;
    for(const r of catsCred||[])rows.push({acompanhamento_id:id,irregularidade_codigo:codigoCredRes26,fonte_catalogo:'CREDENCIAMENTO_RES_26_2016',catalogo_origem_id:r.id,codigo_requisito:clean(r.codigo||r.codigo_item),descricao:clean(r.descricao||r.nome||r.titulo)||'Documento para credenciamento conforme Resolução CEE/BA nº 26/2016',obrigatorio:r.obrigatorio!==false,referencia_normativa:clean(r.referencia_normativa)||'Res. CEE/BA nº 26/2016',ordem:Number(r.ordem||0),status:'NAO_APRESENTADO',criado_por_id:currentUserId()});
  }
  for(const irrRaw of irregs){
    const irr=upper(irrRaw);if(existentesPorIrreg.has(irr))continue;
    if(irr==='UNIDADE_FILIAL_SEM_AUTORIZACAO_CREDENCIAMENTO'){
      const {data:cats,error}=await c.from('legalizacao_checklist_catalogo').select('*').eq('tipo_processo','CREDENCIAMENTO').eq('ativo',true).order('ordem',{ascending:true});if(error)throw error;
      for(const r of cats||[])rows.push({acompanhamento_id:id,irregularidade_codigo:irr,fonte_catalogo:'CREDENCIAMENTO',catalogo_origem_id:r.id,codigo_requisito:clean(r.codigo||r.codigo_item),descricao:clean(r.descricao||r.nome||r.titulo)||'Documento de credenciamento',obrigatorio:r.obrigatorio!==false,referencia_normativa:clean(r.referencia_normativa)||'A_VALIDAR',ordem:Number(r.ordem||0),status:'NAO_APRESENTADO',criado_por_id:currentUserId()});
      continue;
    }
    const termos=(alvo[irr]||[]).map(norm);const oferta=(ofertas||[]).find(o=>{const texto=norm([o.codigo,o.nome,o.titulo,o.descricao,o.etapa,o.modalidade,o.etapa_modalidade,o.grupo].filter(Boolean).join(' '));if(irr.endsWith('_EF1'))return (texto.includes('ANOS INICIAIS')||texto.includes('FUNDAMENTAL I'))&&!texto.includes('FUNDAMENTAL II');if(irr.endsWith('_EF2'))return texto.includes('ANOS FINAIS')||texto.includes('FUNDAMENTAL II');if(irr.endsWith('_EM'))return texto.includes('ENSINO MEDIO');return termos.some(t=>t&&texto.includes(t));});
    if(!oferta){
      const {data:reqsGlobais,error:erg}=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').eq('ativo',true).is('oferta_catalogo_id',null).order('ordem',{ascending:true});if(erg)throw erg;
      for(const r of reqsGlobais||[])rows.push({acompanhamento_id:id,irregularidade_codigo:irr,fonte_catalogo:'OFERTA',catalogo_origem_id:r.id,codigo_requisito:clean(r.codigo),descricao:clean(r.descricao||r.nome||r.titulo)||'Requisito documental geral para autorização de oferta',obrigatorio:r.obrigatorio!==false,referencia_normativa:clean(r.referencia_normativa)||'A_VALIDAR',ordem:Number(r.ordem||0),status:'NAO_APRESENTADO',criado_por_id:currentUserId()});
      continue;
    }
    const tipoProcedimento=irr.includes('AUTORIZACAO_VENCIDA')?'RENOVACAO':'AUTORIZACAO';
    const {data:reqsTodos,error}=await c.from('legalizacao_oferta_requisitos_catalogo').select('*').eq('ativo',true).or(`oferta_catalogo_id.is.null,oferta_catalogo_id.eq.${Number(oferta.id)}`).order('ordem',{ascending:true});if(error)throw error;
    const reqs=(reqsTodos||[]).filter(r=>{const tp=upper(r.tipo_procedimento||'GERAL');return !r.tipo_procedimento||tp==='GERAL'||tp===tipoProcedimento;});
    const seen=new Set();for(const r of reqs){const k=String(r.codigo||r.id);if(seen.has(k))continue;seen.add(k);rows.push({acompanhamento_id:id,irregularidade_codigo:irr,fonte_catalogo:'OFERTA',catalogo_origem_id:r.id,codigo_requisito:clean(r.codigo),descricao:clean(r.descricao||r.requisito||r.nome||r.titulo)||'Requisito documental da oferta',obrigatorio:r.obrigatorio!==false,referencia_normativa:clean(r.referencia_normativa)||'A_VALIDAR',ordem:Number(r.ordem||0),status:'NAO_APRESENTADO',criado_por_id:currentUserId()});}
  }
  if(rows.length){const {error}=await c.from('legalizacao_irregularidade_checklist').upsert(rows,{onConflict:'acompanhamento_id,irregularidade_codigo,fonte_catalogo,catalogo_origem_id',ignoreDuplicates:true});if(error){if(String(error.code||'')==='23514'&&String(error.message||'').includes('legalizacao_irregularidade_checklist_fonte_catalogo_check'))throw new Error('A estrutura do checklist precisa da migração RC12.0.10A.32.1. Execute a SQL de compatibilidade no Supabase e abra novamente o acompanhamento.');throw error;}}
  const {data:lista,error:el}=await c.from('legalizacao_irregularidade_checklist').select('*').eq('acompanhamento_id',id).order('irregularidade_codigo',{ascending:true}).order('ordem',{ascending:true});if(el)throw el;return lista||[];
}
async function atualizarChecklistIrregularidade(itemId,payload={}){
  assertAccess();const c=client(),id=Number(itemId),status=upper(payload.status);if(!['NAO_APRESENTADO','APRESENTADO','EM_ANALISE','CONFORME','NAO_CONFORME','NAO_SE_APLICA'].includes(status))throw new Error('Situação documental inválida.');
  const {data:item,error:ei}=await c.from('legalizacao_irregularidade_checklist').select('*').eq('id',id).single();if(ei)throw ei;let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('id',item.acompanhamento_id);q=scoped(q);const {data:ac,error:ea}=await q.maybeSingle();if(ea)throw ea;if(!ac)throw new Error('Checklist fora da sua abrangência.');
  const {data,error}=await c.from('legalizacao_irregularidade_checklist').update({status,observacao:clean(payload.observacao),analisado_por_id:currentUserId(),analisado_em:new Date().toISOString(),atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',id).select('*').single();if(error)throw error;return data;
}
async function registrarSeiRegularizacaoIrregularidade(acompanhamentoId,payload={}){
  assertAccess();const c=client(),id=Number(acompanhamentoId),sei=clean(payload.numero_sei),data=clean(payload.data_sei)||today();if(!sei)throw new Error('Informe o número do Processo SEI.');
  let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('id',id);q=scoped(q);const {data:ac,error:ea}=await q.maybeSingle();if(ea)throw ea;if(!ac)throw new Error('Acompanhamento não localizado no território.');
  const itens=await garantirChecklistIrregularidade(id);if(!itens.length)throw new Error('O checklist documental ainda não possui requisitos vinculados. Revise a parametrização regulatória.');
  const irregs=Array.isArray(ac.irregularidades)?ac.irregularidades.map(upper):[],cobertas=new Set(itens.map(x=>upper(x.irregularidade_codigo)).filter(Boolean)),semChecklist=irregs.filter(x=>!cobertas.has(x));if(semChecklist.length)throw new Error(`Ainda existem ${semChecklist.length} irregularidade(s) sem checklist documental parametrizado. O Processo SEI não pode ser liberado.`);
  // O SEI passa a ser definido antes da abertura dos atos regulatórios vinculados.
  const {data:instSei,error:eInstSei}=await c.from('legalizacao_instituicoes').select('credenciada_res_26_2016').eq('id',ac.instituicao_id).maybeSingle();if(eInstSei)throw eInstSei;
  if(instSei?.credenciada_res_26_2016!==true&&!cobertas.has('CREDENCIAMENTO_RES_26_2016'))throw new Error('O checklist de credenciamento conforme a Resolução CEE/BA nº 26/2016 ainda não foi gerado. O Processo SEI permanece bloqueado.');
  const pend=itens.filter(x=>x.obrigatorio!==false&&!['CONFORME','NAO_SE_APLICA'].includes(upper(x.status)));if(pend.length)throw new Error(`Ainda existem ${pend.length} documento(s) obrigatório(s) sem conformidade. O Processo SEI só pode ser registrado após a documentação completa.`);
  const {data:links,error:elinks}=await c.from('legalizacao_irregularidade_procedimentos').select('id,processo_id').eq('acompanhamento_id',id);if(elinks)throw elinks;
  const now=new Date().toISOString();const {error:e1}=await c.from('legalizacao_irregularidade_acompanhamentos').update({numero_sei_regularizacao:sei,data_sei_regularizacao:data,regularizacao_documental_em:now,status:'REGULARIZACAO_EM_ACOMPANHAMENTO',updated_at:now}).eq('id',id);if(e1)throw e1;
  const procIds=(links||[]).map(x=>Number(x.processo_id)).filter(Boolean);if(procIds.length){const {error:ep}=await c.from('legalizacao_processos').update({numero_sei:sei,data_protocolo:data,updated_at:now}).in('id',procIds);if(ep)throw ep;const {error:ev}=await c.from('legalizacao_irregularidade_procedimentos').update({numero_sei:sei}).eq('acompanhamento_id',id);if(ev)throw ev;}
  const {error:e2}=await c.from('legalizacao_irregularidade_eventos').insert({acompanhamento_id:id,tipo_evento:'PROCESSO_SEI_REGULARIZACAO',data_evento:data,prazo_limite:ac.prazo_atual,descricao:`Processo SEI definido para a abertura dos atos regulatórios da regularização: ${sei}.`,criado_por_id:currentUserId()});if(e2)throw e2;return true;
}
async function listarProcedimentosRegularizacaoIrregularidade(acompanhamentoId){
  assertAccess();const c=client(),id=Number(acompanhamentoId);let q=c.from('legalizacao_irregularidade_acompanhamentos').select('id,nte_id').eq('id',id);q=scoped(q);const {data:ac,error:ea}=await q.maybeSingle();if(ea)throw ea;if(!ac)throw new Error('Acompanhamento não localizado no território.');
  const {data,error}=await c.from('legalizacao_irregularidade_procedimentos').select('*,processo:legalizacao_processos(id,tipo,subtipo,status,etapa_atual,numero_sei,created_at)').eq('acompanhamento_id',id).order('created_at',{ascending:true});if(error)throw error;return data||[];
}
async function sugerirProcedimentosRegularizacaoIrregularidade(acompanhamentoId){
  const ac=await obterAcompanhamentoIrregularidade(acompanhamentoId);const existentes=await listarProcedimentosRegularizacaoIrregularidade(ac.id),by=new Set(existentes.map(x=>x.irregularidade_codigo));
  const mapa={AUTORIZACAO_VENCIDA_EF1:{tipo:'RENOVACAO',subtipo:'RENOVACAO',label:'Renovação de autorização — Ensino Fundamental I'},AUTORIZACAO_VENCIDA_EF2:{tipo:'RENOVACAO',subtipo:'RENOVACAO',label:'Renovação de autorização — Ensino Fundamental II'},AUTORIZACAO_VENCIDA_EM:{tipo:'RENOVACAO',subtipo:'RENOVACAO',label:'Renovação de autorização — Ensino Médio'},OFERTA_SEM_AUTORIZACAO_EF1:{tipo:'AUTORIZACAO',subtipo:'AUTORIZACAO',label:'Autorização — Ensino Fundamental I'},OFERTA_SEM_AUTORIZACAO_EF2:{tipo:'AUTORIZACAO',subtipo:'AUTORIZACAO',label:'Autorização — Ensino Fundamental II'},OFERTA_SEM_AUTORIZACAO_EM:{tipo:'AUTORIZACAO',subtipo:'AUTORIZACAO',label:'Autorização — Ensino Médio'},UNIDADE_FILIAL_SEM_AUTORIZACAO_CREDENCIAMENTO:{tipo:'CREDENCIAMENTO',subtipo:'CREDENCIAMENTO',label:'Credenciamento/regularização da unidade (filial)'}};
  return (Array.isArray(ac.irregularidades)?ac.irregularidades:[]).map(codigo=>({...mapa[codigo],irregularidade_codigo:codigo,criado:by.has(codigo),vinculo:existentes.find(x=>x.irregularidade_codigo===codigo)||null})).filter(x=>x.tipo);
}
async function criarProcedimentoRegularizacaoIrregularidade(acompanhamentoId,irregularidadeCodigo){
  assertAccess();const c=client(),ac=await obterAcompanhamentoIrregularidade(acompanhamentoId),codigo=upper(irregularidadeCodigo);
  const sei=clean(ac.numero_sei_regularizacao),dataSei=clean(ac.data_sei_regularizacao)||today();if(!sei)throw new Error('Registre o Processo SEI da regularização antes de abrir o ato regulatório.');
  const sugestoes=await sugerirProcedimentosRegularizacaoIrregularidade(ac.id),sug=sugestoes.find(x=>x.irregularidade_codigo===codigo);if(!sug)throw new Error('Não foi possível determinar o procedimento regulatório para esta irregularidade.');if(sug.criado)return sug.vinculo;
  let processo=null;
  if(['AUTORIZACAO','RENOVACAO'].includes(sug.tipo)){
    const itens=(ac.checklist||[]).filter(x=>x.irregularidade_codigo===codigo&&x.fonte_catalogo==='OFERTA'),origens=[...new Set(itens.map(x=>Number(x.catalogo_origem_id)).filter(Boolean))];
    const {data:reqs,error:er}=origens.length?await c.from('legalizacao_oferta_requisitos_catalogo').select('oferta_catalogo_id').in('id',origens):{data:[],error:null};if(er)throw er;const ofertaIds=[...new Set((reqs||[]).map(x=>Number(x.oferta_catalogo_id)).filter(Boolean))];if(!ofertaIds.length)throw new Error('A oferta correspondente não foi localizada no catálogo. Revise a parametrização antes de criar o procedimento.');
    processo=await iniciarProcedimentoOferta(ac.instituicao_id,{subtipo:sug.subtipo,oferta_catalogo_ids:ofertaIds,numero_sei:sei,data_protocolo:dataSei,observacao:`Procedimento originado da fiscalização de irregularidade #${ac.id}: ${sug.label}.`});
  }else{
    processo=await iniciarCredenciamento(ac.instituicao_id,{subtipo:'CREDENCIAMENTO',numero_sei:sei,data_protocolo:dataSei,observacao:`Regularização de credenciamento originada da fiscalização #${ac.id}.`});
  }
  const row={acompanhamento_id:ac.id,irregularidade_codigo:codigo,processo_id:processo.id,tipo_procedimento:sug.tipo,subtipo_procedimento:sug.subtipo,numero_sei:sei,criado_por_id:currentUserId()};const {data:link,error:el}=await c.from('legalizacao_irregularidade_procedimentos').insert(row).select('*').single();if(el)throw el;
  await c.from('legalizacao_irregularidade_eventos').insert({acompanhamento_id:ac.id,tipo_evento:'PROCEDIMENTO_REGULATORIO_ABERTO',data_evento:today(),descricao:`${sug.label} aberto a partir da fiscalização. Processo SEI ${sei} · procedimento regulatório #${processo.id}.`,criado_por_id:currentUserId()});return {...link,processo};
}
async function podeConcluirRegularizacaoIrregularidade(acompanhamentoId){const links=await listarProcedimentosRegularizacaoIrregularidade(acompanhamentoId);if(!links.length)return{pode:false,motivo:'Nenhum procedimento regulatório foi vinculado à regularização.',links};const pend=links.filter(x=>upper(x.processo?.status)!=='CONCLUIDO');return{pode:pend.length===0,motivo:pend.length?`${pend.length} procedimento(s) regulatório(s) ainda não concluído(s).`:'Todos os procedimentos vinculados estão concluídos.',links};}

async function listarAcompanhamentosIrregularidade(){assertAccess();const c=client();let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*,instituicao:legalizacao_instituicoes(id,nome_instituicao,cod_inep,municipio,nte_id)').order('created_at',{ascending:false}).limit(300);q=scoped(q);const {data,error}=await q;if(error)throw error;return data||[];}
async function obterAcompanhamentoIrregularidade(acompanhamentoId){assertAccess();const c=client(),id=Number(acompanhamentoId);let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*,instituicao:legalizacao_instituicoes(id,nome_instituicao,cod_inep,municipio,nte_id)').eq('id',id);q=scoped(q);const {data:ac,error}=await q.maybeSingle();if(error)throw error;if(!ac)throw new Error('Acompanhamento não localizado no território.');const [{data:eventos,error:ee},checklist]=await Promise.all([c.from('legalizacao_irregularidade_eventos').select('*').eq('acompanhamento_id',id).order('data_evento',{ascending:true}).order('created_at',{ascending:true}),garantirChecklistIrregularidade(id)]);if(ee)throw ee;return {...ac,eventos:eventos||[],checklist:checklist||[]};}
async function registrarRegularizacaoIrregularidade(acompanhamentoId,payload={}){assertAccess();const c=client(),id=Number(acompanhamentoId),situacao=upper(payload.situacao),data=clean(payload.data_acao)||today(),obs=clean(payload.observacao);if(!['REGULARIZACAO_INICIADA','REGULARIZADO'].includes(situacao))throw new Error('Situação de regularização inválida.');if(!obs)throw new Error('Registre as providências/evidências da regularização.');let q=c.from('legalizacao_irregularidade_acompanhamentos').select('*').eq('id',id);q=scoped(q);const {data:ac,error:e0}=await q.maybeSingle();if(e0)throw e0;if(!ac)throw new Error('Acompanhamento não localizado no território.');if(['ENCAMINHADO_MP','REGULARIZADO'].includes(upper(ac.status)))throw new Error('Este acompanhamento já está encerrado para novas ações de regularização.');if(!clean(ac.numero_sei_regularizacao))throw new Error('Conclua o checklist documental e registre o Processo SEI da regularização antes de avançar esta situação.');if(situacao==='REGULARIZADO'){const valid=await podeConcluirRegularizacaoIrregularidade(id);if(!valid.pode)throw new Error(valid.motivo);}const status=situacao==='REGULARIZADO'?'REGULARIZADO':'REGULARIZACAO_EM_ACOMPANHAMENTO';const upd={status,updated_at:new Date().toISOString()};if(situacao==='REGULARIZADO')upd.prazo_atual=null;const {error:e1}=await c.from('legalizacao_irregularidade_acompanhamentos').update(upd).eq('id',id);if(e1)throw e1;const {error:e2}=await c.from('legalizacao_irregularidade_eventos').insert({acompanhamento_id:id,tipo_evento:situacao,data_evento:data,prazo_limite:situacao==='REGULARIZADO'?null:ac.prazo_atual,descricao:obs,criado_por_id:currentUserId()});if(e2)throw e2;return true;}
async function iniciarAcompanhamentoIrregularidade(instituicaoId,payload={}){assertAccess();const inst=await oneScoped('legalizacao_instituicoes',instituicaoId),c=client();const codInep=String(payload.cod_inep||'').replace(/\D/g,'').trim();if(codInep&&codInep!==String(inst.cod_inep||'').replace(/\D/g,'')){const {error:eCod}=await c.from('legalizacao_instituicoes').update({cod_inep:codInep,updated_at:new Date().toISOString()}).eq('id',inst.id);if(eCod)throw eCod;inst.cod_inep=codInep;try{await c.from('logs_sigee').insert({usuario_id:currentUserId(),acao:'ATUALIZACAO_COD_INEP_INSPECAO',modulo:'LEGALIZACAO',detalhes:`Código INEP/MEC informado/atualizado durante Visita Técnica de Orientação: ${codInep}`});}catch(_){}}const irregs=Array.isArray(payload.irregularidades)?payload.irregularidades.filter(Boolean):[];if(!irregs.length||!clean(payload.ciente_nome)||!clean(payload.ciente_funcao)||!clean(payload.declaracao_ciencia)||!clean(payload.acordo_firmado)||!clean(payload.data_visita)||!clean(payload.prazo_regularizacao)||!Number(payload.prazo_dias))throw new Error('Preencha a visita técnica, irregularidades, ciência do representante, acordo firmado e prazo em dias.');const mapa={AUTORIZACAO_VENCIDA_EF1:'Autorização vencida do Ensino Fundamental I',AUTORIZACAO_VENCIDA_EF2:'Autorização vencida do Ensino Fundamental II',AUTORIZACAO_VENCIDA_EM:'Autorização vencida do Ensino Médio',OFERTA_SEM_AUTORIZACAO_EF1:'Oferta de Ensino Fundamental I sem autorização',OFERTA_SEM_AUTORIZACAO_EF2:'Oferta de Ensino Fundamental II sem autorização',OFERTA_SEM_AUTORIZACAO_EM:'Oferta de Ensino Médio sem autorização',UNIDADE_FILIAL_SEM_AUTORIZACAO_CREDENCIAMENTO:'Unidade de Ensino (filial) sem autorização/credenciamento'};const descricao=irregs.map(x=>mapa[x]||x).join('; ');const row={instituicao_id:inst.id,nte_id:inst.nte_id,etapa_atual:'VISITA_TECNICA_ORIENTACAO',status:'EM_ACOMPANHAMENTO',data_visita:payload.data_visita,prazo_atual:payload.prazo_regularizacao,irregularidade:descricao,irregularidades:irregs,ciente_nome:clean(payload.ciente_nome),ciente_funcao:clean(payload.ciente_funcao),declaracao_ciencia:clean(payload.declaracao_ciencia),acordo_firmado:clean(payload.acordo_firmado),prazo_dias:Number(payload.prazo_dias),responsavel_id:currentUserId()};const {data,error}=await c.from('legalizacao_irregularidade_acompanhamentos').insert(row).select('*').single();if(error)throw error;await c.from('legalizacao_irregularidade_eventos').insert({acompanhamento_id:data.id,tipo_evento:'VISITA_TECNICA_ORIENTACAO',data_evento:payload.data_visita,prazo_limite:payload.prazo_regularizacao,descricao:`${descricao}. Representante: ${clean(payload.ciente_nome)} (${clean(payload.ciente_funcao)}). Acordo: ${clean(payload.acordo_firmado)}`,criado_por_id:currentUserId()});return data;}
async function listarEnquadramentos(){assertAccess();const c=client();let q=c.from('legalizacao_enquadramentos').select('*').order('created_at',{ascending:false}).limit(300);q=scoped(q);const {data,error}=await q;if(error)throw error;return data||[];}
async function iniciarEnquadramento(payload={}){assertAccess();const c=client(),n=nteId();if(!n&&!master())throw new Error('Usuário sem NTE definido.');if(!clean(payload.nome_estabelecimento)||!clean(payload.municipio)||!clean(payload.data_identificacao)||!clean(payload.prazo_adequacao)||!clean(payload.constatacao)||!clean(payload.responsavel_inicial))throw new Error('Preencha os dados mínimos do enquadramento.');const row={nte_id:Number(payload.nte_id||n),nome_estabelecimento:clean(payload.nome_estabelecimento),municipio:clean(payload.municipio),data_identificacao:payload.data_identificacao,prazo_atual:payload.prazo_adequacao,constatacao:clean(payload.constatacao),responsavel_inicial:clean(payload.responsavel_inicial),status:'EM_ENQUADRAMENTO',etapa_atual:'CADASTRO_PRELIMINAR',responsavel_id:currentUserId()};const {data,error}=await c.from('legalizacao_enquadramentos').insert(row).select('*').single();if(error)throw error;await c.from('legalizacao_enquadramento_eventos').insert({enquadramento_id:data.id,tipo_evento:'IDENTIFICACAO',data_evento:payload.data_identificacao,prazo_limite:payload.prazo_adequacao,descricao:clean(payload.constatacao),criado_por_id:currentUserId()});return data;}
async function obterProntuarioPorEscola(escolaId){const inst=await habilitarProntuario(escolaId);return obterProntuario(inst.id);}

async function listarProcedimentosAguardandoPublicacao(){
  assertAccess();const c=client(),escopoIds=await idsInstituicoesNoEscopo();if(Array.isArray(escopoIds)&&!escopoIds.length)return[];
  let q=c.from('legalizacao_processos').select('*').eq('etapa_atual','AGUARDANDO_PUBLICACAO').neq('status','CONCLUIDO').order('updated_at',{ascending:false}).limit(1500);
  if(Array.isArray(escopoIds))q=q.in('instituicao_id',escopoIds);const {data,error}=await q;if(error)throw error;const lista=data||[];
  const ids=[...new Set(lista.map(x=>Number(x.instituicao_id)).filter(Boolean))];let inst=[];
  for(let i=0;i<ids.length;i+=300){let iq=c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,municipio,cod_inep,tipo_cadastro,rede').in('id',ids.slice(i,i+300));iq=scoped(iq);const r=await iq;if(r.error)throw r.error;inst.push(...(r.data||[]));}
  const im=new Map(inst.map(x=>[String(x.id),x]));return lista.filter(x=>im.has(String(x.instituicao_id))).map(x=>({...x,instituicao:im.get(String(x.instituicao_id))}));
}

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
const lotesDoeReprocessamentoPreparados=new Set();
async function prepararReprocessamentoDoeNaoFinalizado(rows=[]){
  const c=client(),lote=clean(rows?.[0]?.lote_id);if(!lote||lotesDoeReprocessamentoPreparados.has(lote))return{reprocessado:false,removidos:0};
  const datas=[...new Set((rows||[]).map(x=>String(x.data_publicacao||'').slice(0,10)).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)))];
  if(!datas.length){lotesDoeReprocessamentoPreparados.add(lote);return{reprocessado:false,removidos:0};}
  let removidos=0;
  for(const dataDoe of datas){
    const {data:anteriores,error}=await c.from('legalizacao_atos_importacao')
      .select('id,status_match,lote_id,arquivo_origem,data_publicacao,confirmado_em')
      // RC57 — reprocessamento é isolado pelo lote físico. Nunca remover ocorrências
      // pendentes de outro arquivo/edição apenas porque compartilham a mesma data.
      .eq('lote_id',lote).eq('data_publicacao',dataDoe).limit(10000);
    if(error)throw error;
    if(!(anteriores||[]).length)continue;
    const ativos=(anteriores||[]).filter(x=>!['CONFIRMADO','REJEITADO'].includes(upper(x.status_match)));
    // Uma edição é considerada ainda não finalizada enquanto possuir ocorrências automáticas
    // ou pendentes. Decisões manuais (CONFIRMADO/REJEITADO) são preservadas.
    if(!ativos.length)continue;
    const ids=ativos.map(x=>Number(x.id)).filter(Boolean);
    for(let i=0;i<ids.length;i+=300){
      const {error:ed}=await c.from('legalizacao_atos_importacao').delete().in('id',ids.slice(i,i+300));
      if(ed)throw ed;
    }
    removidos+=ids.length;
  }
  lotesDoeReprocessamentoPreparados.add(lote);
  if(removidos){atosControleCache=null;resumoCache=null;}
  return{reprocessado:removidos>0,removidos};
}
// RC19 DIAGNOSTICO: somente telemetria local no console para a Resolução 303/2026.
function diagnosticoServiceDoe303(etapa,valor,extra={}){try{const texto=String(valor?.detalhe||'');const alvo=String(valor?.numero_publicacao||valor?.numero_ato||'').replace(/\s/g,'').startsWith('303')||/\b303\s*\/\s*2026\b/i.test(texto);if(!alvo)return;const rec={etapa,tamanho:texto.length,temArt4:/Art\.?\s*4[º°o]?/i.test(texto),temContinuacao26:/Resolu[cç][aã]o\s+CEE\s+(?:n[º°o]?\.?\s*)?0?26\s*\/\s*2016/i.test(texto),final:texto.slice(-700),...extra};window.SIGEE_DOE_DIAGNOSTICO_303=window.SIGEE_DOE_DIAGNOSTICO_303||[];window.SIGEE_DOE_DIAGNOSTICO_303.push(rec);console.group(`[SIGEE DOE RC19 SERVICE] 303/2026 · ${etapa}`);console.table({tamanho:rec.tamanho,temArt4:rec.temArt4,temContinuacao26:rec.temContinuacao26});console.log(rec.final);console.log(rec);console.groupEnd();}catch(e){console.warn('[SIGEE DOE RC19 SERVICE] falha no diagnóstico',e);}}
async function importarAtosLote(rows=[]){
  assertAccess();if(!podeGerirDoe())throw new Error('A importação de atos é autorizada apenas para os perfis Master e SEC.');
  if(!Array.isArray(rows)||!rows.length)return[];for(const r of rows)diagnosticoServiceDoe303('04B_ENTRADA_SERVICE',r,{status:r.status_match});
  if(rows.length>200)throw new Error('Cada lote pode conter no máximo 200 registros.');
  const c=client();
  // Ao importar novamente uma data ainda não finalizada, refazemos a leitura com o parser
  // vigente. Registros automáticos/pendentes anteriores são substituídos; confirmações e
  // rejeições manuais permanecem preservadas para auditoria.
  await prepararReprocessamentoDoeNaoFinalizado(rows);

  // RC15: reimportar o mesmo DOE também pode reparar a evidência documental de um ato
  // já CONFIRMADO. A decisão humana, o vínculo institucional e o status são imutáveis;
  // atualizamos somente os campos documentais extraídos da mesma espécie+número+data.
  // Assim a Resolução 303/2026 pode receber o Art. 3º/Art. 4º completos sem criar
  // duplicidade nem exigir desfazer a confirmação existente.
  // RC21: não restringir a descoberta do CONFIRMADO à data do DOE. Registros legados
  // podem ter data_publicacao nula/divergente; a RC17 previa fallback espécie+número, mas
  // esse fallback nunca enxergava tais registros porque a consulta anterior já os excluía.
  // Buscamos os CONFIRMADOS pelos números presentes no lote e fazemos a preferência por
  // espécie+número+data em memória, com fallback seguro por espécie+número.
  const numerosLote=[...new Set(rows.map(x=>String(x.numero_publicacao||'').trim()).filter(Boolean))];
  const confirmados=[];
  for(let i=0;i<numerosLote.length;i+=100){
    const nums=numerosLote.slice(i,i+100);
    const {data,error}=await c.from('legalizacao_atos_importacao')
      .select('id,status_match,ato,numero_publicacao,data_publicacao,instituicao_id,escola_id,escola_nome,nte_numero,municipio,detalhe,arquivo_origem,linha_origem')
      .eq('status_match','CONFIRMADO').in('numero_publicacao',nums).limit(10000);
    if(error)throw error;confirmados.push(...(data||[]));
  }
  const normNum=v=>upper(String(v||'').replace(/\s+/g,''));
  const chaveDoc=x=>`${upper(x?.ato)}|${normNum(x?.numero_publicacao)}|${String(x?.data_publicacao||'').slice(0,10)}`;
  const chaveAto=x=>`${upper(x?.ato)}|${normNum(x?.numero_publicacao)}`;
  const confirmadosPorChave=new Map(confirmados.map(x=>[chaveDoc(x),x]));
  // RC17: registros confirmados antigos podem ter data_publicacao divergente/nula por terem
  // sido criados antes da normalização do DOE. Para reparo documental, espécie+número é a
  // identidade editorial primária; a data continua sendo preferida quando disponível.
  const confirmadosPorAto=new Map();
  for(const x of confirmados){const k=chaveAto(x);if(!confirmadosPorAto.has(k))confirmadosPorAto.set(k,[]);confirmadosPorAto.get(k).push(x);}
  const restantes=[];
  const reparados=[];
  for(const row of rows){
    let existente=confirmadosPorChave.get(chaveDoc(row));
    if(!existente){const candidatos=confirmadosPorAto.get(chaveAto(row))||[];if(candidatos.length===1)existente=candidatos[0];}
    if(!existente){restantes.push(row);continue;}diagnosticoServiceDoe303('05B_CONFIRMADO_EXISTENTE',existente,{id:existente.id,status:existente.status_match});diagnosticoServiceDoe303('05C_ROW_REIMPORTADA',row,{status:row.status_match});
    // RC24: atos já CONFIRMADOS também precisam receber regras regulatórias introduzidas
    // depois da confirmação original. A reimportação não reabre a conferência; apenas
    // reconcilia os metadados derivados do próprio texto documental.
    const regVidaReimportada=regularizacaoVidaEscolarDoe(row),decisaoNegativaReimportada=decisaoNegativaAtoImportado(row),usarRegVida=!!regVidaReimportada&&decisaoNegativaReimportada;
    const vigInicioReconciliada=usarRegVida?`${regVidaReimportada.inicio}-01-01`:(row.vigencia_inicio||existente.vigencia_inicio||null);
    const vigFimReconciliada=usarRegVida?`${regVidaReimportada.fim}-12-31`:(row.vigencia_fim||existente.vigencia_fim||null);
    const vigOrigemReconciliada=usarRegVida?'REGULARIZACAO_VIDA_ESCOLAR':(row.vigencia_origem||existente.vigencia_origem||null);
    const upd={
      detalhe:(String(row.detalhe||'').length>=String(existente.detalhe||'').length?row.detalhe:existente.detalhe)||null,
      arquivo_origem:row.arquivo_origem||null,
      // RC51: lote_id + linha_origem formam a identidade física da ocorrência.
      // Em reimportação, um CONFIRMADO mantém essa chave histórica imutável.
      numero_processo:row.numero_processo||null,
      cnpj_extraido:row.cnpj_extraido||null,
      endereco_extraido:row.endereco_extraido||null,
      vigencia_inicio:vigInicioReconciliada,
      vigencia_fim:vigFimReconciliada,
      vigencia_origem:vigOrigemReconciliada
    };
    const {data:atualizado,error}=await c.from('legalizacao_atos_importacao').update(upd).eq('id',existente.id).eq('status_match','CONFIRMADO').select('id,status_match,ato,numero_publicacao,data_publicacao,instituicao_id,escola_id,escola_nome,nte_numero,municipio,detalhe,arquivo_origem,linha_origem').single();
    if(error)throw error;
    if(!atualizado)throw new Error(`Não foi possível reparar a evidência do ato confirmado ${row.numero_publicacao||''}.`);
    diagnosticoServiceDoe303('06_ATUALIZADO_IMPORTACAO',atualizado,{id:existente.id,status:'CONFIRMADO'});
    // RC16: o prontuário mantém uma cópia documental em legalizacao_atos_legais.
    // Sincroniza a mesma evidência reparada pelo importacao_id, sem alterar vínculo,
    // decisão, espécie, número, status de confirmação ou autoria da conferência.
    const atoUpd={detalhe:upd.detalhe,numero_processo:upd.numero_processo,vigencia_inicio:upd.vigencia_inicio,vigencia_fim:upd.vigencia_fim,vigencia_origem:upd.vigencia_origem};
    let qAto=c.from('legalizacao_atos_legais').update(atoUpd).eq('importacao_id',existente.id).eq('situacao_registro','CONFIRMADO');
    let {error:errorAto}=await qAto;if(errorAto)throw errorAto;
    // Legado: alguns atos legais confirmados não possuem importacao_id. Sincroniza também
    // por instituição + espécie + número, sem tocar em vínculo/status/autoria.
    const vincId=Number(existente.instituicao_id)||null;
    if(vincId){
      // RC57 — fallback legado só pode sincronizar a MESMA publicação documental.
      // Número isolado não é identidade suficiente: números podem se repetir em anos/espécies.
      let qLeg=c.from('legalizacao_atos_legais').update(atoUpd)
        .eq('instituicao_id',vincId).eq('numero_ato',row.numero_publicacao).eq('situacao_registro','CONFIRMADO');
      if(row.ato)qLeg=qLeg.eq('ato',row.ato);
      if(row.data_publicacao)qLeg=qLeg.eq('data_publicacao',row.data_publicacao);
      const {error:eLeg}=await qLeg;if(eLeg)throw eLeg;
      // Aplica retroativamente o efeito operacional da regularização da vida escolar ao
      // cadastro/ofertas, sem alterar a decisão histórica de INDEFERIMENTO do ato.
      if(usarRegVida){
        const instReconciliada=await oneScoped('legalizacao_instituicoes',vincId,{globalDoe:true});
        if(instReconciliada?.id){
          const rowEfeito={...row,id:existente.id,detalhe:upd.detalhe,vigencia_inicio:upd.vigencia_inicio,vigencia_fim:upd.vigencia_fim,vigencia_origem:upd.vigencia_origem};
          await aplicarEfeitoRegulatorioAtoConfirmado(instReconciliada,rowEfeito,Number(existente.escola_id)||Number(instReconciliada.escola_id)||null);
        }
      }
    }
    reparados.push({...existente,...upd,status_match:'CONFIRMADO'});
  }
  rows=restantes;
  // Não recriar ocorrência automática quando a mesma espécie+número+publicação já está CONFIRMADA.
  // O confirmado é preservado como registro soberano; a importação continua normalmente para os demais atos.
  if(rows.length&&confirmados.length){
    const norm=x=>upper(x||'').replace(/[^A-Z0-9]/g,'');
    rows=rows.filter(r=>!confirmados.some(cnf=>{
      const mesmoNumero=clean(cnf.numero_publicacao)===clean(r.numero_publicacao);
      const mesmaEspecie=norm(cnf.ato)===norm(r.ato);
      const dc=String(cnf.data_publicacao||'').slice(0,10),dr=String(r.data_publicacao||'').slice(0,10);
      return mesmoNumero&&mesmaEspecie&&dc&&dr&&dc===dr;
    }));
  }

  // RC48: reimportação idempotente do mesmo lote.
  // A chave única do banco é (lote_id, linha_origem). Se uma linha desse lote já existe,
  // ela é reconciliada em vez de provocar novo INSERT. CONFIRMADO/REJEITADO permanecem
  // soberanos; somente ocorrências automáticas/pendentes recebem a nova extração.
  if(rows.length){
    const lotes=[...new Set(rows.map(x=>clean(x.lote_id)).filter(Boolean))];
    const existentes=[];
    for(let i=0;i<lotes.length;i+=20){
      const {data,error}=await c.from('legalizacao_atos_importacao')
        .select('id,lote_id,linha_origem,status_match,ato,numero_publicacao,data_publicacao,instituicao_id,escola_id,escola_nome,confirmado_em')
        .in('lote_id',lotes.slice(i,i+20)).limit(10000);
      if(error)throw error;existentes.push(...(data||[]));
    }
    const chaveLinha=x=>`${clean(x?.lote_id)}|${String(x?.linha_origem??'')}`;
    const porLinha=new Map(existentes.map(x=>[chaveLinha(x),x]));
    const pendentesInsert=[];
    for(const row of rows){
      const ex=porLinha.get(chaveLinha(row));
      if(!ex){pendentesInsert.push(row);continue;}
      const st=upper(ex.status_match);
      if(['CONFIRMADO','REJEITADO'].includes(st)||ex.confirmado_em){continue;}
      const upd={...row};
      delete upd.id;
      delete upd.lote_id;
      delete upd.linha_origem;
      // identidade física da ocorrência permanece a mesma; o conteúdo é recalculado pelo parser atual.
      const {data:atualizado,error}=await c.from('legalizacao_atos_importacao')
        .update(upd).eq('id',ex.id)
        .select('id,status_match,escola_id,instituicao_id').single();
      if(error)throw error;
      if(atualizado)reparados.push(atualizado);
    }
    rows=pendentesInsert;
  }
  if(!rows.length){atosControleCache=null;resumoCache=null;return reparados;}
  // RC50: persistência idempotente linha a linha.
  // Não dependemos mais de UPSERT em lote para tratar a chave (lote_id, linha_origem):
  // cada ocorrência consulta a chave física, atualiza somente registro não encerrado e
  // insere apenas quando ela realmente não existe. Se houver corrida e o INSERT receber
  // 23505, a linha vencedora é relida e o processamento continua sem abortar o Diário.
  const persistirLinha=async row=>{
    const lote=clean(row?.lote_id),linha=Number(row?.linha_origem);
    if(!lote||!Number.isFinite(linha))throw new Error('Ocorrência DOE sem lote_id/linha_origem válida.');
    const localizar=async()=>{
      const {data,error}=await c.from('legalizacao_atos_importacao')
        .select('id,status_match,escola_id,instituicao_id,confirmado_em')
        .eq('lote_id',lote).eq('linha_origem',linha).maybeSingle();
      if(error)throw error;return data||null;
    };
    let ex=await localizar();
    if(ex){
      if(['CONFIRMADO','REJEITADO'].includes(upper(ex.status_match))||ex.confirmado_em)return ex;
      const upd={...row};delete upd.id;delete upd.lote_id;delete upd.linha_origem;
      const {data,error}=await c.from('legalizacao_atos_importacao').update(upd).eq('id',ex.id)
        .select('id,status_match,escola_id,instituicao_id').single();
      if(error)throw error;return data;
    }
    const {data,error}=await c.from('legalizacao_atos_importacao').insert(row)
      .select('id,status_match,escola_id,instituicao_id').single();
    if(!error)return data;
    const msg=String(error?.message||error||'');
    const duplicada=String(error?.code||'')==='23505'||/duplicate key value violates unique constraint|lote_id_linha_origem_key/i.test(msg);
    if(!duplicada)throw error;
    ex=await localizar();
    if(!ex)throw error;
    if(['CONFIRMADO','REJEITADO'].includes(upper(ex.status_match))||ex.confirmado_em)return ex;
    const upd={...row};delete upd.id;delete upd.lote_id;delete upd.linha_origem;
    const {data:rec,error:er}=await c.from('legalizacao_atos_importacao').update(upd).eq('id',ex.id)
      .select('id,status_match,escola_id,instituicao_id').single();
    if(er)throw er;return rec;
  };
  const gravados=[];
  for(const row of rows){const g=await persistirLinha(row);if(g)gravados.push(g);}
  return [...reparados,...gravados];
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
async function sanearReferenciasNormativasPendentes(rows=[]){
  const refs=(rows||[]).filter(r=>['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO'].includes(upper(r.status_match))&&ehReferenciaNormativaImportada(r));
  if(!refs.length)return rows||[];
  const c=client(),now=new Date().toISOString();
  for(const r of refs){
    const nota=`[SANEAMENTO DOE RC7] ${now} · referência normativa/fundamentação detectada; não constitui ato regulatório individual da instituição.`;
    const {error}=await c.from('legalizacao_atos_importacao').update({status_match:'REJEITADO',detalhe:`${r.detalhe||''}\n\n${nota}`.trim()}).eq('id',r.id);
    if(error)throw error;r.status_match='REJEITADO';r.detalhe=`${r.detalhe||''}\n\n${nota}`.trim();
  }
  return rows||[];
}
function paginaDoeImportada(r){
  const n=Number(r?.linha_origem);if(!Number.isFinite(n)||n<=0)return null;
  return n>=100000?Math.floor(n/100000):(n>100?Math.floor(n/100):null);
}
function nomeInstituicaoDoeLimpo(v){
  return clean(String(v||'').replace(/\s+O\s+CONSELHO\s+ESTADUAL\s+DE\s+EDUCA[CÇ][AÃ]O[\s\S]*$/i,'').replace(/\s+O\s+CONSELHO[\s\S]*$/i,'')).trim();
}
function tipoBaseCadeiaDoe(v){return upper(v).replace(/^(?:INDEFERIMENTO_|DEFERIMENTO_PARCIAL_)+/,'');}
async function consolidarPareceresNaFilaDoe(rows=[]){
  const lista=rows||[],ativos=new Set(['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']);
  const pareceres=lista.filter(x=>upper(x.ato)==='PARECER'&&ativos.has(upper(x.status_match))),resolucoes=lista.filter(x=>upper(x.ato)==='RESOLUCAO'&&ativos.has(upper(x.status_match)));
  if(!pareceres.length||!resolucoes.length)return lista;
  const usados=new Set(),c=client(),agora=new Date().toISOString();
  for(const r of resolucoes){
    const pg=paginaDoeImportada(r),lote=clean(r.lote_id),data=String(r.data_publicacao||'').slice(0,10),linha=Number(r.linha_origem)||0,base=tipoBaseCadeiaDoe(r.tipo_ato);
    let candidatos=pareceres.filter(p=>!usados.has(p.id)&&(!lote||!p.lote_id||clean(p.lote_id)===lote)&&(!data||!p.data_publicacao||String(p.data_publicacao).slice(0,10)===data)&&(pg==null||paginaDoeImportada(p)===pg));
    const comp=candidatos.filter(p=>tipoBaseCadeiaDoe(p.tipo_ato)===base);if(comp.length)candidatos=comp;
    candidatos.sort((a,b)=>Math.abs(linha-(Number(a.linha_origem)||0))-Math.abs(linha-(Number(b.linha_origem)||0)));
    const p=candidatos[0];if(!p)continue;
    const dist=Math.abs(linha-(Number(p.linha_origem)||0));if(pg==null&&dist>600)continue;
    // Na publicação do CEE o Parecer e a Resolução são partes da mesma decisão. A Resolução
    // é o registro conferível; o Parecer enriquece identidade, processo, fundamentação e decisão.
    usados.add(p.id);
    const nomeR=nomeInstituicaoDoeLimpo(r.escola_nome),nomeP=nomeInstituicaoDoeLimpo(p.escola_nome),pValido=nomeP&&!/^Institui[cç][aã]o n[aã]o identificada/i.test(nomeP);
    const nome=pValido?nomeP:nomeR;
    const iid=Number(r.instituicao_id)||Number(p.instituicao_id)||null,eid=Number(r.escola_id)||Number(p.escola_id)||null;
    const proc=clean(r.numero_processo)||clean(p.numero_processo)||null,cnpj=clean(r.cnpj_extraido)||clean(p.cnpj_extraido)||null;
    const decisaoNeg=/\bINDEFER/i.test(String(p.tipo_ato||''))||/\bINDEFERIR\b/i.test(String(p.detalhe||''));
    const tipo=decisaoNeg&&!/^INDEFERIMENTO_/i.test(String(r.tipo_ato||''))?`INDEFERIMENTO_${tipoBaseCadeiaDoe(r.tipo_ato||p.tipo_ato||'ATO_REGULATORIO')}`:r.tipo_ato;
    const detalheBase=String(r.detalhe||'').trim(); // RC12: preservar integralmente o bloco documental da Resolução; não cortar no cabeçalho 'O CONSELHO'.
    const marcador='[PARECER VINCULADO]';const detalhe=detalheBase.includes(marcador)?detalheBase:`${detalheBase}\n\n${marcador} Parecer CEE nº ${p.numero_publicacao||'—'}${proc?` · Processo ${proc}`:''}.\n${String(p.detalhe||'').trim()}`.trim();
    const upd={escola_nome:nome||r.escola_nome,instituicao_id:iid,escola_id:eid,numero_processo:proc,cnpj_extraido:cnpj,tipo_ato:tipo,detalhe};
    const {error:er}=await c.from('legalizacao_atos_importacao').update(upd).eq('id',r.id);if(er)throw er;Object.assign(r,upd);
    const nota=`[CONSOLIDAÇÃO DOE RC9] ${agora} · Parecer ${p.numero_publicacao||''} incorporado à Resolução ${r.numero_publicacao||''}; Resolução mantida como ato principal da publicação.`;
    const {error:ep}=await c.from('legalizacao_atos_importacao').update({status_match:'DUPLICADO',detalhe:`${p.detalhe||''}\n\n${nota}`.trim()}).eq('id',p.id);if(ep)throw ep;p.status_match='DUPLICADO';
  }
  return lista;
}
async function listarAtosImportados(status=''){
  assertAccess();if(!podeGerirDoe())throw new Error('A conferência de importações é autorizada apenas para os perfis Master e SEC.');
  // RC57 — abrir a fila do DOE não executa saneamento específico de instituição/ato.
  // A tela de consulta deve refletir o banco, não modificá-lo silenciosamente.
  const c=client(),campos='id,lote_id,arquivo_origem,linha_origem,nte_numero,municipio,escola_nome,ato,tipo_ato,numero_publicacao,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,status_match,escola_id,instituicao_id,cnpj_extraido,detalhe,endereco_extraido,created_at,confirmado_em,confirmado_por_id',st=upper(status);
  const pagina=500,maxPaginas=12,alvosLote=25,acumulado=[];let offset=0,lotes=new Map();
  for(let p=0;p<maxPaginas;p++){
    let q=c.from('legalizacao_atos_importacao').select(campos).order('id',{ascending:false}).range(offset,offset+pagina-1);
    if(st==='ATIVAS')q=q.in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']);else if(st)q=q.eq('status_match',st);
    const {data,error}=await q;if(error)throw error;const lote=data||[];if(!lote.length)break;acumulado.push(...lote);
    if(st==='ATIVAS')for(const x of lote){const k=clean(x.lote_id)||`LEGADO:${clean(x.arquivo_origem)||String(x.id)}`;if(!lotes.has(k))lotes.set(k,x.created_at||'');}
    if(st==='ATIVAS'&&lotes.size>=alvosLote)break;if(lote.length<pagina)break;offset+=pagina;
  }
  if(st!=='ATIVAS'){const reconciliados=await reconciliarVinculosFortesDoe(acumulado);if(!st){await sanearReferenciasNormativasPendentes(reconciliados);await consolidarPareceresNaFilaDoe(reconciliados);return reconciliados.filter(x=>!['REJEITADO','DUPLICADO'].includes(upper(x.status_match)));}return reconciliados;}
  const selecionados=[...lotes.entries()].sort((a,b)=>String(b[1]).localeCompare(String(a[1]))).slice(0,alvosLote).map(x=>x[0]);
  const idsLote=selecionados.filter(k=>!String(k).startsWith('LEGADO:'));
  const legados=new Set(selecionados.filter(k=>String(k).startsWith('LEGADO:')));
  const resultado=[];
  for(let i=0;i<idsLote.length;i+=20){const parte=idsLote.slice(i,i+20);const {data,error}=await c.from('legalizacao_atos_importacao').select(campos).in('lote_id',parte).order('id',{ascending:false}).limit(5000);if(error)throw error;resultado.push(...(data||[]));}
  if(legados.size)resultado.push(...acumulado.filter(x=>legados.has(`LEGADO:${clean(x.arquivo_origem)||String(x.id)}`)));
  const vistos=new Set(),unicos=resultado.filter(x=>{if(vistos.has(x.id))return false;vistos.add(x.id);return true;});const reconciliados=await reconciliarVinculosFortesDoe(unicos);await sanearReferenciasNormativasPendentes(reconciliados);await consolidarPareceresNaFilaDoe(reconciliados);return reconciliados.filter(x=>!['REJEITADO','DUPLICADO'].includes(upper(x.status_match)));
}
async function obterAtoImportado(importacaoId){assertAccess();if(!podeGerirDoe())throw new Error('A conferência de importações é autorizada apenas para os perfis Master e SEC.');const id=Number(importacaoId);if(!id)throw new Error('Publicação inválida.');const c=client(),{data,error}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).maybeSingle();if(error)throw error;if(!data)throw new Error('Publicação importada não encontrada.');diagnosticoServiceDoe303('06B_OBTER_ATO_IMPORTADO',data,{id:data.id,status:data.status_match});return data;}

async function repararIdentidadesCanonicasDoe(){
  assertAccess();if(!podeGerirDoe())return{instituicoes:0,atosRevisao:0,vigencias:0};
  const c=client(),insts=[];
  for(let ini=0;ini<12000;ini+=1000){const {data,error}=await c.from('legalizacao_instituicoes').select('id,escola_id,nome_instituicao,cod_inep,municipio,nte_id').not('escola_id','is',null).order('id',{ascending:true}).range(ini,ini+999);if(error)throw error;insts.push(...(data||[]));if((data||[]).length<1000)break;}
  if(!insts.length)return{instituicoes:0,atosRevisao:0,vigencias:0};
  const escolaIds=[...new Set(insts.map(x=>Number(x.escola_id)).filter(Boolean))],mestres=new Map();
  for(let i=0;i<escolaIds.length;i+=300){const {data,error}=await c.from('escolas_sigee').select('id,nome_escola,nome,cod_mec,municipio,nte_id').in('id',escolaIds.slice(i,i+300));if(error)throw error;for(const e of data||[])mestres.set(Number(e.id),e);}
  let corrigidas=0,atosRevisao=0,vigencias=0;const norm=normalizarChaveDoe;
  for(const inst of insts){
    const mestre=mestres.get(Number(inst.escola_id));if(!mestre)continue;
    const nomeM=clean(mestre.nome_escola||mestre.nome),inepM=clean(mestre.cod_mec),munM=clean(mestre.municipio),nteM=mestre.nte_id??inst.nte_id;
    const divergente=(nomeM&&norm(inst.nome_instituicao)!==norm(nomeM))||(inepM&&digits(inst.cod_inep,30)!==digits(inepM,30))||(munM&&norm(inst.municipio)!==norm(munM))||String(inst.nte_id??'')!==String(nteM??'');
    if(divergente){const {error:eu}=await c.from('legalizacao_instituicoes').update({nome_instituicao:nomeM||inst.nome_instituicao,cod_inep:inepM||inst.cod_inep,municipio:munM||inst.municipio,nte_id:nteM,atualizado_por_id:currentUserId(),updated_at:new Date().toISOString()}).eq('id',inst.id);if(eu)throw eu;corrigidas++;}
    // Audita os atos mesmo quando a identidade já foi saneada em execução anterior.
    const {data:imports,error:ei}=await c.from('legalizacao_atos_importacao').select('id,ato,tipo_ato,escola_nome,status_match,detalhe,vigencia_inicio,vigencia_fim,vigencia_origem').eq('instituicao_id',inst.id).eq('status_match','CONFIRMADO').limit(1000);if(ei)throw ei;
    for(const imp of imports||[]){
      const nomeDoe=norm(imp.escola_nome),nomeCanon=norm(nomeM),tipo=normalizarOfertaAto([imp.tipo_ato,imp.ato,imp.detalhe].filter(Boolean).join(' ')),mudancaDenominacao=tipo.includes('MUDANCA')&&tipo.includes('DENOMIN');
      const compativel=!nomeDoe||!nomeCanon||nomeDoe===nomeCanon||nomeDoe.includes(nomeCanon)||nomeCanon.includes(nomeDoe);
      if(!compativel&&!mudancaDenominacao){
        const {error:el}=await c.from('legalizacao_atos_legais').update({situacao_registro:'VINCULO_A_REVISAR'}).eq('importacao_id',imp.id).eq('situacao_registro','CONFIRMADO');if(el)throw el;
        const {error:er}=await c.from('legalizacao_atos_importacao').update({instituicao_id:null,escola_id:null,status_match:'PENDENTE_CONFERENCIA'}).eq('id',imp.id);if(er)throw er;atosRevisao++;continue;
      }
      // Corrige passivo de atos positivos em que 2021-2025 (regularização histórica)
      // foi gravado como vigência. Reconhece "por 06 anos, a partir de 2026".
      const neg=decisaoNegativaAtoImportado(imp),txt=normalizarOfertaAto(imp.detalhe);
      if(!neg){
        const ma=txt.match(/\bPOR\s+0?(\d{1,2})\s+ANOS?\b/),mi=txt.match(/A\s+PARTIR\s+(?:DO\s+ANO\s+DE\s+|DE\s+)?((?:19|20)\d{2})/);
        if(ma&&mi){const anos=Number(ma[1]),ano=Number(mi[1]);if(anos>0&&anos<=20){const vi=`${ano}-01-01`,vf=`${ano+anos-1}-12-31`;if(imp.vigencia_inicio!==vi||imp.vigencia_fim!==vf||upper(imp.vigencia_origem)!=='ANO_INICIAL_E_PRAZO_DO_ATO'){const upd={vigencia_inicio:vi,vigencia_fim:vf,vigencia_origem:'ANO_INICIAL_E_PRAZO_DO_ATO'};const {error:ev}=await c.from('legalizacao_atos_importacao').update(upd).eq('id',imp.id);if(ev)throw ev;const {error:ea}=await c.from('legalizacao_atos_legais').update(upd).eq('importacao_id',imp.id).eq('situacao_registro','CONFIRMADO');if(ea)throw ea;vigencias++;}}
        }
      }
    }
  }
  if(corrigidas||atosRevisao||vigencias){escolaCache.clear();atosControleCache=null;resumoCache=null;}
  return{instituicoes:corrigidas,atosRevisao,vigencias};
}

async function consolidarPassivoHistoricoDoe(){
  assertAccess();if(!podeGerirDoe())throw new Error('A consolidação histórica do Diário Oficial é autorizada apenas para os perfis Master e SEC.');
  const reparoIdentidade=await repararIdentidadesCanonicasDoe();
  const c=client(),norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'').trim();
  const pend=[];for(let ini=0;ini<12000;ini+=1000){const {data,error}=await c.from('legalizacao_atos_importacao').select('id,instituicao_id,escola_id,ato,tipo_ato,numero_publicacao,data_publicacao,numero_processo,status_match').in('status_match',['IDENTIFICADO','PENDENTE_CONFERENCIA','AMBIGUO']).order('id',{ascending:true}).range(ini,ini+999);if(error)throw error;pend.push(...(data||[]));if((data||[]).length<1000)break;}
  if(!pend.length)return{analisados:0,consolidados:0,reparoIdentidade};
  const atos=[];for(let ini=0;ini<12000;ini+=1000){const {data,error}=await c.from('legalizacao_atos_legais').select('id,instituicao_id,escola_id,ato,tipo_ato,numero_ato,data_publicacao,numero_processo,situacao_registro').order('id',{ascending:true}).range(ini,ini+999);if(error)throw error;atos.push(...(data||[]));if((data||[]).length<1000)break;}
  const chaves=new Set();for(const a of atos){const vinc=Number(a.instituicao_id)?`I${Number(a.instituicao_id)}`:(Number(a.escola_id)?`E${Number(a.escola_id)}`:'');if(!vinc)continue;const num=norm(a.numero_ato),sei=norm(a.numero_processo),data=String(a.data_publicacao||'').slice(0,10),tipo=norm(a.tipo_ato||a.ato);if(num)chaves.add(`${vinc}|N:${num}|${data}`);if(sei)chaves.add(`${vinc}|S:${sei}|${tipo}`);}
  const ids=[];for(const r of pend){const vinc=Number(r.instituicao_id)?`I${Number(r.instituicao_id)}`:(Number(r.escola_id)?`E${Number(r.escola_id)}`:'');if(!vinc)continue;const num=norm(r.numero_publicacao),sei=norm(r.numero_processo),data=String(r.data_publicacao||'').slice(0,10),tipo=norm(r.tipo_ato||r.ato);if((num&&chaves.has(`${vinc}|N:${num}|${data}`))||(sei&&chaves.has(`${vinc}|S:${sei}|${tipo}`)))ids.push(Number(r.id));}
  for(let i=0;i<ids.length;i+=300){const {error}=await c.from('legalizacao_atos_importacao').update({status_match:'DUPLICADO'}).in('id',ids.slice(i,i+300));if(error)throw error;}
  atosControleCache=null;resumoCache=null;return{analisados:pend.length,consolidados:ids.length,reparoIdentidade};
}
async function resumoImportacaoAtos(){assertAccess();if(!podeGerirDoe())return null;const c=client(),contar=async status=>{let q=c.from('legalizacao_atos_importacao').select('id',{count:'exact',head:true});if(status)q=q.eq('status_match',status);const {count,error}=await q;if(error)throw error;return Number(count||0);};const [total,identificados,pendentes,ambiguos,confirmados,duplicados,rejeitados]=await Promise.all([contar(),contar('IDENTIFICADO'),contar('PENDENTE_CONFERENCIA'),contar('AMBIGUO'),contar('CONFIRMADO'),contar('DUPLICADO'),contar('REJEITADO')]);return{total,identificados,pendentes,ambiguos,confirmados,duplicados,rejeitados};}
function limparAjustesAtoImportado(ajustes={}){const permitidos=['ato','tipo_ato','numero_publicacao','numero_processo','data_publicacao','vigencia_inicio','vigencia_fim','escola_nome'];const out={};for(const k of permitidos){if(!Object.prototype.hasOwnProperty.call(ajustes,k))continue;out[k]=clean(ajustes[k]);}return out;}
function normalizarChaveDoe(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
async function buscarCandidatosVinculoDoeDireto(r){
  const c=client(),cnpj=digits(r?.cnpj_extraido,14),nome=clean(r?.escola_nome),nomeNorm=normalizarChaveDoe(nome),municipio=clean(r?.municipio),munNorm=normalizarChaveDoe(municipio),achados=[];
  const add=(x,origem)=>{if(!x)return;const iid=Number(x.prontuario_id||x.instituicao_id||x.id)||null,eid=Number(x.escola_id||x.id_escola)||null;if(!iid&&!eid)return;achados.push({...x,prontuario_id:iid,escola_id:eid,_origem_vinculo:origem});};
  // 1) Prontuários atuais: consulta sem restringir a escola_id nulo. Esse fallback cobre
  // cadastros existentes que por algum motivo ainda não estejam refletidos na view do catálogo.
  if(nome){
    let q=c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').ilike('nome_instituicao',nome).limit(50);q=scoped(q);
    const {data,error}=await q;if(error)throw error;for(const x of data||[]){if(!munNorm||normalizarChaveDoe(x.municipio)===munNorm)add(x,'legalizacao_instituicoes:nome');}
  }
  // 2) CNPJ direto do prontuário (quando o CNPJ estiver salvo na própria instituição).
  if(cnpj.length===14){
    const out=[];for(let ini=0;ini<10000;ini+=1000){let q=c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').order('id',{ascending:true}).range(ini,ini+999);q=scoped(q);const {data,error}=await q;if(error)throw error;out.push(...(data||[]));if((data||[]).length<1000)break;}
    for(const x of out){if(digits(x.cnpj,14)===cnpj)add(x,'legalizacao_instituicoes:cnpj');}
    // 3) CNPJ da mantenedora: é a fonte mais comum nas publicações de instituições privadas.
    const mantenedoras=[];for(let ini=0;ini<10000;ini+=1000){const {data,error}=await c.from('legalizacao_mantenedoras').select('instituicao_id,cnpj,razao_social').order('instituicao_id',{ascending:true}).range(ini,ini+999);if(error)throw error;mantenedoras.push(...(data||[]));if((data||[]).length<1000)break;}
    const ids=[...new Set(mantenedoras.filter(m=>digits(m.cnpj,14)===cnpj).map(m=>Number(m.instituicao_id)).filter(Boolean))];
    for(let i=0;i<ids.length;i+=300){let q=c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,cod_inep,cod_sec,cnpj,municipio').in('id',ids.slice(i,i+300));q=scoped(q);const {data,error}=await q;if(error)throw error;for(const x of data||[])add(x,'legalizacao_mantenedoras:cnpj');}
  }
  // 4) Cadastro mestre legado. Se o prontuário ainda não tiver sido materializado, o nome
  // da escola no cadastro mestre é suficiente para habilitá-lo quando nome + município forem inequívocos.
  if(nome){
    let q=c.from('escolas_sigee').select('id,nome_escola,nome,municipio,nte_id,cod_mec').or(`nome_escola.ilike.${nome},nome.ilike.${nome}`).limit(50);const {data,error}=await q;if(error)throw error;
    for(const e of data||[]){const en=normalizarChaveDoe(e.nome_escola||e.nome),em=normalizarChaveDoe(e.municipio);if(en===nomeNorm&&(!munNorm||em===munNorm))add({escola_id:e.id,nome_instituicao:e.nome_escola||e.nome,municipio:e.municipio,nte_id:e.nte_id,cod_inep:e.cod_mec},'escolas_sigee:nome');}
  }
  return achados;
}
async function resolverInstituicaoDoePorSei(numeroSei){
  const sei=clean(numeroSei);if(!sei)return null;
  const c=client();
  const {data:ps,error}=await c.from('legalizacao_processos').select('id,instituicao_id,numero_sei').eq('numero_sei',sei).limit(50);
  if(error)throw error;
  const ids=[...new Set((ps||[]).map(x=>Number(x.instituicao_id)).filter(Boolean))];
  if(ids.length!==1)return null;
  const inst=await oneScoped('legalizacao_instituicoes',ids[0],{globalDoe:true});
  return inst||null;
}
async function reconciliarVinculosFortesDoe(rows=[]){
  const lista=rows||[],comSei=lista.filter(x=>clean(x.numero_processo));
  if(!comSei.length)return lista;
  const c=client(),seis=[...new Set(comSei.map(x=>clean(x.numero_processo)).filter(Boolean))];
  const mapa=new Map();
  for(let i=0;i<seis.length;i+=100){
    const {data,error}=await c.from('legalizacao_processos').select('id,instituicao_id,numero_sei').in('numero_sei',seis.slice(i,i+100)).limit(1000);
    if(error)throw error;
    for(const p of data||[]){const k=clean(p.numero_sei);if(!mapa.has(k))mapa.set(k,new Set());if(p.instituicao_id)mapa.get(k).add(Number(p.instituicao_id));}
  }
  const ids=[...new Set([...mapa.values()].flatMap(set=>set.size===1?[...set]:[]))];
  const instMap=new Map();
  for(let i=0;i<ids.length;i+=200){
    const {data,error}=await c.from('legalizacao_instituicoes').select('id,escola_id,nte_id,nome_instituicao,municipio,cod_inep,cnpj').in('id',ids.slice(i,i+200));
    if(error)throw error;for(const x of data||[])instMap.set(Number(x.id),x);
  }
  const reparos=[];
  for(const r of lista){
    const set=mapa.get(clean(r.numero_processo));if(!set||set.size!==1)continue;
    const iid=[...set][0],inst=instMap.get(iid);if(!inst)continue;
    const eid=Number(inst.escola_id)||null;
    if(Number(r.instituicao_id)!==iid||Number(r.escola_id||0)!==Number(eid||0)||String(r.escola_nome||'')!==String(inst.nome_instituicao||'')){
      reparos.push({id:Number(r.id),iid,eid});
      r.instituicao_id=iid;r.escola_id=eid;
      if(upper(r.status_match)==='AMBIGUO')r.status_match='PENDENTE_CONFERENCIA';
    }
  }
  for(const x of reparos){
    const {error}=await c.from('legalizacao_atos_importacao').update({instituicao_id:x.iid,escola_id:x.eid,status_match:'PENDENTE_CONFERENCIA'}).eq('id',x.id);
    if(error)throw error;
  }
  return lista;
}
async function reconciliarVinculoAtoImportado(r){
  const c=client(),porSei=await resolverInstituicaoDoePorSei(r?.numero_processo);
  if(porSei?.id){
    const escolaLegada=Number(porSei.escola_id)||null;
    const {error}=await c.from('legalizacao_atos_importacao').update({instituicao_id:porSei.id,escola_id:escolaLegada,status_match:'PENDENTE_CONFERENCIA'}).eq('id',r.id);
    if(error)throw error;return porSei;
  }
  const iid=Number(r?.instituicao_id)||null,eid=Number(r?.escola_id)||null,strong=/CNPJ exato|INEP\/MEC exato|COD SEC exato/i.test(String(r?.detalhe||''));
  if(iid&&strong)return oneScoped('legalizacao_instituicoes',iid,{globalDoe:true});
  if(eid&&strong)return habilitarProntuario(eid,{globalDoe:true});
  // Nome, município e NTE não são identidade cadastral. Vínculos antigos baseados apenas
  // nesses dados precisam ser novamente conferidos, pois escolas homônimas são válidas.
  if((iid||eid)&&!strong){r={...r,instituicao_id:null,escola_id:null};}

  const cnpj=digits(r?.cnpj_extraido,14),nome=normalizarChaveDoe(r?.escola_nome),municipio=normalizarChaveDoe(r?.municipio);
  let candidatos=[];
  // Primeiro usa a mesma base consolidada empregada pelo parser do DOE.
  try{
    const base=await listarBaseIdentificacaoDoe();
    if(cnpj.length===14)candidatos=base.filter(x=>{const cs=[digits(x.cnpj,14),...(x.mantenedora_cnpjs||[]).map(v=>digits(v,14))].filter(Boolean);return cs.includes(cnpj);});
  }catch(e){console.warn('[SIGEE DOE] Falha na base consolidada durante reconciliação; usando busca direta.',e);}
  // Registros antigos podem ter sido importados antes de o vínculo interno ser persistido.
  // Nesse cenário, consulta diretamente prontuários, mantenedoras e cadastro mestre.
  if(!candidatos.length&&cnpj.length===14)candidatos=(await buscarCandidatosVinculoDoeDireto({...r,escola_nome:null})).filter(x=>String(x._origem_vinculo||'').includes('cnpj'));
  const unicos=[],chaves=new Set();
  for(const x of candidatos){const pi=Number(x.prontuario_id||x.instituicao_id||x.id)||null,pe=Number(x.escola_id)||null,k=pi?`I:${pi}`:(pe?`E:${pe}`:null);if(k&&!chaves.has(k)){chaves.add(k);unicos.push({...x,prontuario_id:pi,escola_id:pe});}}
  if(!unicos.length)throw new Error('Vincule uma instituição antes de confirmar o ato. O SIGEE não encontrou identificador forte inequívoco (Processo SEI, CNPJ, MEC/INEP ou Código SEC). Selecione manualmente a instituição correta; nome, município e NTE não vinculam automaticamente.');
  if(unicos.length!==1)throw new Error(`A vinculação automática encontrou ${unicos.length} cadastros compatíveis. Selecione a instituição correta antes de confirmar.`);
  const alvo=unicos[0];
  if(Number(alvo.escola_id)){const mestre=await obterEscolaMestre(Number(alvo.escola_id)),nomeDoe=normalizarChaveDoe(r?.escola_nome),nomeMestre=normalizarChaveDoe(mestre?.nome_escola||mestre?.nome),tipoAto=normalizarOfertaAto([r?.tipo_ato,r?.ato,r?.detalhe].filter(Boolean).join(' ')),mudancaDenominacao=tipoAto.includes('MUDANCA')&&tipoAto.includes('DENOMIN');const compativel=!nomeDoe||!nomeMestre||nomeDoe===nomeMestre||nomeDoe.includes(nomeMestre)||nomeMestre.includes(nomeDoe);if(!compativel&&!mudancaDenominacao)throw new Error(`O identificador encontrado aponta para "${mestre?.nome_escola||mestre?.nome}", mas o DOE identifica "${r?.escola_nome||'outra instituição'}". O vínculo automático foi bloqueado para preservar o cadastro mestre. Localize e vincule manualmente a instituição correta.`);}
  let inst=null;
  if(Number(alvo.prontuario_id))inst=await oneScoped('legalizacao_instituicoes',Number(alvo.prontuario_id),{globalDoe:true});
  else if(Number(alvo.escola_id))inst=await habilitarProntuario(Number(alvo.escola_id),{globalDoe:true});
  if(!inst)throw new Error('Não foi possível consolidar o vínculo da instituição identificada.');
  const escolaLegada=Number(inst.escola_id||alvo.escola_id)||null;
  const {error}=await c.from('legalizacao_atos_importacao').update({instituicao_id:inst.id,escola_id:escolaLegada,status_match:upper(r?.status_match)==='AMBIGUO'?'PENDENTE_CONFERENCIA':r?.status_match}).eq('id',r.id);if(error)throw error;
  return inst;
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
  const {data:r,error:er}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).single();if(er)throw er;if(['CONFIRMADO','REJEITADO'].includes(upper(r.status_match)))throw new Error('Este ato já está encerrado e não pode ter o vínculo alterado.');
  let inst=null;const iid=Number(referencia.instituicao_id)||null,eid=Number(referencia.escola_id)||null;
  if(iid)inst=await oneScoped('legalizacao_instituicoes',iid,{globalDoe:true});else if(eid)inst=await habilitarProntuario(eid,{globalDoe:true});else throw new Error('Selecione uma instituição válida.');
  const escolaLegada=Number(inst.escola_id||eid)||null;
  const {error}=await c.from('legalizacao_atos_importacao').update({instituicao_id:inst.id,escola_id:escolaLegada,status_match:upper(r.status_match)==='AMBIGUO'?'PENDENTE_CONFERENCIA':r.status_match}).eq('id',id);if(error)throw error;
  return{instituicao_id:inst.id,prontuario_id:inst.id,escola_id:escolaLegada,nome_instituicao:inst.nome_instituicao||null,municipio:inst.municipio||null,nte_id:inst.nte_id||null,cod_inep:inst.cod_inep||null,cod_sec:inst.cod_sec||null,cnpj:inst.cnpj||null};
}
async function rejeitarAtoImportado(importacaoId,motivo){assertAccess();if(!podeGerirDoe())throw new Error('A rejeição de atos é autorizada apenas para os perfis Master e SEC.');const id=Number(importacaoId),just=clean(motivo);if(!id)throw new Error('Publicação inválida.');if(!just||just.length<5)throw new Error('Informe o motivo da rejeição.');const c=client(),{data:r,error:er}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).single();if(er)throw er;const st=upper(r.status_match);if(st==='CONFIRMADO')throw new Error('Uma publicação já confirmada não pode ser rejeitada.');if(st==='REJEITADO')return r;const now=new Date().toISOString(),uid=currentUserId(),auditoria=`\n\n[REJEIÇÃO DOE] ${now} · usuário ${uid??'não identificado'} · motivo: ${just}`;const {data,error}=await c.from('legalizacao_atos_importacao').update({status_match:'REJEITADO',detalhe:`${r.detalhe||''}${auditoria}`.trim()}).eq('id',id).select('*').single();if(error)throw error;return data;}
function anoIso(v){const m=String(v||'').match(/^(20\d{2})-/);return m?Number(m[1]):null;}
function normalizarOfertaAto(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replaceAll('_',' ');}
function decisaoNegativaAtoImportado(r){
  const t=normalizarOfertaAto([r?.tipo_ato,r?.ato,r?.detalhe].filter(Boolean).join(' '));
  return /\b(INDEFERIMENTO|INDEFERIR|INDEFERIDO|INDEFERIDA|NAO DEFERIR|DESFAVORAVEL)\b/.test(t);
}
function regularizacaoVidaEscolarDoe(r){
  const bruto=String(r?.detalhe||'');
  const t=normalizarOfertaAto(bruto);
  if(!/REGULARIZ(?:A|AR|E)[^\n.]{0,180}VIDA ESCOLAR/.test(t))return null;
  const m=t.match(/(?:PERIODO|PERÍODO)\s+(?:DE\s+)?(20\d{2})\s+(?:A|ATE)\s+(20\d{2})/i)||t.match(/VIDA ESCOLAR[\s\S]{0,500}?(20\d{2})\s+(?:A|ATE)\s+(20\d{2})/i);
  if(!m)return null;
  const inicio=Number(m[1]),fim=Number(m[2]);if(!inicio||!fim||fim<inicio)return null;
  const etapas=[];if(/ENSINO FUNDAMENTAL/.test(t))etapas.push('ENSINO_FUNDAMENTAL');if(/ENSINO MEDIO/.test(t))etapas.push('ENSINO_MEDIO');if(/EDUCACAO INFANTIL/.test(t)&&/REGULARIZ[\s\S]{0,350}EDUCACAO INFANTIL/.test(t))etapas.push('EDUCACAO_INFANTIL');
  const novoProcesso=/NOVO PROCESSO|INSTRUIR NOVO PROCESSO/.test(t),base26=/RESOLUCAO CEE\s*(?:N[ºO°.]*)?\s*0?26\/2016/.test(t);
  return{inicio,fim,etapas,novoProcesso,base26};
}
function limparMetadadosInternosDoe(v){return String(v||'').replace(/\[(?:SANEAMENTO|REJEIÇÃO|REJEICAO|AUDITORIA|DOE)[^\]]*\][^\n]*/gi,' ').replace(/\s+/g,' ').trim();}
function evidenciaRegulatoriaAto(r,legal=null){const partes=[r?.tipo_ato,r?.ato,limparMetadadosInternosDoe(r?.detalhe),legal?.tipo_ato,legal?.ato,limparMetadadosInternosDoe(legal?.detalhe)].filter(Boolean);return normalizarOfertaAto(partes.join('\n'));}
function extrairAlvosOfertaDaEvidencia(r,legal=null){
  const tipo=evidenciaRegulatoriaAto(r,legal),alvos=[];
  const fundamentalCompleto=/ENSINO FUNDAMENTAL[^.\n]{0,120}(?:1(?:º|O)?\s*(?:AO|A)\s*9(?:º|O)?|1\s*AO\s*9)\s*ANO/.test(tipo);
  if(fundamentalCompleto||tipo.includes('FUNDAMENTAL I')||tipo.includes('ANOS INICIAIS')||/1(?:º|O)?\s*(?:AO|A)\s*5(?:º|O)?\s*ANO/.test(tipo))alvos.push('FUNDAMENTAL I','ANOS INICIAIS');
  if(fundamentalCompleto||tipo.includes('FUNDAMENTAL II')||tipo.includes('ANOS FINAIS')||/6(?:º|O)?\s*(?:AO|A)\s*9(?:º|O)?\s*ANO/.test(tipo))alvos.push('FUNDAMENTAL II','ANOS FINAIS');
  if(tipo.includes('ENSINO MEDIO'))alvos.push('ENSINO MEDIO');
  if(tipo.includes('EDUCACAO INFANTIL'))alvos.push('EDUCACAO INFANTIL');
  if(tipo.includes('TECNIC'))alvos.push('TECNIC');
  return [...new Set(alvos)];
}
async function aplicarEfeitoRegulatorioAtoConfirmado(inst,r,escolaLegada,legal=null){
  const c=client(),tipo=evidenciaRegulatoriaAto(r,legal),now=new Date().toISOString();
  if(decisaoNegativaAtoImportado(r)){
    const regVida=regularizacaoVidaEscolarDoe(r);
    if(regVida){
      // Regra SIGEE: quando o próprio ato de indeferimento regulariza expressamente a vida
      // escolar por período determinado, a instituição permanece operacionalmente VIGENTE
      // até o término reconhecido. O indeferimento continua preservado no histórico decisório.
      const {error:ei}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:'CREDENCIADA',dados_importados_status:'CONFIRMADO',atualizado_por_id:currentUserId(),updated_at:now}).eq('id',inst.id);if(ei)throw ei;
      // RC25: regularização da vida escolar é cobertura global da instituição no período
      // reconhecido. Por regra de negócio do SIGEE, TODAS as ofertas já vinculadas à escola
      // recebem a mesma vigência, inclusive modalidades citadas apenas no novo processo.
      // A exigência de novo processo permanece como pendência regulatória e não interrompe
      // a cobertura reconhecida até o término do período.
      let ofertasAtualizadas=0;
      const {data:ofs,error:eo}=await c.from('legalizacao_ofertas').select('id').eq('instituicao_id',inst.id);if(eo)throw eo;
      const ids=(ofs||[]).map(o=>o.id).filter(Boolean);
      if(ids.length){const {error:eof}=await c.from('legalizacao_ofertas').update({situacao:'AUTORIZADA',ano_inicio_vigencia:regVida.inicio,ano_fim_vigencia:regVida.fim,updated_at:now}).in('id',ids);if(eof)throw eof;ofertasAtualizadas=ids.length;}
      return{situacao:'CREDENCIADA',ofertasAtualizadas,decisao:'INDEFERIDO_COM_REGULARIZACAO',regularizacao_vida_escolar:regVida};
    }
    // Indeferimento sem regularização expressa de vida escolar neutraliza um credenciamento
    // que tenha sido materializado indevidamente por uma importação anterior. Preserva-se
    // CREDENCIADA somente quando existir outro ato positivo confirmado e independente.
    const {data:atos,error:ea}=await c.from('legalizacao_atos_legais').select('id,tipo_ato,ato,numero_ato,data_publicacao,detalhe,importacao_id,situacao_registro').eq('instituicao_id',inst.id).eq('situacao_registro','CONFIRMADO').limit(500);
    if(ea)throw ea;
    const numeroAtual=String(r.numero_publicacao||'').replace(/\s+/g,'').toUpperCase(),dataAtual=String(r.data_publicacao||'').slice(0,10);
    const temCredPositivo=(atos||[]).some(a=>{
      if(Number(a.importacao_id)===Number(r.id))return false;
      // Reimportações da mesma Resolução não constituem outro credenciamento positivo.
      const mesmoAto=numeroAtual&&String(a.numero_ato||'').replace(/\s+/g,'').toUpperCase()===numeroAtual&&(!dataAtual||!a.data_publicacao||String(a.data_publicacao).slice(0,10)===dataAtual);
      if(mesmoAto)return false;
      const tx=normalizarOfertaAto([a.tipo_ato,a.ato,a.detalhe].filter(Boolean).join(' '));
      return (tx.includes('CREDENCIAMENTO')||tx.includes('RECREDENCIAMENTO'))&&!/\b(INDEFERIMENTO|INDEFERIR|INDEFERIDO|INDEFERIDA|NAO DEFERIR|DESFAVORAVEL)\b/.test(tx);
    });
    const alvo=temCredPositivo?'CREDENCIADA':'A_CONFERIR';
    const {error:ei}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:alvo,atualizado_por_id:currentUserId(),updated_at:now}).eq('id',inst.id);if(ei)throw ei;
    return{situacao:alvo,ofertasAtualizadas:0,decisao:'INDEFERIDO'};
  }
  if(tipo.includes('DEFERIMENTO PARCIAL')||tipo.includes('PARCIALMENTE DEFER'))return{situacao:null,ofertasAtualizadas:0,decisao:'PARCIALMENTE_DEFERIDO'};
  let situacao=null;if(tipo.includes('DESCREDENCIAMENTO'))situacao='EXTINTA';else if(tipo.includes('CREDENCIAMENTO')||tipo.includes('RECREDENCIAMENTO')||tipo.includes('RENOVACAO CREDENCIAMENTO'))situacao='CREDENCIADA';
  if(situacao){
    const {error}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:situacao,atualizado_por_id:currentUserId(),updated_at:now}).eq('id',inst.id);if(error)throw new Error(`Falha ao atualizar a situação regulatória da instituição: ${error.message||error}`);
    if(situacao==='EXTINTA'&&escolaLegada){const {error:eleg}=await c.from('escolas_sigee').update({situacao_funcional:'Extinta'}).eq('id',escolaLegada);if(eleg)console.warn('[DOE] não foi possível refletir situação funcional no catálogo mestre',eleg);}
  }
  let ini=anoIso(r.vigencia_inicio),fim=anoIso(r.vigencia_fim);
  const anoPublicacao=anoIso(r.data_publicacao)||anoIso(legal?.data_publicacao);
  // RC67: em autorização/renovação com efeito a partir da publicação, a publicação é a origem
  // temporal segura quando o parser legado não gravou vigencia_inicio.
  if(!ini&&anoPublicacao&&/(AUTORIZ|RENOV|FUNCIONAMENTO)/.test(tipo))ini=anoPublicacao;
  // Quando o ato positivo informa duração em anos ("por seis anos, a partir de 2026"),
  // completa a vigência inclusiva sem depender de data final explícita no parser.
  if(ini&&!fim){
    const txDur=normalizarOfertaAto(limparMetadadosInternosDoe(r.detalhe||''));
    const palavras={UM:1,UMA:1,DOIS:2,DUAS:2,TRES:3,QUATRO:4,CINCO:5,SEIS:6,SETE:7,OITO:8,NOVE:9,DEZ:10};
    const mDur=txDur.match(/POR\s+(?:(\d{1,2})|\b(UM|UMA|DOIS|DUAS|TRES|QUATRO|CINCO|SEIS|SETE|OITO|NOVE|DEZ)\b)\s+ANOS?/);
    const dur=mDur?(Number(mDur[1])||palavras[mDur[2]]||0):0;
    if(dur>0&&dur<=20){fim=ini+dur-1;r.vigencia_fim=`${fim}-12-31`;r.vigencia_origem='DURACAO_DO_ATO';const {error:ev}=await c.from('legalizacao_atos_importacao').update({vigencia_fim:r.vigencia_fim,vigencia_origem:r.vigencia_origem}).eq('id',r.id);if(ev)throw ev;}
  }
  // RC58: vigência não identificada não impede o reconhecimento da oferta.
  // A oferta pode ser materializada com vigência em aberto e completada em reimportação futura.
  const alvos=extrairAlvosOfertaDaEvidencia(r,legal);
  if(!alvos.length)return{situacao,ofertasAtualizadas:0,ofertasCriadas:0,diagnostico_oferta:'SEM_ETAPA_NA_EVIDENCIA',evidencia_campos:{importacao_detalhe:!!r?.detalhe,ato_legal_detalhe:!!legal?.detalhe}};
  const {data:ofs,error:eo}=await c.from('legalizacao_ofertas').select('id,etapa_modalidade,curso_tecnico').eq('instituicao_id',inst.id);if(eo)throw new Error(`Falha ao consultar as ofertas da instituição: ${eo.message||eo}`);
  const existentes=ofs||[],ofertaCorresponde=(o,a)=>{const t=normalizarOfertaAto([o.etapa_modalidade,o.curso_tecnico].filter(Boolean).join(' '));if(a==='FUNDAMENTAL I'||a==='ANOS INICIAIS')return t.includes('FUNDAMENTAL I')||t.includes('ANOS INICIAIS');if(a==='FUNDAMENTAL II'||a==='ANOS FINAIS')return t.includes('FUNDAMENTAL II')||t.includes('ANOS FINAIS');if(a==='ENSINO MEDIO')return t.includes('ENSINO MEDIO');if(a==='EDUCACAO INFANTIL')return t.includes('EDUCACAO INFANTIL');if(a==='TECNIC')return false;return t.includes(a);};
  const upd={situacao:'AUTORIZADA',updated_at:now};if(ini)upd.ano_inicio_vigencia=ini;if(fim)upd.ano_fim_vigencia=fim;
  // RC67: atos técnicos são específicos por curso. Nunca propagar a vigência de um curso
  // para todas as ofertas técnicas da instituição.
  if(alvos.includes('TECNIC')){
    const cursos=await identificarCursosTecnicosNaEvidencia(r,legal);
    if(!cursos.length)return{situacao,ofertasAtualizadas:0,ofertasCriadas:0,diagnostico_oferta:'CURSO_TECNICO_NAO_IDENTIFICADO_NO_CATALOGO'};
    let criadasTecnicas=0,atualizadasTecnicas=0;
    for(const ct of cursos){
      const equivalentes=existentes.filter(o=>chaveCanonicaCursoTecnico(o.curso_tecnico)===chaveCanonicaCursoTecnico(ct.curso_tecnico));
      if(equivalentes.length){const idsCurso=equivalentes.map(o=>o.id).filter(Boolean);const dadosCurso={...upd,curso_tecnico:ct.curso_tecnico,eixo_tecnologico:ct.eixo_tecnologico};const {error:eu}=await c.from('legalizacao_ofertas').update(dadosCurso).in('id',idsCurso);if(eu)throw new Error(`Falha ao atualizar a oferta técnica ${ct.curso_tecnico}: ${eu.message||eu}`);atualizadasTecnicas+=idsCurso.length;continue;}
      const dados={instituicao_id:inst.id,etapa_modalidade:'Educação Profissional / Técnica',curso_tecnico:ct.curso_tecnico,eixo_tecnologico:ct.eixo_tecnologico,situacao:'AUTORIZADA',ano_inicio_vigencia:ini||null,ano_fim_vigencia:fim||null,updated_at:now};
      const {error:ec}=await c.from('legalizacao_ofertas').insert(dados);if(ec)throw new Error(`Falha ao criar curso técnico reconhecido no DOE (${ct.curso_tecnico}): ${ec.message||ec}`);criadasTecnicas++;
    }
    return{situacao,ofertasAtualizadas:atualizadasTecnicas+criadasTecnicas,ofertasCriadas:criadasTecnicas,cursosTecnicosIdentificados:cursos};
  }
  const ids=existentes.filter(o=>alvos.some(a=>ofertaCorresponde(o,a))).map(o=>o.id);
  if(ids.length){const {error:eu}=await c.from('legalizacao_ofertas').update(upd).in('id',ids);if(eu)throw new Error(`Falha ao atualizar a vigência das ofertas: ${eu.message||eu}`);}
  // A publicação confirmada também materializa ofertas inexistentes no prontuário.
  // Ensino Fundamental 1º–9º é armazenado nas duas referências já usadas pelo módulo.
  const desejadas=[];
  if(alvos.includes('EDUCACAO INFANTIL'))desejadas.push('Educação Infantil');
  if(alvos.includes('FUNDAMENTAL I')||alvos.includes('ANOS INICIAIS'))desejadas.push('Ensino Fundamental — Anos Iniciais');
  if(alvos.includes('FUNDAMENTAL II')||alvos.includes('ANOS FINAIS'))desejadas.push('Ensino Fundamental — Anos Finais');
  if(alvos.includes('ENSINO MEDIO'))desejadas.push('Ensino Médio');
  let criadas=0;
  for(const etapa of desejadas){
    const chave=normalizarOfertaAto(etapa),jaExiste=existentes.some(o=>normalizarOfertaAto(o.etapa_modalidade)===chave);
    if(jaExiste)continue;
    const dados={instituicao_id:inst.id,etapa_modalidade:etapa,curso_tecnico:null,eixo_tecnologico:null,situacao:'AUTORIZADA',ano_inicio_vigencia:ini||null,ano_fim_vigencia:fim||null,updated_at:now};
    const {error:ec}=await c.from('legalizacao_ofertas').insert(dados);if(ec)throw new Error(`Falha ao criar oferta reconhecida no DOE (${etapa}): ${ec.message||ec}`);criadas++;
  }
  return{situacao,ofertasAtualizadas:ids.length+criadas,ofertasCriadas:criadas};
}
async function aplicarAlteracaoCadastralPublicada(p){
  if(upper(p?.tipo)!=='ALTERACAO_CADASTRAL')return;const c=client(),subt=upper(p.subtipo),d=p.dados_alteracao||{},now=new Date().toISOString();
  if(subt==='DENOMINACAO'){const novo=clean(d.denominacao_nova);if(!novo)throw new Error('O procedimento publicado não possui a nova denominação registrada.');const {data:inst,error:ei}=await c.from('legalizacao_instituicoes').select('id,escola_id,nome_instituicao').eq('id',p.instituicao_id).single();if(ei)throw ei;const anterior=clean(inst.nome_instituicao);const {error:eu}=await c.from('legalizacao_instituicoes').update({nome_instituicao:novo,atualizado_por_id:currentUserId(),updated_at:now}).eq('id',p.instituicao_id);if(eu)throw eu;if(inst.escola_id){const {error:em}=await c.from('escolas_sigee').update({nome_escola:novo,nome:novo}).eq('id',inst.escola_id);if(em)console.warn('[ALTERAÇÃO CADASTRAL] cadastro mestre não sincronizado',em);}await historicoProcesso(p.id,'DENOMINACAO_CONSOLIDADA','Mudança de denominação consolidada após publicação no Diário Oficial.',{denominacao_anterior:anterior,denominacao_nova:novo});}
  if(subt==='MANTENEDORA'){const razao=clean(d.mantenedora_razao_social_nova),cnpj=digits(d.mantenedora_cnpj_novo,14);if(!razao||!cnpj)throw new Error('O procedimento publicado não possui razão social/CNPJ da nova mantenedora.');const {data:atuais,error:ea}=await c.from('legalizacao_mantenedoras').select('*').eq('instituicao_id',p.instituicao_id).order('created_at',{ascending:false}).limit(10);if(ea)throw ea;for(const m of atuais||[]){if(m.ativa!==false){const {error:eoff}=await c.from('legalizacao_mantenedoras').update({ativa:false}).eq('id',m.id);if(eoff)throw eoff;}}const {error:en}=await c.from('legalizacao_mantenedoras').insert({instituicao_id:p.instituicao_id,razao_social:razao,cnpj,ativa:true});if(en)throw en;await historicoProcesso(p.id,'MANTENEDORA_CONSOLIDADA','Mudança de mantenedor consolidada após publicação no Diário Oficial.',{razao_social_anterior:d.mantenedora_razao_social_anterior||null,cnpj_anterior:d.mantenedora_cnpj_anterior||null,razao_social_nova:razao,cnpj_novo:cnpj});}
  if(subt==='ENDERECO'){const upd={cep:clean(d.cep_novo),logradouro:clean(d.logradouro_novo),numero:clean(d.numero_novo),complemento:clean(d.complemento_novo),bairro:clean(d.bairro_novo),municipio:clean(d.municipio_novo),atualizado_por_id:currentUserId(),updated_at:now};const {error}=await c.from('legalizacao_instituicoes').update(upd).eq('id',p.instituicao_id);if(error)throw error;await historicoProcesso(p.id,'ENDERECO_CONSOLIDADO','Mudança de endereço consolidada após publicação no Diário Oficial.',{novo_endereco:d});}
}
function numeroParecerReferenciadoDoe(v){
  const t=normalizarOfertaAto(v);const m=t.match(/PARECER(?:\s+CONCLUSIVO)?\s+CEE\s*(?:N\s*)?[ºO°.]?\s*(\d{1,4}\/20\d{2})/);return m?m[1]:null;
}
function numeroResolucaoPrincipalDoe(v){
  const t=normalizarOfertaAto(v);const ms=[...t.matchAll(/RESOLUCAO\s+CEE\s*(?:N\s*)?[ºO°.]?\s*(\d{1,4}\/20\d{2})/g)].map(m=>m[1]);
  // Em uma ocorrência de Resolução, o cabeçalho/ato corrente aparece antes das referências
  // normativas internas. A 289/2022 não pode substituir 311/2026, 312/2026 etc.
  return ms.length?ms[0]:null;
}
function naturezaTecnicaDaEvidenciaDoe(r,legal=null){
  const t=evidenciaRegulatoriaAto(r,legal);if(!t.includes('TECNIC'))return null;
  if(/RENOVACAO\s+(?:DA\s+)?AUTORIZACAO|RENOVE[^.\n]{0,120}AUTORIZACAO|RENOVE[^.\n]{0,120}FUNCIONAMENTO/.test(t))return 'RENOVACAO_AUTORIZACAO_TECNICO';
  if(/AUTORIZACAO|AUTORIZE|AUTORIZAR/.test(t))return 'AUTORIZACAO_TECNICO';return null;
}
function vigenciaTecnicaDaEvidenciaDoe(r,legal=null){
  const bruto=[r?.detalhe,legal?.detalhe].filter(Boolean).join('\n'),t=normalizarOfertaAto(bruto),pub=clean(r?.data_publicacao||legal?.data_publicacao).slice(0,10);if(!pub)return{};
  const meses={JANEIRO:'01',FEVEREIRO:'02',MARCO:'03',ABRIL:'04',MAIO:'05',JUNHO:'06',JULHO:'07',AGOSTO:'08',SETEMBRO:'09',OUTUBRO:'10',NOVEMBRO:'11',DEZEMBRO:'12'};
  let m=t.match(/ATE\s+(\d{1,2})\s+DE\s+(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(20\d{2})/);
  if(m)return{vigencia_inicio:pub,vigencia_fim:`${m[3]}-${meses[m[2]]}-${String(m[1]).padStart(2,'0')}`,vigencia_origem:'PRAZO_EXPRESSO_DO_ATO'};
  m=t.match(/POR\s+(\d{1,2})\s*\([^)]*\)\s+ANOS?|POR\s+(\d{1,2})\s+ANOS?/);const anos=m?Number(m[1]||m[2]):0;
  if(anos>0&&anos<=20){const [y,mo,d]=pub.split('-').map(Number);return{vigencia_inicio:pub,vigencia_fim:`${y+anos}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`,vigencia_origem:'DURACAO_DO_ATO'};}
  return{};
}
// RC78: saneamentos históricos são migrações auditadas, nunca ações da reconciliação regular.
async function reconciliarEfeitosAtosConfirmados(instituicaoId){
  assertAccess();if(!podeGerirDoe())throw new Error('A reconciliação de atos confirmados é autorizada apenas para os perfis Master e SEC.');
  const c=client(),inst=await oneScoped('legalizacao_instituicoes',Number(instituicaoId),{globalDoe:true});if(!inst?.id)throw new Error('Instituição não localizada.');
  // RC60: a fonte do vínculo institucional é legalizacao_atos_legais. Registros DOE legados
  // podem não possuir instituicao_id, embora já estejam corretamente vinculados pelo ato legal.
  const legais=await buscarTodasPaginasDoe(()=>c.from('legalizacao_atos_legais').select('*').eq('instituicao_id',inst.id).order('data_publicacao',{ascending:true}).order('id',{ascending:true}));
  const importacaoIds=[...new Set((legais||[]).map(a=>Number(a.importacao_id)||0).filter(Boolean))];
  let importacoes=[];
  if(importacaoIds.length){
    for(let i=0;i<importacaoIds.length;i+=100){const ids=importacaoIds.slice(i,i+100);importacoes.push(...await buscarTodasPaginasDoe(()=>c.from('legalizacao_atos_importacao').select('*').in('id',ids).order('id',{ascending:true})));}
  }
  // RC74: somente diagnóstico. Não excluir registros sem confirmação dos IDs e origem documental.
  const nomesInstitucionais=['nome_instituicao','nome_fantasia','nome','razao_social','nome_escola'].map(campo=>({campo,valor:clean(inst?.[campo]||'')}));
  const candidatos289=(legais||[]).filter(a=>clean(a.numero_ato)==='289/2022').map(a=>({id:a.id,importacao_id:a.importacao_id,especie:clean(a.tipo_documento||a.especie_documental||a.ato),numero:clean(a.numero_ato),instituicao_id:a.instituicao_id}));
  const principais=(legais||[]).filter(a=>['311/2026','312/2026','313/2026'].includes(clean(a.numero_ato))).map(a=>({id:a.id,numero:clean(a.numero_ato),instituicao_id:a.instituicao_id}));
  const diagnostico289={modo:'SOMENTE_LEITURA',instituicao_id:inst.id,escola_id:inst.escola_id||null,nomes:nomesInstitucionais,candidatos:candidatos289,atos_principais:principais};
  // RC78: diagnóstico legado somente leitura; sem exclusão por IDs fixos.
  const saneamentoExplicito={removidos:0,motivo:candidatos289.length?'RESIDUOS_REQUEREM_MIGRACAO_AUDITADA':'JA_SANEADO_SEM_RESIDUOS'};
  const falhasPreSaneamento=null;
  const legaisAtivos=legais||[];
  const porId=new Map(importacoes.map(a=>[Number(a.id),a]));
  let processados=0,ignoradosParecer=0,ofertasAtualizadas=0,ofertasCriadas=0,semImportacao=0,semEtapaNaEvidencia=0,cursoTecnicoNaoIdentificado=0,cursosTecnicosIdentificados=0;const cursosIdentificadosNomes=new Set(),falhas=[];if(falhasPreSaneamento)falhas.push(falhasPreSaneamento);
  for(const legal of legaisAtivos){
    const imp=porId.get(Number(legal.importacao_id)||0);
    if(!imp){semImportacao++;continue;}
    // O ato legal é a âncora do vínculo; a ocorrência DOE só fornece o conteúdo extraído.
    // Se a ocorrência possuir vínculo explícito divergente, não reaplicar automaticamente.
    if(imp.instituicao_id&&Number(imp.instituicao_id)!==Number(inst.id)){falhas.push({ato_legal_id:legal.id,importacao_id:imp.id,numero_publicacao:imp.numero_publicacao||legal.numero_ato||null,mensagem:'Importação possui vínculo institucional divergente do ato legal.'});continue;}
    if(upper(imp.ato||legal.tipo_documento)==='PARECER'){
      try{const updParecer={},nat=naturezaTecnicaDaEvidenciaDoe(imp,legal),vig=vigenciaTecnicaDaEvidenciaDoe(imp,legal);if(nat&&clean(legal.tipo_ato)!==nat)updParecer.tipo_ato=nat;Object.assign(updParecer,vig);if(Object.keys(updParecer).length){const {error:eP}=await c.from('legalizacao_atos_legais').update(updParecer).eq('id',legal.id);if(eP)throw eP;}ignoradosParecer++;}catch(e){falhas.push({ato_legal_id:legal.id,importacao_id:imp.id,numero_publicacao:imp.numero_publicacao||legal.numero_ato||null,mensagem:e?.message||String(e)});}continue;
    }
    try{
      const ato={...imp,instituicao_id:inst.id,...vigenciaTecnicaDaEvidenciaDoe(imp,legal)};
      const refParecer=numeroParecerReferenciadoDoe([legal.detalhe,imp.detalhe].filter(Boolean).join('\n'));
      const processoAtual=clean(legal.numero_processo||imp.numero_processo);
      const pareceresSuporte=legaisAtivos.filter(x=>{
        if(upper(x.tipo_documento||x.ato)!=='PARECER')return false;
        const px=porId.get(Number(x.importacao_id)||0),num=clean(x.numero_ato||px?.numero_publicacao);
        if(refParecer)return num.replace(/[^0-9/]/g,'')===refParecer.replace(/[^0-9/]/g,'');
        const procX=clean(x.numero_processo||px?.numero_processo);return !!(processoAtual&&procX&&processoAtual===procX);
      }).map(x=>porId.get(Number(x.importacao_id)||0)).filter(Boolean);
      const legalComSuporte={...legal,detalhe:[legal.detalhe,...pareceresSuporte.map(x=>x.detalhe)].filter(Boolean).join('\n')};
      // RC67: saneia o passivo já confirmado sem apagar histórico. Corrige somente metadados
      // derivados da própria ocorrência: número principal da Resolução, natureza e vigência.
      const especie=upper(legal.tipo_documento||imp.ato),updLegal={};
      if(especie==='RESOLUCAO'){
        const nr=numeroResolucaoPrincipalDoe([imp.detalhe,legal.detalhe].filter(Boolean).join('\n'));if(nr&&nr!==clean(legal.numero_ato))updLegal.numero_ato=nr;
      }
      const natureza=naturezaTecnicaDaEvidenciaDoe(ato,legalComSuporte);if(natureza&&clean(legal.tipo_ato)!==natureza)updLegal.tipo_ato=natureza;
      Object.assign(updLegal,vigenciaTecnicaDaEvidenciaDoe(ato,legalComSuporte));
      if(Object.keys(updLegal).length){const {error:eSan}=await c.from('legalizacao_atos_legais').update(updLegal).eq('id',legal.id);if(eSan)throw eSan;Object.assign(legalComSuporte,updLegal);}
      const efeito=await aplicarEfeitoRegulatorioAtoConfirmado(inst,ato,Number(imp.escola_id)||Number(inst.escola_id)||null,legalComSuporte);
      processados++;ofertasAtualizadas+=Number(efeito?.ofertasAtualizadas||0);ofertasCriadas+=Number(efeito?.ofertasCriadas||0);if(efeito?.diagnostico_oferta==='SEM_ETAPA_NA_EVIDENCIA')semEtapaNaEvidencia++;if(efeito?.diagnostico_oferta==='CURSO_TECNICO_NAO_IDENTIFICADO_NO_CATALOGO')cursoTecnicoNaoIdentificado++;cursosTecnicosIdentificados+=Number(efeito?.cursosTecnicosIdentificados?.length||0);for(const ct of efeito?.cursosTecnicosIdentificados||[])if(ct?.curso_tecnico)cursosIdentificadosNomes.add(ct.curso_tecnico);
    }catch(e){falhas.push({ato_legal_id:legal.id,importacao_id:imp.id,numero_publicacao:imp.numero_publicacao||legal.numero_ato||null,mensagem:e?.message||String(e)});}
  }
  let referenciasNormativasRemovidas=0,ofertasContaminadasLimpas=0;
  try{
    const canonicos=new Set((legais||[]).map(a=>clean(a.numero_ato))),idsReferencia=[];
    const principaisConfirmados=[...canonicos].filter(n=>/^31[1-3]\/2026$/.test(n));
    for(const legal of legais||[]){
      if(clean(legal.numero_ato)!=='289/2022')continue;
      const imp=porId.get(Number(legal.importacao_id)||0);
      const brutoOrigem=[imp?.detalhe,imp?.texto_original,imp?.trecho_original,imp?.observacao].filter(Boolean).join('\n');
      const brutoLegal=[legal.detalhe,legal.observacao].filter(Boolean).join('\n');
      const bruto=[brutoOrigem,brutoLegal].filter(Boolean).join('\n'),principal=numeroResolucaoPrincipalDoe(bruto),norm=normalizarOfertaAto(bruto);
      const normativa=/RESOLUCAO\s+CEE.{0,40}289\/2022/.test(norm)&&(/NOS\s+TERMOS|FUNDAMENT|REGULAMENT|CONFORME|OBSERV/.test(norm)||principal&&principal!=='289/2022');
      const atoPrincipal=principal&&principal!=='289/2022'&&canonicos.has(principal);
      const origemLegada=!!imp&&normativa&&principaisConfirmados.length>0&&(/(PARECER|RESOLUCAO).{0,80}(398|399|400|311|312|313)\/2026/.test(norm)||/CENTRO\s+DE\s+ENSINO\s+GRAU.{0,80}CAJAZEIRAS/.test(norm));
      if(atoPrincipal||origemLegada)idsReferencia.push(legal.id);
    }
    const idsReferenciaUnicos=[...new Set(idsReferencia)];
    if(idsReferenciaUnicos.length){const {error:eRef}=await c.from('legalizacao_atos_legais').delete().in('id',idsReferenciaUnicos);if(eRef)throw eRef;referenciasNormativasRemovidas=idsReferenciaUnicos.length;}
    const houveMarcadorSaneamento=(importacoes||[]).some(x=>/\[SANEAMENTO\s+DOE/i.test(String(x.detalhe||'')));
    if(houveMarcadorSaneamento){
      const evidenciaConfirmada=(legais||[]).filter(a=>!idsReferenciaUnicos.includes(a.id)).map(a=>{const imp=porId.get(Number(a.importacao_id)||0);return limparMetadadosInternosDoe([imp?.detalhe,a?.detalhe].filter(Boolean).join('\n'));}).join('\n');
      const saneamentoExplicito=/Curso\s+(?:de\s+Educa(?:ç|c)[aã]o\s+Profissional\s+T[eé]cnica\s+de\s+N[ií]vel\s+M[eé]dio|T[eé]cnico(?:\s+de\s+N[ií]vel\s+M[eé]dio)?)\s+em\s+Saneamento\b/i.test(evidenciaConfirmada);
      if(!saneamentoExplicito){
        const {data:ofsSan,error:eQs}=await c.from('legalizacao_ofertas').select('id,curso_tecnico,ano_inicio_vigencia,ano_fim_vigencia').eq('instituicao_id',inst.id).limit(1000);if(eQs)throw eQs;
        const idsSan=(ofsSan||[]).filter(o=>chaveCanonicaCursoTecnico(o.curso_tecnico)==='SANEAMENTO'&&(o.ano_inicio_vigencia||o.ano_fim_vigencia)).map(o=>o.id);
        if(idsSan.length){const {error:eSan}=await c.from('legalizacao_ofertas').update({ano_inicio_vigencia:null,ano_fim_vigencia:null,updated_at:new Date().toISOString()}).in('id',idsSan);if(eSan)throw eSan;ofertasContaminadasLimpas=idsSan.length;}
      }
    }
  }catch(e){falhas.push({etapa:'SANEAMENTO_PASSIVO_RC69',codigo:e?.code||null,mensagem:e?.message||String(e)});}
  try{await c.from('logs_sigee').insert({usuario_id:currentUserId(),acao:'RECONCILIACAO_ATOS_CONFIRMADOS',modulo:'LEGALIZACAO',detalhes:`Instituição ${inst.id}: ${processados} ato(s) legal(is) reaplicado(s), ${ofertasCriadas} oferta(s) criada(s), ${ofertasAtualizadas} oferta(s) reconhecida(s)/atualizada(s), ${referenciasNormativasRemovidas+saneamentoExplicito.removidos} referência(s) normativa(s) residual(is) removida(s), ${ofertasContaminadasLimpas} vigência(s) contaminada(s) limpa(s), ${falhas.length} falha(s).`});}catch(_){}
  atosControleCache=null;resumoCache=null;return{instituicao_id:inst.id,atos_legais:(legais||[]).length-referenciasNormativasRemovidas-saneamentoExplicito.removidos,importacoes_localizadas:importacoes.length,processados,ignorados_parecer:ignoradosParecer,sem_importacao:semImportacao,sem_etapa_na_evidencia:semEtapaNaEvidencia,curso_tecnico_nao_identificado:cursoTecnicoNaoIdentificado,cursos_tecnicos_identificados:cursosTecnicosIdentificados,cursos_tecnicos_nomes:[...cursosIdentificadosNomes],ofertas_atualizadas:ofertasAtualizadas,ofertas_criadas:ofertasCriadas,referencias_normativas_removidas:referenciasNormativasRemovidas+saneamentoExplicito.removidos,saneamento_explicito_289_removidos:saneamentoExplicito.removidos,saneamento_explicito_289_motivo:saneamentoExplicito.motivo||null,diagnostico_289:diagnostico289,ofertas_contaminadas_limpas:ofertasContaminadasLimpas,falhas};
}
async function salvarOfertaInstituicao(instituicaoId,payload={}){
  assertAccess();if(!podeGerirDoe())throw new Error('O gerenciamento manual de ofertas é autorizado apenas para os perfis Master e SEC.');
  const c=client(),inst=await oneScoped('legalizacao_instituicoes',Number(instituicaoId),{globalDoe:true});
  const etapa=clean(payload.etapa_modalidade);let curso=clean(payload.curso_tecnico),eixo=clean(payload.eixo_tecnologico);const situacao=upper(payload.situacao||'AUTORIZADA'),tecnica=/TECNIC|PROFISSIONAL/.test(normalizarOfertaAto(etapa));
  if(tecnica){if(!curso)throw new Error('Selecione o curso técnico.');const catalogo=await listarCatalogoCursosTecnicos(),sel=catalogo.find(x=>chaveCanonicaCursoTecnico(x.curso_tecnico)===chaveCanonicaCursoTecnico(curso));if(!sel)throw new Error('Selecione um curso técnico disponível no catálogo do SIGEE.');curso=sel.curso_tecnico;eixo=sel.eixo_tecnologico;}
  else{curso='';eixo='';}
  if(!etapa&&!curso)throw new Error('Informe a etapa/modalidade ou o curso da oferta.');
  let ini=Number(payload.ano_inicio_vigencia)||null,fim=Number(payload.ano_fim_vigencia)||null;if(ini&&fim&&fim<ini)throw new Error('O término da vigência não pode ser anterior ao início.');
  // Se a instituição possui regularização global vigente, uma oferta cadastrada depois
  // também herda automaticamente o mesmo período quando o usuário não informa vigência.
  if(!ini&&!fim){const {data:reg,error:er}=await c.from('legalizacao_atos_legais').select('vigencia_inicio,vigencia_fim').eq('instituicao_id',inst.id).eq('situacao_registro','CONFIRMADO').eq('vigencia_origem','REGULARIZACAO_VIDA_ESCOLAR').order('vigencia_fim',{ascending:false}).limit(1).maybeSingle();if(er)throw er;if(reg){ini=anoIso(reg.vigencia_inicio);fim=anoIso(reg.vigencia_fim);}}
  const dados={instituicao_id:inst.id,etapa_modalidade:etapa||null,curso_tecnico:curso||null,eixo_tecnologico:eixo||null,situacao,ano_inicio_vigencia:ini,ano_fim_vigencia:fim,updated_at:new Date().toISOString()};
  const id=Number(payload.id)||null;let r;if(id)r=await c.from('legalizacao_ofertas').update(dados).eq('id',id).eq('instituicao_id',inst.id).select('*').single();else r=await c.from('legalizacao_ofertas').insert(dados).select('*').single();if(r.error)throw r.error;return r.data;
}

async function confirmarAtoImportado(importacaoId,escolaId=null,ajustes={}){
  assertAccess();if(!podeGerirDoe())throw new Error('A confirmação de atos é autorizada apenas para os perfis Master e SEC.');
  const c=client(),id=Number(importacaoId);if(!id)throw new Error('Publicação inválida.');
  const {data:r0,error:er}=await c.from('legalizacao_atos_importacao').select('*').eq('id',id).single();if(er)throw er;
  const estado=upper(r0.status_match);if(estado==='REJEITADO')throw new Error('Esta publicação foi rejeitada e não pode ser confirmada sem nova análise.');
  const correcoes=limparAjustesAtoImportado(ajustes),r={...r0,...correcoes};if(ehReferenciaNormativaImportada(r))throw new Error('Esta ocorrência é uma referência normativa/fundamentação citada no ato principal e não deve ser confirmada como ato regulatório da instituição.');const iid=Number(r.instituicao_id)||null,eid=Number(escolaId||r.escola_id)||null;let inst=null;
  if(iid){inst=await oneScoped('legalizacao_instituicoes',iid,{globalDoe:true});}else if(eid){inst=await habilitarProntuario(eid,{globalDoe:true});}else{inst=await reconciliarVinculoAtoImportado(r);}
  if(!inst?.id)throw new Error('Vincule uma instituição antes de confirmar o ato.');
  const escolaLegada=Number(inst.escola_id||eid)||null,now=new Date().toISOString(),avisos=[];
  const regVida=regularizacaoVidaEscolarDoe(r),decisaoNegativa=decisaoNegativaAtoImportado(r);
  if(regVida&&decisaoNegativa){r.vigencia_inicio=`${regVida.inicio}-01-01`;r.vigencia_fim=`${regVida.fim}-12-31`;r.vigencia_origem='REGULARIZACAO_VIDA_ESCOLAR';}
  else if(regVida&&!decisaoNegativa&&upper(r.vigencia_origem)==='REGULARIZACAO_VIDA_ESCOLAR'){r.vigencia_inicio=null;r.vigencia_fim=null;r.vigencia_origem='NAO_IDENTIFICADA';}
  if(Object.keys(correcoes).length){const {error:ec}=await c.from('legalizacao_atos_importacao').update(correcoes).eq('id',r.id);if(ec)throw ec;}
  if(regVida&&decisaoNegativa){const {error:erv}=await c.from('legalizacao_atos_importacao').update({vigencia_inicio:r.vigencia_inicio,vigencia_fim:r.vigencia_fim,vigencia_origem:r.vigencia_origem}).eq('id',r.id);if(erv)throw erv;avisos.push(`Vida escolar regularizada de ${regVida.inicio} a ${regVida.fim}; instituição considerada vigente até ${regVida.fim} pela regra operacional do SIGEE.`);}
  const registro={instituicao_id:inst.id,escola_id:escolaLegada,importacao_id:r.id,ato:r.ato,tipo_ato:r.tipo_ato,numero_ato:r.numero_publicacao,data_publicacao:r.data_publicacao,numero_processo:r.numero_processo,vigencia_inicio:r.vigencia_inicio,vigencia_fim:r.vigencia_fim,vigencia_origem:r.vigencia_origem,detalhe:r.detalhe,fonte:`IMPORTACAO:${r.arquivo_origem}`,situacao_registro:'CONFIRMADO',criado_por_id:currentUserId()};
  const {data,error}=await c.from('legalizacao_atos_legais').upsert(registro,{onConflict:'importacao_id'}).select('*').single();if(error)throw error;
  // Reconciliação canônica do ato: uma reimportação/reclassificação da mesma publicação
  // não pode criar dois atos legais para a mesma instituição. A chave funcional é
  // instituição + espécie + número + data de publicação; a ocorrência recém-confirmada
  // prevalece porque contém a classificação revisada pelo conferente.
  const numeroCanon=String(r.numero_publicacao||'').trim();
  if(numeroCanon){
    let qDup=c.from('legalizacao_atos_legais').select('id,importacao_id,tipo_ato,ato,numero_ato,data_publicacao').eq('instituicao_id',inst.id).eq('numero_ato',numeroCanon).neq('id',data.id);
    if(r.data_publicacao)qDup=qDup.eq('data_publicacao',r.data_publicacao);
    const {data:duplicados,error:eDup}=await qDup.limit(100);if(eDup)throw eDup;
    const idsDuplicados=(duplicados||[]).filter(a=>{
      const especieAtual=upper(r.ato||'RESOLUCAO'),especieAntiga=upper(a.ato||'');
      return !especieAntiga||!especieAtual||especieAntiga===especieAtual;
    }).map(a=>a.id).filter(Boolean);
    if(idsDuplicados.length){
      const {error:eDel}=await c.from('legalizacao_atos_legais').delete().in('id',idsDuplicados);if(eDel)throw new Error(`Falha ao reconciliar versões anteriores do mesmo ato: ${eDel.message||eDel}`);
      avisos.push(`${idsDuplicados.length} registro(s) anterior(es) da mesma publicação foram substituídos pela classificação confirmada.`);
    }
  }
  // Parecer integra a cadeia documental e pode carregar a decisão de mérito para a
  // Resolução vinculada, mas não produz sozinho credenciamento/autorização no cadastro.
  // O efeito constitutivo é aplicado pelo ato normativo final (Resolução/Portaria).
  if(upper(r.ato)!=='PARECER')await aplicarEfeitoRegulatorioAtoConfirmado(inst,r,escolaLegada);
  else avisos.push('Parecer registrado como fundamento da cadeia decisória, sem produzir efeito autorizativo autônomo.');
  if(r.endereco_extraido&&!inst.endereco_importado){const {error:ee}=await c.from('legalizacao_instituicoes').update({endereco_importado:r.endereco_extraido,endereco_importado_fonte:r.arquivo_origem,dados_importados_status:'A_CONFERIR',updated_at:now}).eq('id',inst.id);if(ee)avisos.push('O endereço importado não pôde ser atualizado.');}
  // Encontro DOE x procedimento: prioriza SEI; sem SEI exato, procura a fila Aguardando Publicação da mesma instituição e cruza a natureza do ato.
  try{
    let qp=c.from('legalizacao_processos').select('id,tipo,subtipo,status,etapa_atual,numero_sei,instituicao_id,dados_alteracao').eq('instituicao_id',inst.id).not('status','in','(CONCLUIDO,CANCELADO)').order('created_at',{ascending:false}).limit(30);const {data:procs,error:ep}=await qp;if(ep)throw ep;let candidatos=procs||[];const seiDoe=clean(r.numero_processo);if(seiDoe){const exatos=candidatos.filter(x=>clean(x.numero_sei)===seiDoe);if(exatos.length)candidatos=exatos;else candidatos=candidatos.filter(x=>upper(x.etapa_atual)==='AGUARDANDO_PUBLICACAO');}else candidatos=candidatos.filter(x=>upper(x.etapa_atual)==='AGUARDANDO_PUBLICACAO');
    const atoTxt=normalizarOfertaAto([r.tipo_ato,r.ato,r.detalhe].filter(Boolean).join(' '));const decisaoNegativa=decisaoNegativaAtoImportado(r)||atoTxt.includes('DEFERIMENTO PARCIAL')||atoTxt.includes('PARCIALMENTE DEFER');const comp=x=>{const t=upper(x.tipo),st=upper(x.subtipo);if(atoTxt.includes('DESCREDENCI'))return t==='DESCREDENCIAMENTO';if(atoTxt.includes('MUDANCA')&&atoTxt.includes('ENDERE'))return t==='ALTERACAO_CADASTRAL'&&st==='ENDERECO';if(atoTxt.includes('MUDANCA')&&atoTxt.includes('DENOMIN'))return t==='ALTERACAO_CADASTRAL'&&st==='DENOMINACAO';if(atoTxt.includes('MUDANCA')&&(atoTxt.includes('MANTENEDOR')||atoTxt.includes('MANTENCA')))return t==='ALTERACAO_CADASTRAL'&&st==='MANTENEDORA';if(atoTxt.includes('RECREDENCI'))return t==='CREDENCIAMENTO'&&st==='RECREDENCIAMENTO';if(atoTxt.includes('CREDENCI'))return t==='CREDENCIAMENTO';if(atoTxt.includes('RENOVACAO'))return t==='RENOVACAO'||st.includes('RENOVACAO');if(atoTxt.includes('AUTORIZACAO')||atoTxt.includes('RECONHECIMENTO'))return ['AUTORIZACAO','RENOVACAO'].includes(t);return false;};const compativeis=candidatos.filter(comp);if(compativeis.length===1)candidatos=compativeis;else if(compativeis.length>1)candidatos=compativeis;
    if(candidatos.length===1&&!decisaoNegativa){const p0=candidatos[0];if(upper(p0.tipo)==='ALTERACAO_CADASTRAL')await aplicarAlteracaoCadastralPublicada(p0);const upd={tipo_ato:clean(r.tipo_ato)||clean(r.ato)||p0.subtipo||p0.tipo,numero_ato:clean(r.numero_publicacao),data_publicacao:clean(r.data_publicacao),referencia_doe:`Importação DOE: ${clean(r.arquivo_origem)}`,vigencia_inicio:clean(r.vigencia_inicio),vigencia_fim:clean(r.vigencia_fim),publicado_em:now,publicado_por_id:currentUserId(),status:'CONCLUIDO',etapa_atual:'ATO_PUBLICADO',atualizado_por_id:currentUserId(),updated_at:now};if(upper(p0.tipo)==='CREDENCIAMENTO'){upd.etapa_atual='CREDENCIAMENTO_CONCLUIDO';upd.credenciamento_concluido_em=now;upd.credenciamento_concluido_por_id=currentUserId();}const {error:eup}=await c.from('legalizacao_processos').update(upd).eq('id',p0.id);if(eup)throw eup;await historicoProcesso(p0.id,'PUBLICACAO_DOE_IMPORTADA','Publicação do Diário Oficial importada, conferida e vinculada ao procedimento aguardando publicação.',{numero_ato:r.numero_publicacao,data_publicacao:r.data_publicacao,importacao_id:r.id,criterio:seiDoe?'INSTITUICAO_SEI_TIPO':'INSTITUICAO_TIPO_AGUARDANDO_PUBLICACAO'});}else if(candidatos.length===1&&decisaoNegativa){
      const p0=candidatos[0],negativaTotal=decisaoNegativaAtoImportado(r);
      if(negativaTotal){
        const updNeg={tipo_ato:clean(r.tipo_ato)||clean(r.ato)||p0.subtipo||p0.tipo,numero_ato:clean(r.numero_publicacao),data_publicacao:clean(r.data_publicacao),referencia_doe:`Importação DOE: ${clean(r.arquivo_origem)}`,publicado_em:now,publicado_por_id:currentUserId(),status:'CONCLUIDO',etapa_atual:'INDEFERIDO',decisao_final:'INDEFERIDO',atualizado_por_id:currentUserId(),updated_at:now};
        const {error:eneg}=await c.from('legalizacao_processos').update(updNeg).eq('id',p0.id);if(eneg)throw eneg;
        await historicoProcesso(p0.id,'PUBLICACAO_DOE_INDEFERIMENTO','Publicação do Diário Oficial confirmou o indeferimento do pleito. Nenhum efeito favorável de credenciamento/autorização foi aplicado.',{numero_ato:r.numero_publicacao,data_publicacao:r.data_publicacao,importacao_id:r.id});
        if(upper(p0.tipo)==='CREDENCIAMENTO'){
          const {data:outros}=await c.from('legalizacao_atos_legais').select('id,tipo_ato,numero_ato,data_publicacao,detalhe,importacao_id').eq('instituicao_id',inst.id).eq('situacao_registro','CONFIRMADO').neq('importacao_id',r.id).limit(300);
          const numeroAtual=String(r.numero_publicacao||'').replace(/\s+/g,'').toUpperCase(),dataAtual=String(r.data_publicacao||'').slice(0,10);
          const temCredenciamentoPositivo=(outros||[]).some(a=>{const mesmoAto=numeroAtual&&String(a.numero_ato||'').replace(/\s+/g,'').toUpperCase()===numeroAtual&&(!dataAtual||!a.data_publicacao||String(a.data_publicacao).slice(0,10)===dataAtual);if(mesmoAto)return false;const tx=normalizarOfertaAto([a.tipo_ato,a.detalhe].filter(Boolean).join(' '));return (tx.includes('CREDENCIAMENTO')||tx.includes('RECREDENCIAMENTO'))&&!/\b(INDEFERIMENTO|INDEFERIR|INDEFERIDO|INDEFERIDA|DESFAVORAVEL)\b/.test(tx);});
          const regVidaProc=regularizacaoVidaEscolarDoe(r);
          if(!temCredenciamentoPositivo&&!regVidaProc){const {error:einst}=await c.from('legalizacao_instituicoes').update({situacao_regulatoria:'A_CONFERIR',atualizado_por_id:currentUserId(),updated_at:now}).eq('id',inst.id);if(einst)throw einst;}
        }
        const regVidaProc=regularizacaoVidaEscolarDoe(r);
        if(regVidaProc)avisos.push(`O DOE registra indeferimento do pleito, mas regulariza expressamente a vida escolar de ${regVidaProc.inicio} a ${regVidaProc.fim}. Pela regra operacional do SIGEE, a instituição permanece VIGENTE até ${regVidaProc.fim} e o novo processo regulatório continua necessário.`);
        else avisos.push('O DOE registra indeferimento. O procedimento foi encerrado como INDEFERIDO e nenhum credenciamento ou autorização foi concedido.');
      }else avisos.push('A publicação registra deferimento parcial. O ato foi preservado para conferência e nenhum efeito favorável integral foi aplicado automaticamente.');
    }else if(candidatos.length>1){avisos.push('Há mais de um procedimento compatível aguardando publicação; o DOE foi confirmado, mas o procedimento não foi encerrado automaticamente.');}
  }catch(e){console.warn('[DOE] confirmação concluída, mas o encontro auxiliar com procedimento falhou',e);avisos.push('O encontro auxiliar com a fila Aguardando Publicação não foi concluído.');}
  // A autenticação do SIGEE é própria (usuarios_sigee), portanto a confirmação do DOE não deve
  // depender de uma policy RLS que tente inferir o perfil via auth.uid(). A RPC SECURITY DEFINER
  // valida novamente o usuário em usuarios_sigee e somente aceita MASTER/SEC antes de consolidar.
  const uid=currentUserId();if(uid==null)throw new Error('Usuário da sessão não identificado para consolidar a conferência do DOE.');
  const {data:rpcData,error:eu}=await c.rpc('sigee_doe_confirmar_ocorrencia',{p_importacao_id:r.id,p_instituicao_id:inst.id,p_escola_id:escolaLegada,p_usuario_id:String(uid)});if(eu){const msg=String(eu?.message||eu||'');if(msg.toLowerCase().includes('could not find the function')||msg.toLowerCase().includes('function public.sigee_doe_confirmar_ocorrencia'))throw new Error('A função de confirmação segura do DOE ainda não foi instalada no Supabase. Execute o SQL 20260914_doe_confirmacao_master_sec.sql e tente novamente.');throw eu;}
  const importacaoConfirmada=Array.isArray(rpcData)?rpcData[0]:rpcData;if(!importacaoConfirmada||upper(importacaoConfirmada.status_match)!=='CONFIRMADO')throw new Error('O banco não consolidou o status CONFIRMADO da ocorrência do DOE. A operação segura foi interrompida.');
  atosControleCache=null;resumoCache=null;return{ato:data,importacao:importacaoConfirmada,instituicao_id:inst.id,escola_id:escolaLegada,avisos};
}
async function integrarAtosIdentificados(importacaoIds=[]){
  assertAccess();if(!podeGerirDoe())throw new Error('A integração automática de atos é autorizada apenas para os perfis Master e SEC.');
  const c=client();let registros=[];
  if(Array.isArray(importacaoIds)&&importacaoIds.length){
    const ids=[...new Set(importacaoIds.map(Number).filter(Boolean))];if(!ids.length)return{integrados:0,falhas:0,erros:[]};
    const {data,error}=await c.from('legalizacao_atos_importacao').select('id,status_match,escola_id,instituicao_id').in('id',ids);if(error)throw error;registros=(data||[]).filter(x=>upper(x.status_match)==='IDENTIFICADO'&&(Number(x.escola_id)||Number(x.instituicao_id)));
  }else{
    const {data,error}=await c.from('legalizacao_atos_importacao').select('id,status_match,escola_id,instituicao_id').eq('status_match','IDENTIFICADO').order('id',{ascending:true}).limit(1000);if(error)throw error;registros=data||[];
  }
  let cursor=0,integrados=0;const erros=[];const worker=async()=>{while(cursor<registros.length){const r=registros[cursor++];try{await confirmarAtoImportado(r.id,r.escola_id||null);integrados++;}catch(e){erros.push({id:r.id,mensagem:e?.message||String(e)});}}};
  await Promise.all(Array.from({length:Math.min(8,registros.length)},worker));
  return{integrados,falhas:erros.length,erros};
}
async function listarAtosInstituicao(instituicaoId){assertAccess();const inst=await oneScoped('legalizacao_instituicoes',instituicaoId),c=client();const {data,error}=await c.from('legalizacao_atos_legais').select('id,ato,tipo_ato,numero_ato,data_publicacao,numero_processo,vigencia_inicio,vigencia_fim,vigencia_origem,detalhe,fonte,situacao_registro,created_at').eq('instituicao_id',inst.id).order('data_publicacao',{ascending:false}).limit(300);if(error)throw error;return data||[];}
window.SIGEE_LEGALIZACAO_SERVICE=Object.freeze({listarInstituicoes,consultarInstituicoes,diagnosticarIdentidadeInstituicao,buscarInstituicoesAlteracao,contarInstituicoes,resumo,listarBasePendenciasRegulatorias,listarNtes,listarInspecoesGerais,listarInspecoesRegulatorias,listarAcompanhamentosIrregularidade,obterAcompanhamentoIrregularidade,listarProcedimentosRegularizacaoIrregularidade,sugerirProcedimentosRegularizacaoIrregularidade,criarProcedimentoRegularizacaoIrregularidade,podeConcluirRegularizacaoIrregularidade,garantirChecklistIrregularidade,atualizarChecklistIrregularidade,registrarSeiRegularizacaoIrregularidade,iniciarAcompanhamentoIrregularidade,registrarAcaoIrregularidade,registrarRegularizacaoIrregularidade,listarEnquadramentos,iniciarEnquadramento,listarHistoricoRegulatorio,listarProcessosRegulatorios,cancelarCredenciamento,listarAlteracoesCadastrais,obterDadosAtuaisAlteracao,iniciarAlteracaoCadastral,registrarProcessoSeiAlteracao,listarDescredenciamentosRegulatorios,listarOfertasAtivasDescredenciamento,garantirChecklistDescredenciamento,encaminharDescredenciamentoParaExtintas,listarOfertasRegulatorias,listarProcessosOfertaRegulatorios,listarCatalogoOfertas,listarCatalogoCursosTecnicos,salvarOfertaInstituicao,reconciliarEfeitosAtosConfirmados,iniciarProcedimentoOferta,adicionarOfertasCredenciamento,atualizarRequisitoOferta,listarCarimbosRegulatorios,listarAtosHistoricosControle,buscarUnidadesEnsinoPublicas,criarInstituicao,atualizarInstituicao,excluirInstituicao,confirmarCadastroMigrado,habilitarProntuario,obterProntuario,obterProntuarioPorEscola,iniciarCredenciamento,atualizarPrazoDocumental,iniciarDescredenciamento,registrarProcessoSeiCredenciamento,registrarProcessoSeiOferta,atualizarChecklist,emitirDiligencia,retomarAnalise,prepararInspecao,agendarInspecao,reagendarInspecao,corrigirDataInspecaoRealizada,excluirInspecao,atualizarItemInspecao,registrarRealizacaoInspecao,concluirInspecao,concluirAnaliseFinal,registrarPublicacao,concluirCredenciamento,listarProcedimentosAguardandoPublicacao,listarBaseIdentificacaoDoe,importarAtosLote,listarAtosImportados,obterAtoImportado,resumoImportacaoAtos,consolidarPassivoHistoricoDoe,localizarInstituicoesParaVinculoAto,vincularAtoImportado,rejeitarAtoImportado,confirmarAtoImportado,integrarAtosIdentificados,listarAtosInstituicao,ehMaster:master,nteId});
})(window);

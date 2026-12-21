/* SIGEE RC75.1 — extração modular, contrato interno. */
(function(window){'use strict';
window.SIGEE_DOE_IMPORTACAO_FACTORY=function({dataDoeDoArquivo,esc,podeGerirDoe,semAcento,upper}){
function dataIsoBr(v){const m=String(v||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null;}
function somarAnosMenosUmDia(iso,anos){if(!iso||!anos)return null;const d=new Date(`${iso}T00:00:00Z`);d.setUTCFullYear(d.getUTCFullYear()+anos);d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
function vigenciaDoDetalhe(detalhe,inicio,fim){if(fim)return{inicio,fim,origem:'PLANILHA'};const t=String(detalhe||'');let m=t.match(/(?:anos?|per[ií]odo)\s+de\s+(\d{4})\s+a\s+(\d{4})/i);if(m)return{inicio:inicio||`${m[1]}-01-01`,fim:`${m[2]}-12-31`,origem:'INFERIDA_DETALHE'};m=t.match(/(?:at[eé]|final(?:\s+do\s+ano\s+letivo\s+de)?)\D{0,18}(19\d{2}|20\d{2})/i);if(m)return{inicio,fim:`${m[1]}-12-31`,origem:'INFERIDA_DETALHE'};const palavras={um:1,uma:1,dois:2,duas:2,tres:3,três:3,quatro:4,cinco:5,seis:6};m=t.match(/(?:por|per[ií]odo\s+de)\s+(\d{1,2}|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis)\s*\(?\s*anos?/i);if(m&&inicio){const n=Number(m[1])||palavras[upper(m[1]).toLowerCase()]||null;if(n)return{inicio,fim:somarAnosMenosUmDia(inicio,n),origem:'INFERIDA_DETALHE'};}return{inicio,fim:null,origem:'NAO_IDENTIFICADA'};}
function nomeEscolaCabecalho(v){let s=String(v||'').replace(/^\s*-\s*/,'').trim();const p=s.search(/\s+-\s+(?=(?:Ensino|Educa[cç][aã]o|Curso|Modalidade|EJA|Regular|T[eé]cnico))/i);if(p>=0)s=s.slice(0,p);return s.replace(/(?:\s+-\s*)+$/,'').trim();}
function extrairAtosHtml(texto,arquivo){const doc=new DOMParser().parseFromString(texto,'text/html'),rows=[...doc.querySelectorAll('tr')];let contexto=null,ultimo=null,linha=0;const atos=[];for(const tr of rows){const c=[...tr.querySelectorAll(':scope > td')],vals=c.map(x=>x.textContent.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim());if(c.length===2){const n=vals[0].match(/NTE\s*-?\s*(\d{1,2})\s*-\s*(.+)/i);if(n&&vals[1]){contexto={nte_numero:Number(n[1]),municipio:n[2].trim(),escola_nome:nomeEscolaCabecalho(vals[1])};continue;}}if(c.length===9&&upper(vals[0])!=='ATO'&&contexto?.escola_nome){linha++;ultimo={lote_id:'',arquivo_origem:arquivo,linha_origem:linha,...contexto,ato:vals[0]||null,tipo_ato:vals[1]||null,numero_publicacao:vals[2]||null,data_publicacao:dataIsoBr(vals[3]),numero_processo:vals[4]&&vals[4]!=='-/'?vals[4]:null,vigencia_inicio:dataIsoBr(vals[5]),vigencia_fim:dataIsoBr(vals[6]),vigencia_origem:vals[6]?'PLANILHA':'NAO_IDENTIFICADA',situacao_funcional:vals[7]||null,dependencia_adm:vals[8]||null,detalhe:null,endereco_extraido:null,cnpj_extraido:null};atos.push(ultimo);continue;}if(ultimo&&vals.length===1&&/^Detalhe\s*:/i.test(vals[0])){const d=vals[0].replace(/^Detalhe\s*:\s*/i,'').trim(),v=vigenciaDoDetalhe(d,ultimo.vigencia_inicio,ultimo.vigencia_fim),end=d.match(/localizad[ao]\s+(?:na|no)\s+(.+?),\s*no munic[ií]pio/i),cnpj=d.match(/CNPJ\s*(?:n[º°o]\.?\s*)?[:\s]*([\d.\/\-]{14,18})/i);ultimo.detalhe=d||null;ultimo.vigencia_inicio=v.inicio;ultimo.vigencia_fim=v.fim;ultimo.vigencia_origem=v.origem;ultimo.endereco_extraido=end?.[1]?.trim()||null;ultimo.cnpj_extraido=cnpj?.[1]?.trim()||null;}}
  return atos;
}
function normalizarBuscaDoe(v){return semAcento(v).replace(/[^A-Z0-9]/g,'');}
function normalizarTextoDoe(v){return semAcento(v).replace(/\s+/g,' ').trim();}
function somenteDigitosDoe(v){return String(v||'').replace(/\D/g,'');}
const MESES_DOE={JANEIRO:'01',FEVEREIRO:'02',MARCO:'03',ABRIL:'04',MAIO:'05',JUNHO:'06',JULHO:'07',AGOSTO:'08',SETEMBRO:'09',OUTUBRO:'10',NOVEMBRO:'11',DEZEMBRO:'12'};
function dataIsoDoe(v){const t=String(v||'');let m=t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2}|19\d{2})\b/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;m=t.match(/\b(20\d{2}|19\d{2})-(\d{2})-(\d{2})\b/);if(m)return `${m[1]}-${m[2]}-${m[3]}`;const n=normalizarTextoDoe(t),p=n.match(/\b(\d{1,2})\s+DE\s+(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(20\d{2}|19\d{2})\b/);return p?`${p[3]}-${MESES_DOE[p[2]]}-${String(p[1]).padStart(2,'0')}`:null;}
function primeiraDataIsoNoTexto(v){return dataIsoDoe(v);}
function adicionarAnosIso(dataIso,anos){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(dataIso||''))||!Number.isFinite(Number(anos)))return null;const [y,m,d]=dataIso.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d));dt.setUTCFullYear(dt.getUTCFullYear()+Number(anos));return dt.toISOString().slice(0,10);}
function extrairNumeroDocumentoDoe(texto,especie){const n=normalizarTextoDoe(texto),rx=new RegExp(`${especie}\\s*(?:CEE\\s*[/.-]?\\s*BA\\s*)?(?:N(?:O|º|°)?\\.?\\s*)?([0-9]{1,5}(?:[/.-][0-9]{2,4})?)`,'i'),m=n.match(rx);return m?.[1]||null;}
function extrairDocumentosDoe(texto){const n=normalizarTextoDoe(texto),res=extrairNumeroDocumentoDoe(texto,'RESOLUCAO'),par=extrairNumeroDocumentoDoe(texto,'PARECER'),port=extrairNumeroDocumentoDoe(texto,'PORTARIA');let especie='ATO LEGAL',numero=null;if(res){especie='RESOLUCAO';numero=res;}else if(port){especie='PORTARIA';numero=port;}else if(par){especie='PARECER';numero=par;}else{const m=n.match(/\b(DECRETO|ATO)\s*(?:N(?:O)?\.?\s*)?([0-9]{1,6}(?:[/.-][0-9]{2,4})?)/);if(m){especie=m[1];numero=m[2];}}return{especie,numero,resolucao:res,parecer:par,portaria:port};}
function tipoRegulatorioDoe(texto){const n=normalizarTextoDoe(texto),ren=/\b(RENOVA|RENOVACAO|PRORROGA|PRORROGACAO)\b/.test(n),aut=/\bAUTORIZ/.test(n);if(/\bDECLAR(?:E|A|AR)\s+EXTINT[AO]\s+(?:O|A)\s+(?:COLEGIO|ESCOLA|INSTITUICAO|CENTRO|ESTABELECIMENTO)\b/.test(n))return'EXTINCAO';if(/DESCREDENCI/.test(n))return /COMPULSOR|CASSACAO|DE OFICIO/.test(n)?'DESCREDENCIAMENTO_COMPULSORIO':'DESCREDENCIAMENTO_VOLUNTARIO';if(/RECREDENCI|RENOVACAO\s+(?:DO\s+)?CREDENCI/.test(n))return'RENOVACAO_CREDENCIAMENTO';if(/\bCREDENCI/.test(n))return'CREDENCIAMENTO';if(/MATRIZ\s+CURRICULAR/.test(n))return'APROVACAO_MATRIZ_CURRICULAR';if(/CURSO\s+(?:DE\s+ESPECIALIZACAO\s+)?TECNIC|TECNICO\s+EM|ESPECIALIZACAO\s+TECNICA|EDUCACAO\s+PROFISSIONAL/.test(n))return ren?'RENOVACAO_AUTORIZACAO_TECNICO':'AUTORIZACAO_TECNICO';if(/ENSINO\s+MEDIO/.test(n))return ren?'RENOVACAO_AUTORIZACAO_ENSINO_MEDIO':'AUTORIZACAO_ENSINO_MEDIO';if(/ENSINO\s+FUNDAMENTAL[\s\S]{0,90}(ANOS\s+FINAIS|FUNDAMENTAL\s+II|6[ºO]\s*(?:AO|A)\s*9[ºO])/.test(n)||/(ANOS\s+FINAIS|FUNDAMENTAL\s+II)[\s\S]{0,90}ENSINO\s+FUNDAMENTAL/.test(n))return ren?'RENOVACAO_AUTORIZACAO_FUNDAMENTAL_II':'AUTORIZACAO_FUNDAMENTAL_II';if(/ENSINO\s+FUNDAMENTAL[\s\S]{0,90}(ANOS\s+INICIAIS|FUNDAMENTAL\s+I|1[ºO]\s*(?:AO|A)\s*5[ºO])/.test(n)||/(ANOS\s+INICIAIS|FUNDAMENTAL\s+I)[\s\S]{0,90}ENSINO\s+FUNDAMENTAL/.test(n))return ren?'RENOVACAO_AUTORIZACAO_FUNDAMENTAL_I':'AUTORIZACAO_FUNDAMENTAL_I';if(/EDUCACAO\s+INFANTIL/.test(n))return ren?'RENOVACAO_AUTORIZACAO_EDUCACAO_INFANTIL':'AUTORIZACAO_EDUCACAO_INFANTIL';if(/AUTORIZACAO\s+(?:DE\s+)?FUNCIONAMENTO|AUTORIZA[^.]{0,80}FUNCIONAMENTO/.test(n))return ren?'RENOVACAO_AUTORIZACAO_FUNCIONAMENTO':'AUTORIZACAO_FUNCIONAMENTO';if(ren&&aut)return'RENOVACAO_AUTORIZACAO';if(aut)return'AUTORIZACAO';if(/RECONHECIMENTO/.test(n))return'RECONHECIMENTO';if(/MUDANCA|ALTERACAO/.test(n)&&/DENOMINACAO|NOME/.test(n))return'MUDANCA_DENOMINACAO';if(/MUDANCA|ALTERACAO/.test(n)&&/SEDE|ENDERECO/.test(n))return'MUDANCA_SEDE';if(/MUDANCA|ALTERACAO|TRANSFERENCIA/.test(n)&&/MANTENEDORA|MANTENCA/.test(n))return'MUDANCA_MANTENEDORA';return'ATO_REGULATORIO';}
function decisaoRegulatoriaDoe(texto){
  const n=normalizarTextoDoe(texto);
  if(/\b(INDEFERIR|INDEFERIDO|INDEFERIMENTO|NAO\s+DEFERIR|DESFAVORAVEL)\b/.test(n))return'INDEFERIDO';
  if(/\b(PARCIALMENTE\s+DEFERIR|DEFERIR\s+PARCIALMENTE|DEFERIMENTO\s+PARCIAL|PARCIALMENTE\s+FAVORAVEL)\b/.test(n))return'PARCIALMENTE_DEFERIDO';
  if(/\b(DEFERIR|DEFERIDO|DEFERIMENTO|FAVORAVEL)\b/.test(n))return'DEFERIDO';
  return'DECISAO_NAO_IDENTIFICADA';
}
function atoNormativoGeralDoe(texto){
  const n=normalizarTextoDoe(texto);
  const normativo=/\b(FIXA|ESTABELECE|DISPOE\s+SOBRE|DEFINE|REGULAMENTA|NORMATIZA|APROVA)\b[\s\S]{0,180}\b(NORMAS?|DIRETRIZES?|CRITERIOS?|PROCEDIMENTOS?|PROCESSOS?)\b/.test(n)
    ||/\bNORMAS?\s+PARA\s+(?:O\s+)?FUNCIONAMENTO\s+DAS?\s+INSTITUICOES?\s+DE\s+ENSINO\b/.test(n)
    ||/\bRESOLUCAO\s+ANEXA\s+A\s+ESTE\s+PARECER[\s\S]{0,220}\bNORMATIZA\b/.test(n);
  if(!normativo)return false;
  // Um ato individual pode citar uma norma geral. Só bloqueamos quando o próprio bloco
  // tem redação normativa e não contém comando decisório concreto dirigido a uma unidade.
  const decisaoConcreta=/\bART\.?\s*1[ºO]?\b[\s\S]{0,260}\b(DEFERIR|INDEFERIR|CREDENCIAR|RECREDENCIAR|AUTORIZAR|RENOVAR|DESCREDENCIAR|ALTERAR)\b/.test(n);
  return !decisaoConcreta;
}
function referenciaHistoricaNaoRegulatoriaDoe(texto,bloco={},dataDocumento=null){
  const n=normalizarTextoDoe(texto),especie=upper(bloco?.especie||'');
  // Relações de concluintes e republicações informativas apenas citam o ato que autorizou
  // a escola no passado. A citação não pode produzir novo efeito regulatório na data do DOE.
  const relacaoConcluintes=/\b(TORNA\s+PUBLIC[AO]\s+A\s+RELACAO|RELACAO\s+(?:DOS|DE)\s+ALUN|ALUNOS?\s+CONCLUINTES?|CONCLUINTES?)\b/.test(n);
  const referenciaPublicacao=/\b(PUBLICAD[AO]\s+NO\s+DIARIO\s+OFICIAL|PUBLICAD[AO]\s+EM|CONFORME|COM\s+BASE\s+N[AO]|NOS\s+TERMOS\s+D[AO])\b/.test(n);
  const comandoAtual=/\b(RESOLVE|DEFERIR|INDEFERIR|CREDENCIAR|RECREDENCIAR|AUTORIZAR|RENOVAR|DESCREDENCIAR|ALTERAR|APROVAR)\b[\s\S]{0,260}\b(ESCOLA|COLEGIO|INSTITUICAO|CENTRO|EDUCANDARIO|ENSINO|CURSO|OFERTA|FUNCIONAMENTO)\b/.test(n);
  if(relacaoConcluintes&&referenciaPublicacao&&!comandoAtual)return true;
  // Proteção adicional: Resolução/Parecer de ano anterior ao DOE, citada em texto
  // informativo, não é tratada como publicação regulatória nova sem comando decisório.
  const num=String(bloco?.numero||''),anoAto=(num.match(/(?:\/|\.|-)(20\d{2})\b/)||[])[1],anoDoe=(String(dataDocumento||'').match(/^(20\d{2})/)||[])[1];
  if(['RESOLUCAO','PARECER'].includes(especie)&&anoAto&&anoDoe&&Number(anoAto)<Number(anoDoe)&&referenciaPublicacao&&!comandoAtual)return true;
  return false;
}
function rotuloObjetoDecisaoDoe(tipos,decisao){
  const objeto=(tipos||[]).map(t=>String(t||'').replaceAll('_',' ')).join(' + ');
  if(decisao==='INDEFERIDO')return objeto?`INDEFERIMENTO — ${objeto}`:'INDEFERIMENTO';
  if(decisao==='PARCIALMENTE_DEFERIDO')return objeto?`DEFERIMENTO PARCIAL — ${objeto}`:'DEFERIMENTO PARCIAL';
  return objeto;
}
function tiposRegulatoriosDoe(texto){const n=normalizarTextoDoe(texto),ren=/\b(RENOVA|RENOVACAO|PRORROGA|PRORROGACAO)\b/.test(n),out=[];const add=x=>{if(x&&!out.includes(x))out.push(x);};if(/\bDECLAR(?:E|A|AR)\s+EXTINT[AO]\s+(?:O|A)\s+(?:COLEGIO|ESCOLA|INSTITUICAO|CENTRO|ESTABELECIMENTO)\b/.test(n)){add('EXTINCAO');return out;}if(/DESCREDENCI/.test(n)){add(/COMPULSOR|CASSACAO|DE OFICIO/.test(n)?'DESCREDENCIAMENTO_COMPULSORIO':'DESCREDENCIAMENTO_VOLUNTARIO');return out;}if(/RECREDENCI|RENOVACAO\s+(?:DO\s+)?CREDENCI/.test(n))add('RENOVACAO_CREDENCIAMENTO');else if(/\bCREDENCI/.test(n))add('CREDENCIAMENTO');if(/MATRIZ\s+CURRICULAR/.test(n))add('APROVACAO_MATRIZ_CURRICULAR');if(/AUTORIZACAO\s+(?:DE\s+)?FUNCIONAMENTO|AUTORIZA[^.]{0,100}FUNCIONAMENTO/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_FUNCIONAMENTO':'AUTORIZACAO_FUNCIONAMENTO');if(/ENSINO\s+FUNDAMENTAL[\s\S]{0,130}(ANOS\s+INICIAIS|FUNDAMENTAL\s+I|1[ºO]\s*(?:AO|A)\s*5[ºO])/.test(n)||/(ANOS\s+INICIAIS|FUNDAMENTAL\s+I)[\s\S]{0,130}ENSINO\s+FUNDAMENTAL/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_FUNDAMENTAL_I':'AUTORIZACAO_FUNDAMENTAL_I');if(/ENSINO\s+FUNDAMENTAL[\s\S]{0,130}(ANOS\s+FINAIS|FUNDAMENTAL\s+II|6[ºO]\s*(?:AO|A)\s*9[ºO])/.test(n)||/(ANOS\s+FINAIS|FUNDAMENTAL\s+II)[\s\S]{0,130}ENSINO\s+FUNDAMENTAL/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_FUNDAMENTAL_II':'AUTORIZACAO_FUNDAMENTAL_II');if(/ENSINO\s+MEDIO/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_ENSINO_MEDIO':'AUTORIZACAO_ENSINO_MEDIO');if(/CURSO\s+(?:DE\s+ESPECIALIZACAO\s+)?TECNIC|TECNICO\s+EM|ESPECIALIZACAO\s+TECNICA|EDUCACAO\s+PROFISSIONAL/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_TECNICO':'AUTORIZACAO_TECNICO');if(/EDUCACAO\s+INFANTIL/.test(n))add(ren?'RENOVACAO_AUTORIZACAO_EDUCACAO_INFANTIL':'AUTORIZACAO_EDUCACAO_INFANTIL');if(/RECONHECIMENTO/.test(n)&&!out.some(x=>x.includes('TECNICO')))add('RECONHECIMENTO');if(/MUDANCA|ALTERACAO/.test(n)&&/DENOMINACAO|NOME/.test(n))add('MUDANCA_DENOMINACAO');if(/MUDANCA|ALTERACAO/.test(n)&&/SEDE|ENDERECO/.test(n))add('MUDANCA_SEDE');if(/MUDANCA|ALTERACAO|TRANSFERENCIA/.test(n)&&/MANTENEDORA|MANTENCA/.test(n))add('MUDANCA_MANTENEDORA');if(/\b(NOMEIA|NOMEACAO|DESIGNA|DESIGNACAO)\b/.test(n)&&/\b(DIRETOR(?:A)?|VICE[- ]?DIRETOR(?:A)?|SECRETARI[OA](?:\s+ESCOLAR)?)\b/.test(n))add('NOMEACAO_GESTAO_ESCOLAR');if(/\b(EXONERA|EXONERACAO|DISPENSA|DISPENSAR)\b/.test(n)&&/\b(DIRETOR(?:A)?|VICE[- ]?DIRETOR(?:A)?|SECRETARI[OA](?:\s+ESCOLAR)?)\b/.test(n))add('EXONERACAO_GESTAO_ESCOLAR');if(!out.length)add(tipoRegulatorioDoe(texto));return out;}
function ruidoNaoRegulatorioEscolarDoe(texto){const n=normalizarTextoDoe(texto);return /LICITACAO|PREGAO|DISPENSA\s+DE\s+LICITACAO|INEXIGIBILIDADE|ADJUDICACAO|HOMOLOGACAO|CONTRATO|CONTRATACAO|COMISSAO\s+DE\s+CONTRATACAO|RESULTADO\s+DE\s+HABILITACAO\s+DE\s+CREDENCIAMENTO|DETRAN(?:\/BA)?|CONTRAN|TERMO\s+ADITIVO|TERMO\s+DE\s+ADESAO|EDITAL\s+DE\s+CREDENCIAMENTO|AVISO\s+DE\s+(?:MANIFESTACAO\s+DE\s+)?CREDENCIAMENTO|EMPRESA(?:S)?\s+CREDENCIAD|PRESTACAO\s+DE\s+SERVICOS|FORNECIMENTO|AQUISICAO|PAGAMENTO|LOCACAO|COOPERACAO\s+TECNICA|AVALIACAO\s+EXTERNA\s+DE\s+DESEMPENHO|LICENCA[- ]PREMIO|LICENCA\s+PARA\s+TRATAMENTO|READAPTAR|SERVIDOR(?:ES)?|MATRICULA\s+NOME\s+CARGO|REDA|CONCLUINTE(?:S)?|RELACAO\s+(?:DOS|DE)\s+ALUN|TORNA\s+PUBLIC[AO]\s+A\s+RELACAO|UNIVERSIDADE|UNEB|UESC|UFRB|UFBA|LICENCIATURA|BACHARELADO|MAGISTERIO\s+SUPERIOR|ENSINO\s+SUPERIOR|DEPARTAMENTO\s+DE\s+EDUCACAO,?\s+CAMPUS|INEMA|RECURSOS\s+HIDRICOS|MEIO\s+AMBIENTE|OUTORGA|CAPTACAO\s+SUBTERRANEA|DESAPROPRIACAO|UTILIDADE\s+PUBLICA|SISTEMA\s+DE\s+ABASTECIMENTO\s+DE\s+AGUA/.test(n);}
function contextoRegulatorioDoe(texto){const n=normalizarTextoDoe(texto);const atoExplicito=/\bDECLAR(?:E|A|AR)\s+EXTINT[AO]\s+(?:O|A)\s+(?:COLEGIO|ESCOLA|INSTITUICAO|CENTRO|ESTABELECIMENTO)\b/.test(n)||/DESCREDENCI|RECREDENCI|(?:^|\W)CREDENCI(?:A|AR|AMENTO)|RENOVA[\s\S]{0,220}(AUTORIZ|CREDENCI|FUNCIONAMENTO|OFERTA|ENSINO|CURSO)|AUTORIZA[\s\S]{0,220}(FUNCIONAMENTO|OFERTA|ENSINO|EDUCACAO|CURSO)|RECONHECIMENTO[\s\S]{0,180}(CURSO|ENSINO|OFERTA)|MATRIZ\s+CURRICULAR|MUDANCA[\s\S]{0,100}(SEDE|DENOMINACAO|MANTENEDORA)|ALTERACAO[\s\S]{0,100}(SEDE|DENOMINACAO|MANTENEDORA)|(?:NOMEIA|NOMEACAO|DESIGNA|DESIGNACAO|EXONERA|EXONERACAO|DISPENSA|DISPENSAR)[\s\S]{0,180}(DIRETOR(?:A)?|VICE[- ]?DIRETOR(?:A)?|SECRETARI[OA](?:\s+ESCOLAR)?)/.test(n);if(!atoExplicito)return false;const superior=/UNIVERSIDADE|UNEB|UESC|UFRB|UFBA|LICENCIATURA|BACHARELADO|MAGISTERIO\s+SUPERIOR|ENSINO\s+SUPERIOR|CAMPUS\s+[IVX0-9]+/.test(n);if(superior)return false;const ruido=ruidoNaoRegulatorioEscolarDoe(n);const unidade=/\b(ESCOLA|COLEGIO|CENTRO\s+(?:DE\s+)?EDUCACAO|CENTRO\s+EDUCACIONAL|INSTITUTO\s+(?:DE\s+)?EDUCACAO|INSTITUTO\s+EDUCACIONAL|EDUCANDARIO|UNIDADE\s+ESCOLAR|ESTABELECIMENTO\s+DE\s+ENSINO|INSTITUICAO\s+(?:PRIVADA\s+)?DE\s+ENSINO)\b/.test(n);const etapa=/EDUCACAO\s+INFANTIL|CRECHE|PRE[- ]?ESCOLA|ENSINO\s+FUNDAMENTAL|ANOS\s+INICIAIS|ANOS\s+FINAIS|ENSINO\s+MEDIO|EDUCACAO\s+PROFISSIONAL|CURSO\s+TECNIC|EJA/.test(n);const orgao=/SECRETARIA\s+DA\s+EDUCACAO|SECRETARIA\s+DE\s+EDUCACAO|CONSELHO\s+ESTADUAL\s+DE\s+EDUCACAO|NUCLEO\s+TERRITORIAL\s+DE\s+EDUCACAO|\bNTE\s*-?\s*\d{1,2}\b|\bCEE(?:\/BA)?\b/.test(n);const atoCeeDelimitado=/\b(?:RESOLUCAO|PARECER)\s+CEE(?:\/BA)?\s*(?:N(?:O|RO|º|°)?\.?\s*)?\d{1,6}(?:\s*\/\s*20\d{2})?\b/.test(n);const portariaNte=/\bPORTARIA\s+(?:N(?:O|RO|º|°)?\.?\s*)?\d{1,6}(?:\s*\/\s*20\d{2})?[\s\S]{0,120}\bNTE\s*-?\s*\d{1,2}\b/.test(n);if(ruido&&!atoCeeDelimitado&&!portariaNte)return false;/* Resoluções/Pareceres do CEE podem ter o cabeçalho do órgão fora do bloco individual e nomes fantasia sem as palavras Escola/Colégio/Centro. O ato delimitado + ação regulatória explícita é suficiente para chegar à conferência. */if(atoCeeDelimitado)return true;return (unidade||etapa)&&(orgao||portariaNte);}
function extrairVigenciaDoe(texto,dataPublicacao){const raw=String(texto||''),n=normalizarTextoDoe(raw);if(/\bDECLAR(?:E|A|AR)\s+EXTINT[AO]\s+(?:O|A)\s+(?:COLEGIO|ESCOLA|INSTITUICAO|CENTRO|ESTABELECIMENTO)\b/.test(n))return{inicio:null,fim:null,origem:'NAO_IDENTIFICADA'};let inicio=null,fim=null,origem='NAO_IDENTIFICADA';let m=raw.match(/vig[eê]ncia[^.]{0,100}?(\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d{2})\s*(?:a|at[eé])\s*(\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d{2})/i);if(m){inicio=dataIsoDoe(m[1]);fim=dataIsoDoe(m[2]);origem='EXPLICITA_NO_ATO';return{inicio,fim,origem};}m=n.match(/(?:VIGENCIA|VALIDADE)[\s\S]{0,80}?ATE\s+((?:\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d{2})|(?:\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+(?:19|20)\d{2}))/);if(m){fim=dataIsoDoe(m[1]);origem='FIM_EXPLICITO_NO_ATO';}m=n.match(/A\s+PARTIR\s+DE\s+((?:\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d{2})|(?:\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+(?:19|20)\d{2}))/);if(m)inicio=dataIsoDoe(m[1]);const anoLetivo=n.match(/A\s+PARTIR\s+DO\s+ANO\s+LETIVO\s+DE\s+((?:19|20)\d{2})/);const anoInicio=n.match(/A\s+PARTIR\s+(?:DO\s+ANO\s+DE\s+|DE\s+)?((?:19|20)\d{2})/);const prazo=n.match(/(?:PELO\s+PRAZO|POR\s+UM\s+PERIODO|PELO\s+PERIODO|VALIDADE|VIGENCIA)[\s\S]{0,50}?DE\s+(?:(\d{1,2})(?:\s*\([^)]{1,20}\))?|(UM|UMA|DOIS|DUAS|TRES|QUATRO|CINCO|SEIS|SETE|OITO|NOVE|DEZ))\s+ANOS?/)||n.match(/\bPOR\s+(?:(\d{1,2})(?:\s*\([^)]{1,20}\))?|(UM|UMA|DOIS|DUAS|TRES|QUATRO|CINCO|SEIS|SETE|OITO|NOVE|DEZ))\s+ANOS?\b/);const prazoAnos=prazo?(Number(prazo[1])||({UM:1,UMA:1,DOIS:2,DUAS:2,TRES:3,QUATRO:4,CINCO:5,SEIS:6,SETE:7,OITO:8,NOVE:9,DEZ:10}[prazo[2]]||0)):0;if(anoLetivo){inicio=`${anoLetivo[1]}-01-01`;if(prazoAnos)fim=`${Number(anoLetivo[1])+prazoAnos-1}-12-31`;origem=prazoAnos?'ANO_LETIVO_DO_ATO':'ANO_LETIVO_SEM_PRAZO';return{inicio,fim,origem};}if(anoInicio){inicio=`${anoInicio[1]}-01-01`;if(prazoAnos)fim=`${Number(anoInicio[1])+prazoAnos-1}-12-31`;origem=prazoAnos?'ANO_INICIAL_E_PRAZO_DO_ATO':'ANO_INICIAL_DO_ATO';return{inicio,fim,origem};}if(prazoAnos){inicio=inicio||dataPublicacao||null;fim=inicio?adicionarAnosIso(inicio,prazoAnos):fim;origem=fim?(m?'PRAZO_DO_ATO':'PROJETADA_DA_PUBLICACAO'):'PRAZO_SEM_DATA_BASE';}return{inicio,fim,origem};}
function nomeCredenciamentoExplicitoDoe(texto){
  const t=String(texto||'').replace(/\s+/g,' ').trim();
  // A unidade é a destinatária do Art. 1º, não uma referência citada em outro trecho.
  const m=t.match(/(?:Art\.?\s*1\s*[º°o]?\s*[-–—:]?\s*)?Credenciar\s*,?\s*(?:por\s+\d+\s*\([^)]*\)\s*anos?\s*,?\s*)?(?:a\s+partir\s+da\s+data\s+de\s+publica[cç][aã]o\s*,?\s*)?a\s+(.{5,180}?)\s*,\s*localizad[ao]\s+/i);
  return m?.[1]?.trim().replace(/\s+/g,' ')||null;
}
function extrairNomeInstituicaoDoe(texto){const unidade=String(texto||'').replace(/\s+/g,' ').match(/(?:ministrad[oa]\s+pel[ao]|mudan[cç]a\s+de\s+(?:endere[cç]o|sede)\s+d[oa])\s+((?:[A-Z0-9]{2,20}\s*[-–—]\s*)?(?:Escola|Centro|Instituto|Colégio|Educandário)\s+[^,;]{2,140})(?=,|;)/i);
if(unidade)return unidade[1].trim();
const ext=String(texto||'').replace(/\s+/g,' ').match(/declar(?:e|a|ar)\s+extint[ao]\s+(?:o|a)\s+([^,;.]+)/i);if(ext)return ext[1].trim();const nomeCredenciamento=nomeCredenciamentoExplicitoDoe(texto);if(nomeCredenciamento)return nomeCredenciamento;const t=String(texto||'').replace(/\s+/g,' ').trim(),pats=[/(?:solicitad[oa]|pleito|pedido)[^.;]{0,140}?(?:pela|pelo|da|do)\s+((?:ESCOLA|COL[EÉ]GIO|CENTRO\s+EDUCACIONAL|INSTITUTO|EDUCAND[ÁA]RIO)\s+[^,;.]{2,120})(?=,|;|\.|\s+(?:tendo|mantid|situad|localizad|inscrit))/i,/(?:INDEFERIR|DEFERIR)[^.;]{0,180}?(?:da|do|pela|pelo)\s+((?:ESCOLA|COL[EÉ]GIO|CENTRO\s+EDUCACIONAL|INSTITUTO|EDUCAND[ÁA]RIO)\s+[^,;.]{2,120})(?=,|;|\.)/i,/institui[cç][aã]o\s+privada\s+de\s+ensino\s*[;:\-]\s*([^,;]+?)(?=,\s*(?:processo|localizad|situad|mantid|cnpj)|;\s*(?:processo|localizad|situad|mantid|cnpj))/i,/(?:da|do)\s+institui[cç][aã]o\s+(?:de\s+ensino\s+)?[;:\-]?\s*([^,;]+?)(?=,\s*(?:processo|localizad|situad|mantid|cnpj))/i,/(?:autoriza[cç][aã]o|funcionamento|credenciamento|renovar|renova[cç][aã]o)[^.;]{0,180}?\b(?:ESCOLA|COL[EÉ]GIO|CENTRO\s+EDUCACIONAL|INSTITUTO)\s+([^,;.]{3,120})/i];for(const r of pats){const m=t.match(r);if(m?.[1])return m[1].trim().replace(/\s+/g,' ');}const m=t.match(/\b((?:ESCOLA|COL[EÉ]GIO|CENTRO\s+EDUCACIONAL|INSTITUTO|EDUCANDÁRIO|EDUCANDARIO)\s+[A-ZÀ-Ü0-9][A-ZÀ-Ü0-9 '\-]{4,100})/i);return m?.[1]?.trim()||null;}
function limparNomeInstituicaoExtraidoDoe(v){return String(v||'').replace(/\s+O\s+CONSELHO\s+ESTADUAL\s+DE\s+EDUCA[CÇ][AÃ]O[\s\S]*$/i,'').replace(/\s+(?:RESOLVE\s*:|ART\.?\s*1(?:º|O|°)?\b)[\s\S]*$/i,'').replace(/\s+(?:PARECER|RESOLU[CÇ][AÃ]O)\s+CEE(?:\/BA)?\b[\s\S]*$/i,'').replace(/\s+/g,' ').trim();}
function extrairNteDoe(texto){const t=String(texto||''),m=t.match(/\b(?:NTE|NRE)\s*[-–—:]?\s*(\d{1,2})\b/i);return m?Number(m[1]):null;}
function extrairMunicipioDoe(texto){const t=String(texto||'').replace(/\s+/g,' '),m=t.match(/munic[ií]pio\s+de\s+([A-ZÀ-Ü][A-ZÀ-Ü '\-]{2,60}?)(?=\/BA|\s*-\s*BA|,|\.|;)/i);return m?.[1]?.trim()||null;}
function extrairSeiDoe(texto){const t=String(texto||''),m=t.match(/(?:PROCESSO\s+)?SEI\s*(?:N[º°O]\.?\s*)?[:\s]*([0-9]{4,6}\.[0-9]{4,8}\/20\d{2}-[0-9]{1,2}|[0-9]{5,6}\.[0-9]{6}\/20\d{2}-[0-9]{2}|[0-9.\/\-]{12,30})/i);return m?.[1]?.trim()||null;}
function extrairCnpjDoe(texto){const t=String(texto||''),m=t.match(/\b\d{2}\.?\d{3}\.?\d{3}[\/\-]?\d{4}-?\d{2}\b|\b\d{14}\b/);return m?.[0]||null;}
function segmentarPublicacoesDoe(paginas){
  const blocos=[];
  let grupoAtivo=null;
  for(const pagina of paginas){
    const texto=String(pagina.texto||'');
    const norm=semAcento(texto);
    const inicios=[];
    const add=(idx,especie,numero,extra={})=>{
      if(idx<0||inicios.some(x=>x.idx===idx&&x.especie===especie&&String(x.numero)===String(numero)))return;
      inicios.push({idx,especie,numero,...extra});
    };
    let m;

    // Publicações unitárias com cabeçalho próprio.
    const rx=/(PORTARIA|DECRETO)\s+(?:CEE(?:\/BA)?\s*)?(?:N(?:O|RO|º|°)?\.?\s*)?([0-9][0-9.\/-]{0,18})\s+DE\s+\d{1,2}\s+DE\s+(?:JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(?:19|20)\d{2}/g;
    while((m=rx.exec(norm)))add(m.index,m[1],m[2]);
    const rxNte=/PORTARIA\s+(?:N(?:O|RO|º|°)?\.?\s*)?([0-9]{1,5}\s*\/\s*20\d{2})\s*[-–—]?\s*NTE\s*-?\s*\d{1,2}\b/g;
    while((m=rxNte.exec(norm)))add(m.index,'PORTARIA',m[1].replace(/\s/g,''));
    const rxCee=/(?:^|\n)\s*(RESOLUCAO|PARECER)\s+(?:CEE(?:\/BA)?\s*[-–—]?\s*)?(?:N(?:O|RO|º|°)?\.?\s*)?([0-9]{1,6}(?:\s*\/\s*(?:19\d{2}|20\d{2}|\d{2}))?)/g;
    while((m=rxCee.exec(norm))){
      // RC14: Resolução/Parecer só nasce de cabeçalho editorial em início de linha.
      // Referências internas (ex.: 'com base na Resolução CEE nº 26/2016') jamais
      // podem virar novo ato e, portanto, não truncam o bloco vigente.
      const cabecalhoIdx=m.index+(m[0].length-m[0].trimStart().length);
      m.index=cabecalhoIdx;
      // RC7: não segmenta como nova publicação uma Resolução/Parecer apenas citado
      // como fundamento dentro do corpo de outro ato. Cabeçalhos reais normalmente
      // iniciam linha/bloco; referências vêm precedidas por expressões de remissão.
      const antes=norm.slice(Math.max(0,m.index-260),m.index);
      const mesmaLinha=antes.slice(antes.lastIndexOf('\n')+1);
      // RC16: PDF.js pode quebrar a linha exatamente entre a expressão remissiva e o
      // nome da norma (ex.: "com base na\nResolução CEE nº 26/2016"). Nesse caso,
      // testar apenas `mesmaLinha` transforma a referência em falso cabeçalho e corta
      // o ato. A janela final é compactada entre linhas antes da decisão.
      const caudaCompacta=antes.replace(/\s+/g,' ').trim();
      const remissaoRx=/\b(NOS TERMOS (?:DA|DO|DAS|DOS)|CONFORME|COM BASE (?:NA|NO|NAS|NOS)|DE ACORDO COM|REGIDA PELA|DISPOSTO (?:NA|NO|NAS|NOS)|REFERIDA (?:NA|NO|NAS|NOS)|ALTERA(?:DA)? PELA)\s*$/;
      const remissao=remissaoRx.test(mesmaLinha)||remissaoRx.test(caudaCompacta)||/\bATRIBUICOES[\s\S]{0,160}(?:CONFERE|PREVISTAS)\s*$/.test(caudaCompacta);
      if(remissao)continue;
      add(m.index,m[1],m[2].replace(/\s/g,''));
    }

    // DOE/EGBA também publica vários atos sob um único cabeçalho, por exemplo:
    // "PORTARIAS DE 03 DE SETEMBRO DE 2026 ... NTE-20" e, em seguida,
    // "14/2026- ART. 1º...", "15/2026- ART. 1º..." etc. O grupo pode continuar
    // na página seguinte sem repetir o cabeçalho.
    const rxGrupo=/PORTARIAS?\s+DE\s+\d{1,2}\s+DE\s+(?:JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+20\d{2}[\s\S]{0,420}?NUCLEO\s+TERRITORIAL\s+DE\s+EDUCACAO[\s\S]{0,160}?\bNTE\s*-?\s*(\d{1,2})\b/i;
    const mg=norm.match(rxGrupo);
    if(mg){
      grupoAtivo={nte:Number(mg[1]),paginaInicio:Number(pagina.pagina)||null};
    }

    if(grupoAtivo){
      const rxSub=/(?:^|\n|\s)(\d{1,4}\s*\/\s*20\d{2})\s*[-–—]\s*(?=ART\.?\s*1(?:º|O|°)?\b)/g;
      while((m=rxSub.exec(norm))){
        const idx=m.index+(m[0].length-m[0].trimStart().length);
        const numero=m[1].replace(/\s/g,'');
        add(idx,'PORTARIA',numero,{agrupada:true,nteGrupo:grupoAtivo.nte});
      }
    }

    inicios.sort((a,b)=>a.idx-b.idx||Number(!!a.agrupada)-Number(!!b.agrupada));

    // Se esta página já contém um novo ato unitário após os itens agrupados,
    // ele encerra a continuidade do grupo para as páginas seguintes.
    const primeiroUnitarioAposGrupo=inicios.find(x=>!x.agrupada&&inicios.some(g=>g.agrupada&&g.idx<x.idx));

    for(let i=0;i<inicios.length;i++){
      const a=inicios[i],proximoAto=inicios[i+1]?.idx??texto.length;
      let fim=proximoAto;

      // RC15: a EGBA fornece um envelope editorial explícito para cada publicação:
      // <#E.G.B#...> ... <#E.G.B#.../>. Para RESOLUÇÃO, esse envelope tem
      // precedência sobre qualquer aparente novo cabeçalho encontrado dentro do corpo.
      // Isso impede que referências normativas internas (ex.: Art. 3º "com base na
      // Resolução CEE nº 26/2016") sejam tratadas como início de outro ato.
      const antesAto=texto.slice(0,a.idx);
      const aberturas=[...antesAto.matchAll(/<#E\.G\.B#([^>\/]+)>/ig)];
      const ultimaAbertura=aberturas.at(-1);
      const abertura=ultimaAbertura&&!/<#E\.G\.B#[^>]*\/>/i.test(antesAto.slice(ultimaAbertura.index+ultimaAbertura[0].length))?ultimaAbertura:null;
      let fimEnvelopeEgba=null;
      if(abertura){
        const idEgba=String(abertura[1]||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        const aposAto=texto.slice(a.idx);
        const fechaMesmo=new RegExp(`<#E\\.G\\.B#${idEgba}\\/>`,'i').exec(aposAto);
        if(fechaMesmo)fimEnvelopeEgba=a.idx+fechaMesmo.index+fechaMesmo[0].length;
      }
      if(upper(a.especie)==='RESOLUCAO'&&fimEnvelopeEgba){
        fim=fimEnvelopeEgba;
      }
      // RC64: um envelope EGBA não pode englobar o início de outro ato formal.
      // Respeitar o próximo cabeçalho editorial já filtrado por RC14/RC16.
      // Referências normativas no corpo continuam protegidas por esses filtros.
      if(inicios[i+1] && inicios[i+1].idx>a.idx){
        fim=Math.min(fim,inicios[i+1].idx);
      }

      const depois=texto.slice(a.idx,fim);
      const fechamento=depois.match(/<#E\.G\.B#[^>]*\/>/i);
      if(fechamento&&fechamento.index>30)fim=Math.min(fim,a.idx+fechamento.index+fechamento[0].length);
      else if(!(upper(a.especie)==='RESOLUCAO'&&fimEnvelopeEgba)){
        const proximoCabecalho=semAcento(depois.slice(40)).search(/(?:^|\n)\s*(?:EDITAL\s+DE\s+CONCLUINTES|AVISO\s+DE|RESUMO\s+DO|RESUMO\s+DE|RESULTADO\s+DE\s+LICITACAO|ADJUDICACAO|HOMOLOGACAO|APOSTILA|DESPACHO)\b/im);
        if(proximoCabecalho>=0)fim=Math.min(fim,a.idx+40+proximoCabecalho);
      }
      let trecho=texto.slice(a.idx,fim).trim();

      // RC28: publicações EGBA podem atravessar a quebra física de página do PDF.
      // Quando o envelope <#E.G.B#ID> abre nesta página e o fechamento do MESMO ID
      // só aparece nas páginas seguintes, anexamos somente a continuação pertencente
      // ao envelope. Isso é genérico para todas as instituições/atos e evita que a
      // evidência termine no rodapé da página (caso Resolução 302/2026, p. 37→38).
      if(abertura&&!fimEnvelopeEgba&&!inicios[i+1]&&['RESOLUCAO','PARECER'].includes(upper(a.especie))){
        const idOriginal=String(abertura[1]||'');
        // A EGBA repete o identificador da matéria e do protocolo, mas muda a página.
        const chave=idOriginal.replace(/^([^#]+)#\d+#/,'$1#');
        let complemento='';
        for(let j=paginas.indexOf(pagina)+1;j<Math.min(paginas.length,paginas.indexOf(pagina)+5);j++){
          const t=String(paginas[j].texto||'');
          const marca=/<#E\.G\.B#([^>/]+)(\/?)>/i.exec(t);
          if(marca&&(!marca[2]||marca[1].replace(/^([^#]+)#\d+#/,'$1#')!==chave))break;
          complemento+='\n'+t.slice(0,marca?marca.index:t.length);
          if(!marca)continue;
          const corte=semAcento(complemento).search(/(?:^|\n)\s*(?:RESOLUCAO|PARECER|PORTARIA|DECRETO)\s+(?:CEE\s*)?(?:N[º°O.]?\s*)?\d+(?:\s*\/\s*\d{4})?\s*(?=\n|$)/);
          trecho+=(corte<0?complemento+marca[0]:complemento.slice(0,corte)).trimEnd();
          break;
        }
      }
      // RC71: portarias de NTE podem começar no rodapé e continuar na página
      // seguinte sem envelope EGBA visível no texto do PDF.js. Completar apenas
      // quando a página atual não contém encerramento editorial e a continuação
      // começa antes de outro cabeçalho de publicação. Não mistura atos vizinhos.
      if(upper(a.especie)==='PORTARIA' && !fimEnvelopeEgba && !/<#E\.G\.B#[^>]*\/>/i.test(trecho)
          && !inicios[i+1] && !/\b(?:ASSINADO|ASSINATURA DIGITAL)\b/i.test(trecho)){
        const proxPagina=paginas[paginas.indexOf(pagina)+1];
        const proximoTexto=String(proxPagina?.texto||'');
        if(proximoTexto && /\b(?:DESCREDENCI|CREDENCI|AUTORIZ|INSTITUI[CÇ][AÃ]O|COL[EÉ]GIO|ESCOLA)\b/i.test(trecho)){
          const fechamento=proximoTexto.match(/<#E\.G\.B#[^>]*\/>/i);
          const cabecalho=semAcento(proximoTexto).search(/(?:^|\n)\s*(?:PORTARIA|RESOLUCAO|PARECER|DECRETO)\s+(?:CEE(?:\/BA)?\s*)?(?:N(?:O|RO|º|°)?\.?\s*)?[0-9]{1,6}(?:\s*\/\s*20\d{2})?\b/im);
          const limites=[proximoTexto.length];
          const novoEnvelope=proximoTexto.search(/<#E\.G\.B#[^>/]+>/i);
          if(novoEnvelope>=0)limites.push(novoEnvelope);
          if(fechamento)limites.push(fechamento.index+fechamento[0].length);
          if(cabecalho>=0)limites.push(cabecalho);
          const limite=Math.min(...limites);
          const complemento=proximoTexto.slice(0,limite).trim();
          if(complemento.length>15 && limite>0){
            trecho=`${trecho}\n${complemento}`.trim();
          }
        }
      }
      // RC30: barreira geral contra gravação de Resoluções/Pareceres truncados.
      // Se o recorte não contém o corpo decisório mínimo, refaz o recorte diretamente
      // da página já reconstruída por colunas, usando o cabeçalho exato e o fechamento
      // editorial EGBA (ou o próximo cabeçalho inequívoco) como limites.
      if(['RESOLUCAO','PARECER'].includes(upper(a.especie))){
        const nt=normalizarTextoDoe(trecho);
        const incompleto=upper(a.especie)==='RESOLUCAO'
          ? (!/\bRESOLVE\b/.test(nt)||!/\bART\.?\s*1(?:O|º|°)?\b/.test(nt)||trecho.length<420)
          : (trecho.length<260);
        if(incompleto){
          const numRx=String(a.numero||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&').split('\/').join('\\s*\/\\s*');
          const cabRx=new RegExp(`(?:^|\\n)\\s*${upper(a.especie)}\\s+(?:CEE(?:\\/BA)?\\s*)?(?:N(?:O|RO|º|°)?\\.?\\s*)?${numRx}`,'i');
          const cab=cabRx.exec(texto);
          if(cab){
            const ini=cab.index+(cab[0].length-cab[0].trimStart().length);
            const cauda=texto.slice(ini);
            const fecha=cauda.match(/<#E\.G\.B#[^>]*\/>/i);
            let limite=fecha?fecha.index+fecha[0].length:cauda.length;
            if(!fecha){
              const depois=cauda.slice(Math.max(80,cab[0].length));
              const prox=semAcento(depois).search(/(?:^|\n)\s*(?:RESOLUCAO|PARECER|PORTARIA|DECRETO)\s+(?:CEE(?:\/BA)?\s*)?(?:N(?:O|RO|º|°)?\.?\s*)?[0-9]{1,6}(?:\s*\/\s*20\d{2})?\b/im);
              if(prox>=0)limite=Math.min(limite,Math.max(80,cab[0].length)+prox);
            }
            const recuperado=cauda.slice(0,limite).trim();
            const nr=normalizarTextoDoe(recuperado);
            const valido=upper(a.especie)!=='RESOLUCAO'||(/\bRESOLVE\b/.test(nr)&&/\bART\.?\s*1(?:O|º|°)?\b/.test(nr));
            // RC64: a recuperação RC30 não pode reintroduzir o ato seguinte.
            const limiteProximo=inicios[i+1]?.idx;
            const recuperadoSeguro=limiteProximo!=null
              ? recuperado.slice(0,Math.max(0,limiteProximo-ini)).trim()
              : recuperado;
            const validoSeguro=upper(a.especie)!=='RESOLUCAO'||(/\bRESOLVE\b/.test(normalizarTextoDoe(recuperadoSeguro))&&/\bART\.?\s*1(?:O|º|°)?\b/.test(normalizarTextoDoe(recuperadoSeguro)));
            if(valido&&validoSeguro&&recuperadoSeguro.length>trecho.length)trecho=recuperadoSeguro;
          }
        }
      }
      // RC47: isolamento rígido entre atos distintos no mesmo DOE.
      // Uma publicação funcional/administrativa jamais pode absorver uma PORTARIA NTE
      // regulatória que apareça depois na mesma página ou em continuação de página.
      {
        const atualNumero=String(a.numero||'').replace(/\s/g,'').toUpperCase();
        const atualEspecie=upper(a.especie);
        const rxProximaPortariaNte=/(?:^|\n)\s*PORTARIA\s+(?:N(?:O|RO|º|°)?\.?\s*)?([0-9]{1,5}\s*\/\s*20\d{2})\s*[-–—]?\s*NTE\s*-?\s*\d{1,2}\b/ig;
        let pm;
        while((pm=rxProximaPortariaNte.exec(trecho))){
          const num=String(pm[1]||'').replace(/\s/g,'').toUpperCase();
          const inicio=pm.index+(pm[0].length-pm[0].trimStart().length);
          if(inicio>0 && !(atualEspecie==='PORTARIA' && num===atualNumero)){
            trecho=trecho.slice(0,inicio).trim();
            break;
          }
        }
      }
      if(trecho.length<40)continue;

      // RC47: Portarias administrativas de pessoal não pertencem ao domínio regulatório.
      // Números funcionais sem /AAAA são descartados somente quando o próprio bloco
      // contém marcadores inequívocos de pessoal; atos de gestão escolar são preservados.
      if(upper(a.especie)==='PORTARIA' && !/\/20\d{2}\b/.test(String(a.numero||''))){
        const nt=normalizarTextoDoe(trecho);
        const pessoal=/\b(READAPTAR|SERVIDOR(?:ES)?|REDA|RESCINDIR\s+O\s+CONTRATO|MATRICULA\s+NOME(?:\s+SERVIDOR)?\s+CARGO|AUXILIO[- ]FUNERAL|LICENCA[- ]PREMIO|LICENCA\s+PARA\s+TRATAMENTO)\b/.test(nt);
        const gestaoEscolar=/\b(DIRETOR(?:A)?|VICE[- ]?DIRETOR(?:A)?|SECRETARI[OA](?:\s+ESCOLAR)?)\b/.test(nt)&&/\b(NOMEIA|NOMEACAO|DESIGNA|DESIGNACAO|EXONERA|EXONERACAO|DISPENSA|DISPENSAR)\b/.test(nt);
        if(pessoal&&!gestaoEscolar)continue;
      }

      // Não persiste uma Resolução sem corpo decisório: é preferível deixá-la fora do lote
      // a gravar evidência truncada que depois pareça um ato completo no prontuário.
      if(upper(a.especie)==='RESOLUCAO'){
        const corpo=normalizarTextoDoe(trecho);
        if(!/\bRESOLVE\b/.test(corpo)||!/\bART\.?\s*1(?:O|º|°)?\b/.test(corpo))continue;
      }
      if(a.agrupada){
        // Prefixo sintético apenas para o classificador: preserva o número individual
        // e o NTE do cabeçalho agrupador sem alterar a evidência textual armazenada.
        trecho=`PORTARIA Nº ${a.numero} - NTE ${a.nteGrupo}. ${trecho}`;
      }
      // Só o preâmbulo no mesmo envelope e sem outro ato pode fornecer o processo.
      if(abertura&&a.especie==='PARECER'){
        const pre=antesAto.slice(abertura.index+abertura[0].length);
        if(!/(?:^|\n)\s*(?:RESOLUÇÃO|PARECER|PORTARIA|DECRETO)\s/i.test(pre)){
          const proc=pre.match(/(?:^|\n)Processo\s*:\s*CEE\b[^#]{1,650}$/i);
          if(proc)trecho=proc[0].trim()+'\n'+trecho;
        }
      }
      trecho=trecho.split(/<#E\.G\.B#[^>/]+>/i)[0].trim();
      blocos.push({pagina:pagina.pagina,ordem:0,idx:a.idx,texto:trecho,normalizado:normalizarBuscaDoe(trecho),especie:a.especie,numero:a.numero,agrupada:!!a.agrupada,nteGrupo:a.nteGrupo||null});
    }

    if(primeiroUnitarioAposGrupo)grupoAtivo=null;
    else if(grupoAtivo&&!inicios.some(x=>x.agrupada)&&!mg)grupoAtivo=null;
  }

  // RC13: atos podem continuar fisicamente na página seguinte do PDF. O segmentador
  // trabalha página a página; portanto um artigo que termina, por exemplo, em "com base na"
  // não pode ser considerado encerrado. Recuperamos somente a continuação editorial imediata
  // da página seguinte, até o marcador EGBA de fechamento ou um novo cabeçalho inequívoco.
  const paginaPorNumero=new Map(paginas.map(p=>[Number(p.pagina),String(p.texto||'')]));
  const finalIncompleto=/\b(?:COM\s+BASE\s+(?:NA|NO|NAS|NOS)|NOS\s+TERMOS\s+(?:DA|DO|DAS|DOS)|DE\s+ACORDO\s+COM|CONFORME|MEDIANTE|OBSERVADO|OBSERVANDO|EM\s+RAZAO\s+(?:DA|DO)|TENDO\s+EM\s+VISTA)\s*$/i;
  for(const b of blocos){
    if(!['RESOLUCAO','PARECER','PORTARIA','DECRETO'].includes(upper(b.especie)))continue;
    if(!finalIncompleto.test(semAcento(String(b.texto||'')).trim()))continue;
    const prox=paginaPorNumero.get(Number(b.pagina)+1);
    if(!prox)continue;
    let cont=String(prox||'').trim();
    if(!cont||/^<#E\.G\.B#|^(?:PORTARIA|DECRETO)\s/i.test(cont))continue;
    cont=cont.split(/<#E\.G\.B#[^>/]+>/i)[0];
    const fechamento=cont.match(/<#E\.G\.B#[^>]*\/>/i);
    let limite=fechamento&&fechamento.index>=0?fechamento.index+fechamento[0].length:cont.length;
    // Só considera um novo cabeçalho depois de uma margem inicial: referências legais no
    // começo da continuação ("Resolução CEE nº ...") pertencem ao artigo anterior.
    const resto=semAcento(cont.slice(120));
    const novo=resto.search(/(?:^|\n)\s*(?:RESOLUCAO|PARECER|PORTARIA|DECRETO)\s+(?:CEE(?:\/BA)?\s*)?(?:N(?:O|RO|º|°)?\.?\s*)?[0-9]{1,6}(?:\s*\/\s*20\d{2})?\b/im);
    if(novo>=0)limite=Math.min(limite,120+novo);
    const acrescimo=cont.slice(0,limite).trim();
    if(acrescimo.length>20){
      b.texto=`${String(b.texto||'').trim()}\n${acrescimo}`.trim();
      b.normalizado=normalizarBuscaDoe(b.texto);
      b.continuadoPaginaSeguinte=true;
    }
  }

  // Define uma ordem única por página somente depois de combinar atos unitários e agrupados.
  const porPagina=new Map();
  for(const b of blocos){
    const k=Number(b.pagina)||0;
    if(!porPagina.has(k))porPagina.set(k,[]);
    porPagina.get(k).push(b);
  }
  const saida=[];
  for(const [pagina,lista] of [...porPagina.entries()].sort((a,b)=>a[0]-b[0])){
    lista.sort((a,b)=>a.idx-b.idx);
    lista.forEach((b,i)=>{b.ordem=i+1;delete b.idx;saida.push(b);});
  }
  return saida;
}
function extrairAtoDoContexto(texto,tipoFallback=''){const docs=extrairDocumentosDoe(texto);return{ato:docs.especie||tipoFallback||'ATO LEGAL',numero:docs.numero,...docs};}
function diagnosticoDoe303(etapa,valor,extra={}){
  try{
    const texto=typeof valor==='string'?valor:String(valor?.detalhe||valor?.texto||'');
    const alvo=/\b303\s*\/\s*2026\b|RESOLU[CÇ][AÃ]O\s+CEE\s+(?:N[º°O]?\.?\s*)?303\b/i.test(texto)||String(valor?.numero_publicacao||valor?.numero||'').replace(/\s/g,'').startsWith('303');
    if(!alvo)return;
    const rec={etapa,tamanho:texto.length,temArt4:/Art\.?\s*4[º°o]?/i.test(texto),temContinuacao26:/Resolu[cç][aã]o\s+CEE\s+(?:n[º°o]?\.?\s*)?0?26\s*\/\s*2016/i.test(texto),final:texto.slice(-700),...extra};
    window.SIGEE_DOE_DIAGNOSTICO_303=window.SIGEE_DOE_DIAGNOSTICO_303||[];window.SIGEE_DOE_DIAGNOSTICO_303.push(rec);
    console.group(`[SIGEE DOE RC19] 303/2026 · ${etapa}`);console.table({tamanho:rec.tamanho,temArt4:rec.temArt4,temContinuacao26:rec.temContinuacao26});console.log(rec.final);console.log(rec);console.groupEnd();
  }catch(e){console.warn('[SIGEE DOE RC19] falha no diagnóstico',e);}
}
function textoPdfPorColunasDoe(items,larguraPagina){const validos=(items||[]).filter(i=>String(i.str||'').trim()).map((i,ordem)=>({texto:String(i.str||'').trim(),x:Number(i.transform?.[4])||0,y:Number(i.transform?.[5])||0,w:Number(i.width)||0,ordem}));if(!validos.length)return'';const largura=Number(larguraPagina)||Math.max(...validos.map(i=>i.x+i.w),1),corte=largura*0.50;const montar=lista=>{const ordenada=[...lista].sort((a,b)=>Math.abs(b.y-a.y)>2.5?b.y-a.y:a.x-b.x||a.ordem-b.ordem),linhas=[];for(const it of ordenada){let linha=linhas.find(l=>Math.abs(l.y-it.y)<=2.5);if(!linha){linha={y:it.y,itens:[]};linhas.push(linha);}linha.itens.push(it);}return linhas.sort((a,b)=>b.y-a.y).map(l=>l.itens.sort((a,b)=>a.x-b.x||a.ordem-b.ordem).map(i=>i.texto).join(' ')).join('\n');};const esquerda=validos.filter(i=>i.x<corte),direita=validos.filter(i=>i.x>=corte);if(!esquerda.length||!direita.length)return montar(validos).replace(/\s*\n\s*/g,'\n').trim();return `${montar(esquerda)}\n${montar(direita)}`.replace(/\s*\n\s*/g,'\n').trim();}
let promessaOcrDoe;
async function carregarOcrDoe(){
  if(window.Tesseract?.createWorker)return window.Tesseract;
  if(!promessaOcrDoe)promessaOcrDoe=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    const timer=setTimeout(()=>{script.remove();reject(new Error('Tempo limite ao carregar OCR.'));},30000);
    script.onload=()=>{clearTimeout(timer);window.Tesseract?.createWorker?resolve(window.Tesseract):reject(new Error('OCR indisponível.'));};
    script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Não foi possível carregar OCR. Verifique a conexão.'));};document.head.appendChild(script);
  }).catch(e=>{promessaOcrDoe=null;throw e;});return promessaOcrDoe;
}
function regioesImagemDoe(canvas){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),d=ctx.getImageData(0,0,w,h).data, scores=[];
 for(let x=Math.floor(w*.32);x<w*.68;x+=4){let ink=0,total=0;for(let y=Math.floor(h*.16);y<h*.94;y+=4){const i=(y*w+x)*4;ink+=(d[i]+d[i+1]+d[i+2])/3<145;total++;}scores.push({x,v:ink/total});}
 const runs=[];let run=[];for(const q of scores){if(q.v<.045)run.push(q);else if(run.length){runs.push(run);run=[];}}if(run.length)runs.push(run);
 const best=runs.filter(r=>r.length*4>=w*.009).sort((a,b)=>b.length-a.length)[0];
 if(!best)return [{x:0,y:0,w,h}];const mid=Math.round((best[0].x+best.at(-1).x)/2),top=Math.round(h*.12);
 return [{x:0,y:0,w,h:top},{x:0,y:top,w:mid,h:h-top},{x:mid,y:top,w:w-mid,h:h-top}];
}
async function lerImagemDoe(pg,worker){
 const v=pg.getViewport({scale:1}),scale=Math.min(5,3600/v.width,5000/v.height),vp=pg.getViewport({scale});
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
 try{await pg.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
 const regioes=regioesImagemDoe(canvas),textos=[];
 for(const r of regioes){const c=document.createElement('canvas');c.width=r.w;c.height=r.h;try{const ctx=c.getContext('2d');ctx.drawImage(canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);const img=ctx.getImageData(0,0,r.w,r.h);for(let i=0;i<img.data.length;i+=4){const g=Math.round(.299*img.data[i]+.587*img.data[i+1]+.114*img.data[i+2]);const v=Math.max(0,Math.min(255,(g-128)*1.25+128));img.data[i]=img.data[i+1]=img.data[i+2]=v;}ctx.putImageData(img,0,0);await worker.setParameters({tessedit_pageseg_mode:regioes.length>1?'6':'3'});const {data}=await worker.recognize(c);textos.push((data.text||'').trim());}finally{c.width=0;c.height=0;}}
 return textos.join('\n\n');
 }finally{canvas.width=0;canvas.height=0;}
}
async function extrairPaginasPdfDoe(file,onProgress){
  if(!window.pdfjsLib?.getDocument)throw new Error('Leitor de PDF indisponível. Atualize a página e tente novamente.');
  window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const data=new Uint8Array(await file.arrayBuffer()),pdf=await window.pdfjsLib.getDocument({data}).promise,paginas=[];let worker;
  try{for(let n=1;n<=pdf.numPages;n++){const pg=await pdf.getPage(n),tc=await pg.getTextContent(),viewport=pg.getViewport({scale:1});let texto=textoPdfPorColunasDoe(tc.items||[],viewport.width),ocr=false;
    if(texto.replace(/[^\p{L}]/gu,'').length<60){onProgress?.(n-1,pdf.numPages,'OCR: página '+n+' de '+pdf.numPages);try{if(!worker){const lib=await carregarOcrDoe();worker=await lib.createWorker('por',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',langPath:'https://tessdata.projectnaptha.com/4.0.0'});}texto=await lerImagemDoe(pg,worker);ocr=true;}catch(e){throw new Error('Falha no OCR da página '+n+': '+e.message);}}
    if(n===38)diagnosticoDoe303('01_PAGINA_38_PDFJS',texto,{pagina:n,itensPdf:(tc.items||[]).length});paginas.push({pagina:n,texto,ocr,normalizado:normalizarBuscaDoe(texto)});onProgress?.(n,pdf.numPages);pg.cleanup();}
    if(!paginas.some(x=>x.texto.length>30)&&!paginas.some(x=>x.ocr))throw new Error('Nenhum texto legível foi encontrado no PDF.');return paginas;
  }finally{try{await worker?.terminate();}finally{await pdf.destroy();}}
}
function prepararBaseDoe(base){return (base||[]).map(x=>({...x,_nome:normalizarBuscaDoe(x.nome_instituicao),_municipio:normalizarTextoDoe(x.municipio),_inep:somenteDigitosDoe(x.cod_inep),_sec:somenteDigitosDoe(x.cod_sec),_cnpj:somenteDigitosDoe(x.cnpj),_mcnpj:(x.mantenedora_cnpjs||[]).map(somenteDigitosDoe).filter(Boolean)}));}
function contextoDaInstituicaoDoe(texto,inst){const raw=String(texto||''),rawNorm=semAcento(raw),alvos=[inst?.nome_instituicao,inst?.cod_inep,inst?.cod_sec,inst?.cnpj,...(inst?.mantenedora_cnpjs||[])].filter(Boolean);let pos=-1;for(const alvo of alvos){const chave=semAcento(String(alvo));if(!chave)continue;const p=rawNorm.indexOf(chave);if(p>=0){pos=p;break;}}if(pos<0)return raw.slice(0,2600);return raw.slice(Math.max(0,pos-1000),Math.min(raw.length,pos+1800));}
function pontuarInstituicaoDoe(inst,pagina){let pontos=0,criterios=[];const compact=pagina.normalizado,digits=somenteDigitosDoe(pagina.texto),plain=normalizarTextoDoe(pagina.texto),cnpjs=[inst._cnpj,...inst._mcnpj].filter(x=>x.length===14);const cnpjExato=cnpjs.some(c=>digits.includes(c)),inepExato=inst._inep.length>=6&&digits.includes(inst._inep),secExato=inst._sec.length>=3&&digits.includes(inst._sec),nomeExato=inst._nome.length>=8&&compact.includes(inst._nome);if(cnpjExato){pontos+=160;criterios.push('CNPJ exato');}if(inepExato){pontos+=150;criterios.push('INEP/MEC exato');}if(secExato){pontos+=120;criterios.push('COD SEC exato');}if(nomeExato){pontos+=100;criterios.push('nome exato da unidade');}else if(inst._nome.length>=10){const stop=new Set(['ESCOLA','COLEGIO','CENTRO','EDUCACAO','EDUCACIONAL','INSTITUTO','ENSINO','UNIDADE','ESTADUAL','MUNICIPAL','PRIVADA']);const palavras=normalizarTextoDoe(inst.nome_instituicao).split(/\s+/).filter(w=>w.length>=4&&!stop.has(w));const hits=palavras.filter(w=>plain.includes(w));const proporcao=palavras.length?hits.length/palavras.length:0;if(palavras.length>=2&&hits.length>=2&&proporcao>=0.6){pontos+=Math.min(70,35+hits.length*8);criterios.push(`nome aproximado ${hits.length}/${palavras.length}`);}}if(inst._municipio&&plain.includes(inst._municipio)){pontos+=15;criterios.push('município');}return{pontos,criterios,forte:cnpjExato||inepExato||secExato,nomeExato};}
function harmonizarCadeiasRegulatoriasDoe(rows=[]){
  const num=v=>String(v||'').replace(/\s/g,'').replace(/^0+/,'');
  for(const r of rows.filter(x=>x.ato==='RESOLUCAO')){
    const refs=[...normalizarTextoDoe(r.detalhe).matchAll(/\bPARECER\s+(?:CONCLUSIVO\s+)?CEE(?:\/BA)?\s*[-–—]?\s*(?:N[º°O]?\.?\s*)?(\d+\s*\/\s*\d{4})/g)];
    const pares=rows.filter(p=>p.ato==='PARECER'&&p.arquivo_origem===r.arquivo_origem&&p.data_publicacao===r.data_publicacao&&refs.some(m=>num(m[1])===num(p.numero_publicacao)));
    if(!pares.length)continue;
    const processo=a=>a.detalhe?.match(/Processo CEE · ([^\n]+)/)?.[1];
    const p=pares[0],igual=k=>normalizarBuscaDoe(r[k])===normalizarBuscaDoe(p[k]);
    const conflito=(processo(p)&&processo(r)&&processo(p)!==processo(r))||pares.length!==1||!r.escola_nome||!igual('escola_nome')||
      !['municipio','cnpj_extraido','numero_processo'].some(k=>r[k]&&p[k]&&igual(k))||
      ['municipio','cnpj_extraido','instituicao_id','escola_id','numero_processo','nte_numero','tipo_ato'].some(k=>r[k]&&p[k]&&!igual(k));
    if(conflito){
      for(const a of [r,...pares]){a.status_match='AMBIGUO';a.detalhe='[BLOQUEIO RC74] Referência divergente ou insuficiente.\n'+a.detalhe;}
    }else{
      r.detalhe='[Fundamento conferível separadamente] Parecer CEE nº '+p.numero_publicacao+'\n'+r.detalhe;
      p.detalhe='[Ato associado] Resolução CEE nº '+r.numero_publicacao+'\n'+p.detalhe;
    }
  }
  return rows;
}
function candidatosHistoricosDoe(paginas){const out=[];for(const p of paginas){const t=p.texto||'',n=semAcento(t),cab=t.split('\n').slice(0,12).join(' '),data=primeiraDataIsoNoTexto(cab),impressa=cab.match(/\b(?:19|20)\d{2}\s+(\d{1,4})\b/)?.[1]||'',rx=/(?:^|\n)[ \t]*(PARECER|RESOLUCAO|PORTARIA)\s*[:.\-–—]?\s+(?:CEE\s*[-–—]?\s*)?\s*(?:N[ºO.]?\s*)?(\d{1,6}\s*\/\s*(?:\d{4}|\d{2}))/g;const hits=[...n.matchAll(rx)];for(let i=0;i<hits.length;i++){const h=hits[i],start=h.index+h[0].length,prev=t.slice(0,h.index),processos=[...semAcento(prev).matchAll(/(?:^|\n)\s*PROCESSO\s+CEE[^\n]*/g)],pr=processos.at(-1),ini=pr&&h.index-pr.index<900?pr.index:h.index;const next=hits[i+1]?.index??t.length;const tail=t.slice(start,next),cut=semAcento(tail).search(/(?:^|\n)\s*(?:RELATOR|PROCESSO\s+CEE)\b/);const trecho=t.slice(ini,cut>=0?start+cut:next).trim();out.push({pagina:p.pagina,ato:h[1],numero:h[2].replace(/\s/g,''),texto:trecho,data,impressa,nome:trecho.match(/(?:Col[eé]gio|Escola|Educand[aá]rio|Centro Educacional)\s+[^\n,;]{3,90}/i)?.[0]?.trim()||''});}}return out;}
function pontuarAlvoHistoricoDoe(texto,alvo){const n=semAcento(texto).replace(/[^A-Z0-9]+/g,' '), tokens=semAcento(alvo).split(/[^A-Z0-9]+/).filter(x=>x.length>3&&!['COLEGIO','ESCOLA','CENTRO','EDUCACIONAL'].includes(x));return tokens.reduce((a,t)=>a+(n.includes(t)?1:0),0);}
async function reconhecerRegiaoHistoricaDoe(file,pagina,r){const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;let worker,canvas,crop;try{const pg=await pdf.getPage(pagina),v=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(6,4200/v.width,6000/v.height)});canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);await pg.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;crop=document.createElement('canvas');crop.width=Math.max(1,Math.round(canvas.width*r.w));crop.height=Math.max(1,Math.round(canvas.height*r.h));crop.getContext('2d').drawImage(canvas,canvas.width*r.x,canvas.height*r.y,crop.width,crop.height,0,0,crop.width,crop.height);const lib=await carregarOcrDoe();worker=await lib.createWorker('por',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',langPath:'https://tessdata.projectnaptha.com/4.0.0'});await worker.setParameters({tessedit_pageseg_mode:'6'});return (await worker.recognize(crop)).data.text;}finally{if(canvas)canvas.width=0;if(crop)crop.width=0;try{await worker?.terminate();}finally{await pdf.destroy();}}}
async function conferirHistoricoDoe(file,paginas,alvo=""){const candidatos=candidatosHistoricosDoe(paginas);if(alvo)candidatos.sort((a,b)=>pontuarAlvoHistoricoDoe(b.texto,alvo)-pontuarAlvoHistoricoDoe(a.texto,alvo));const url=URL.createObjectURL(file);return new Promise(resolve=>{const m=document.createElement('div');m.style.cssText='position:fixed;inset:0;z-index:100001;background:#0008;display:grid;place-items:center';m.innerHTML=`<section style="background:white;color:#172b45;box-sizing:border-box;width:100%;height:100dvh;overflow:auto;padding:20px;border-radius:0"><h2 style="margin:0 0 12px">Conferência assistida do Diário Oficial · DOE 20261209-R2</h2><label>Instituição procurada <input data-alvo value="${esc(alvo)}"></label> <button type="button" data-buscar>Localizar no texto</button> <span data-resultado></span><div><label>Região <select data-regiao><option value=".06,.52,.46,.44">Inferior esquerda</option><option value="0,0,.52,.5">Superior esquerda</option><option value=".48,.5,.52,.5">Inferior direita</option><option value=".48,0,.52,.5">Superior direita</option><option value="0,0,1,.18">Cabeçalho</option><option value="0,0,1,1">Página inteira</option></select></label> <button type="button" data-reler>Reconhecer região</button> <button type="button" data-usar>Usar texto reconhecido no ato</button></div><p>Confira a imagem e o texto. Nenhum ato será consolidado automaticamente. Informe os dados exatamente como publicados.</p><div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px"><iframe title="PDF original" src="${esc(url)}" style="width:100%;height:55vh"></iframe><div><label>Página do arquivo <select data-pagina>${paginas.map(p=>`<option>${p.pagina}</option>`).join('')}</select></label><textarea readonly data-ocr style="width:100%;height:50vh"></textarea></div></div><form data-form><label>Candidato <select data-candidato><option value="">Cadastro manual</option>${candidatos.map((c,i)=>`<option value="${i}">${esc(c.ato+' '+c.numero+' · '+(c.nome||'Instituição a conferir')+' · página '+c.pagina)}</option>`).join('')}</select></label><div class="leg-form-grid"><label>Espécie<select name="ato"><option>PARECER</option><option>RESOLUCAO</option><option>PORTARIA</option><option>DECRETO</option></select></label><label>Número do ato<input name="numero_publicacao" required></label><label>Data da publicação<input type="date" name="data_publicacao" required></label><label>Instituição<input name="escola_nome" required></label><label>Município<input name="municipio"></label><label>Página impressa (se conhecida)<input name="pagina_impressa"></label><label class="span-2">Texto do ato (conferido)<textarea name="detalhe" required rows="12" style="width:100%;min-height:180px;box-sizing:border-box"></textarea></label></div><button class="leg-btn" type="submit">Adicionar à fila de conferência</button></form><p data-lista></p><button class="leg-btn" data-cancel>Cancelar</button> <button class="leg-btn primary" data-save disabled>Gravar atos pendentes</button></section>`;document.body.appendChild(m);const f=m.querySelector('[data-form]'),sel=m.querySelector('[data-pagina]'),cs=m.querySelector('[data-candidato]'),rows=[];const busca=m.querySelector("[data-alvo]"),resultado=m.querySelector("[data-resultado]"),ocr=m.querySelector("[data-ocr]");m.querySelector("[data-buscar]").onclick=()=>{const q=busca.value.trim();if(!q)return;const ranked=candidatos.map((c,i)=>({i,p:pontuarAlvoHistoricoDoe(c.texto,q)})).sort((a,b)=>b.p-a.p);if(ranked[0]?.p>=Math.min(2,semAcento(q).split(/[^A-Z0-9]+/).filter(x=>x.length>3&&! ["COLEGIO","ESCOLA","CENTRO","EDUCACIONAL"].includes(x)).length)&&ranked[0]?.p>0){cs.value=String(ranked[0].i);cs.onchange();resultado.textContent="Possível correspondência: confira o original.";}else{cs.value="";f.reset();resultado.textContent="Nenhum candidato correspondente. Reconheça a região do ato.";}};m.querySelector("[data-reler]").onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{const [x,y,w,h]=m.querySelector("[data-regiao]").value.split(",").map(Number);ocr.value=await reconhecerRegiaoHistoricaDoe(file,Number(sel.value),{x,y,w,h});const textoRegiao=ocr.value;const novos=candidatosHistoricosDoe([{pagina:Number(sel.value),texto:textoRegiao}]);for(const c of novos){const i=candidatos.push(c)-1;cs.add(new Option(c.ato+' '+c.numero+' · '+(c.nome||'Instituição a conferir')+' · região',String(i)));}if(busca.value.trim()&&novos.length){m.querySelector('[data-buscar]').click();ocr.value=textoRegiao;}else if(novos.length){cs.value=String(candidatos.length-novos.length);cs.onchange();}ocr.value=textoRegiao;resultado.textContent=novos.length?'Região reconhecida: '+novos.length+' candidato(s). Confira o original.':'Região reconhecida sem candidato estruturado. Use o texto no cadastro manual.';}catch(err){resultado.textContent=err.message||String(err);}finally{b.disabled=false;}};m.querySelector("[data-usar]").onclick=()=>{cs.value="";f.elements.detalhe.value=ocr.value;};const mostrar=()=>{m.querySelector('[data-ocr]').value=paginas.find(p=>p.pagina===Number(sel.value))?.texto||'';};mostrar();sel.onchange=()=>{mostrar();cs.value='';};cs.onchange=()=>{if(cs.value==='')return;const c=candidatos[Number(cs.value)];sel.value=c.pagina;mostrar();f.elements.ato.value=c.ato;f.elements.numero_publicacao.value=c.numero;f.elements.detalhe.value=c.texto;f.elements.escola_nome.value=c.nome||'';f.elements.data_publicacao.value=c.data||'';f.elements.pagina_impressa.value=c.impressa||'';};if(alvo){m.querySelector("[data-buscar]").click();}else if(candidatos.length){cs.value='0';cs.onchange();}f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));if(!d.detalhe.trim()||!d.escola_nome.trim()||!d.numero_publicacao.trim())return;const key=[d.ato,d.numero_publicacao,d.data_publicacao].join('|');if(rows.some(r=>[r.ato,r.numero_publicacao,r.data_publicacao].join('|')===key)){alert('Ato já adicionado nesta conferência.');return;}rows.push({arquivo_origem:file.name,linha_origem:Number(sel.value)*100+rows.length+1,ato:d.ato,numero_publicacao:d.numero_publicacao.trim(),data_publicacao:d.data_publicacao,escola_nome:d.escola_nome.trim(),municipio:d.municipio||null,tipo_ato:'ATO_REGULATORIO',detalhe:`Conferência assistida OCR · página PDF ${sel.value}${d.pagina_impressa?' · página impressa '+d.pagina_impressa:''} · classificação jurídica pendente.\n${d.detalhe}`,instituicao_id:null,escola_id:null,status_match:'PENDENTE_CONFERENCIA'});m.querySelector('[data-lista]').textContent=rows.map(r=>r.ato+' '+r.numero_publicacao+' — '+r.escola_nome).join(' | ');m.querySelector('[data-save]').disabled=false;f.reset();cs.value='';};const fechar=r=>{URL.revokeObjectURL(url);m.remove();resolve(r);};m.querySelector('[data-cancel]').onclick=()=>fechar(null);m.querySelector('[data-save]').onclick=()=>fechar(rows);});}
async function extrairAtosPdf(file,onProgress,alvo=""){const svc=window.SIGEE_LEGALIZACAO_SERVICE,paginas=await extrairPaginasPdfDoe(file,onProgress);if(alvo||paginas.some(p=>p.ocr))return conferirHistoricoDoe(file,paginas,alvo);const base=prepararBaseDoe(await svc.listarBaseIdentificacaoDoe());if(!base.length)throw new Error('A base de instituições da Legalização está vazia.');const dataDocumento=dataDoeDoArquivo(file.name)||primeiraDataIsoNoTexto(paginas.slice(0,5).map(x=>x.texto).join(' ')),blocos=segmentarPublicacoesDoe(paginas),rows=[],vistos=new Set();for(const b of blocos)diagnosticoDoe303('02_BLOCO_SEGMENTADO',b,{pagina:b.pagina,especie:b.especie,numero:b.numero});const prioridade=['DESCREDENCIAMENTO_COMPULSORIO','DESCREDENCIAMENTO_VOLUNTARIO','RENOVACAO_CREDENCIAMENTO','CREDENCIAMENTO','RENOVACAO_AUTORIZACAO_TECNICO','AUTORIZACAO_TECNICO','RENOVACAO_AUTORIZACAO_FUNCIONAMENTO','AUTORIZACAO_FUNCIONAMENTO','RENOVACAO_AUTORIZACAO_FUNDAMENTAL_I','RENOVACAO_AUTORIZACAO_FUNDAMENTAL_II','RENOVACAO_AUTORIZACAO_ENSINO_MEDIO','RENOVACAO_AUTORIZACAO_EDUCACAO_INFANTIL','AUTORIZACAO_FUNDAMENTAL_I','AUTORIZACAO_FUNDAMENTAL_II','AUTORIZACAO_ENSINO_MEDIO','AUTORIZACAO_EDUCACAO_INFANTIL','MUDANCA_DENOMINACAO','MUDANCA_SEDE','MUDANCA_MANTENEDORA','APROVACAO_MATRIZ_CURRICULAR','NOMEACAO_GESTAO_ESCOLAR','EXONERACAO_GESTAO_ESCOLAR'];for(const bloco of blocos){const nBloco=normalizarTextoDoe(bloco.texto);if(atoNormativoGeralDoe(bloco.texto))continue;if(referenciaHistoricaNaoRegulatoriaDoe(bloco.texto,bloco,dataDocumento))continue;const ceeEducacaoBasica=['RESOLUCAO','PARECER'].includes(upper(bloco.especie))&&/CEE/.test(nBloco)&&/EDUCACAO\s+PROFISSIONAL|TECNIC[AO]\s+DE\s+NIVEL\s+MEDIO|ENSINO\s+FUNDAMENTAL|ENSINO\s+MEDIO|EDUCACAO\s+INFANTIL|CREDENCIAMENTO|AUTORIZACAO/.test(nBloco)&&!/CAMARA\s+DE\s+EDUCACAO\s+SUPERIOR|UNIVERSIDADE|UNEB|UESC|UFRB|UFBA|BACHARELADO|LICENCIATURA/.test(nBloco);if(!contextoRegulatorioDoe(bloco.texto)&&!ceeEducacaoBasica)continue;let docs=extrairDocumentosDoe(bloco.texto);/* RC20: o documento principal é o cabeçalho que abriu o bloco. Referências internas (ex.: Resolução CEE nº 26/2016) jamais podem substituir o nº do ato corrente. */if(bloco.numero&&bloco.especie){const especieBloco=upper(bloco.especie),numeroBloco=String(bloco.numero);docs={...docs,especie:especieBloco,numero:numeroBloco,resolucao:especieBloco==='RESOLUCAO'?numeroBloco:docs.resolucao,parecer:especieBloco==='PARECER'?numeroBloco:docs.parecer,portaria:especieBloco==='PORTARIA'?numeroBloco:docs.portaria};}if(!docs.numero||upper(docs.especie)==='ATO LEGAL')continue;if(upper(bloco.especie)!==upper(docs.especie)&&!(upper(bloco.especie)==='RESOLUCAO'&&docs.resolucao)&&!(upper(bloco.especie)==='PARECER'&&docs.parecer))continue;const contexto=bloco.texto,flat=contexto.replace(/\s+/g,' ');
const nome=limparNomeInstituicaoExtraidoDoe(extrairNomeInstituicaoDoe(contexto));
const cnpjDocumento=somenteDigitosDoe(extrairCnpjDoe(bloco.texto));
const cnpjs=new Set([...flat.matchAll(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g)].map(m=>somenteDigitosDoe(m[0])));
const municipioTexto=extrairMunicipioDoe(contexto);
const localCabecalho=flat.match(/[-–—]\s*([A-Za-zÀ-ÿ ]{3,60}?)\s*[-–—]\s*BA\s+PARECER\s+CEE/i)?.[1]?.trim();
const variante=localCabecalho&&municipioTexto&&normalizarBuscaDoe(localCabecalho)!==normalizarBuscaDoe(municipioTexto);
const municipio=localCabecalho||municipioTexto;
const nte=extrairNteDoe(contexto);
const nomesLocais=[...flat.matchAll(/munic[ií]pio\s+de\s+([A-ZÀ-Ü][A-ZÀ-Ü '\-]{2,60}?)(?=\/BA|\s*-\s*BA|,|\.|;)/ig)].map(m=>normalizarBuscaDoe(m[1]));
const locaisDivergentes=new Set(nomesLocais).size>1;
const chaveNome=normalizarBuscaDoe(nome),chaveCidade=normalizarTextoDoe(municipio);
const candidatos=base.filter(i=>(!nome||i._nome===chaveNome)&&
 (!municipio||!i._municipio||i._municipio===chaveCidade)&&
 (!nte||!i.nte_id||Number(i.nte_id)===nte)).map(inst=>({inst,...pontuarInstituicaoDoe(inst,bloco)}));
const elegiveis=candidatos.filter(x=>x.forte&&(
 cnpjDocumento.length!==14||[x.inst._cnpj,...x.inst._mcnpj].includes(cnpjDocumento)
 )&&(nome||cnpjDocumento||[x.inst._inep,x.inst._sec].some(id=>id.length>=4&&new RegExp('(INEP|MEC|SEC)\\D{0,12}'+id+'\\b','i').test(flat))));
const inst=elegiveis.length===1&&!variante&&!locaisDivergentes&&cnpjs.size<=1?elegiveis[0].inst:null;
const processo=flat.match(/Processo\s*:?\s*CEE\s*(?:n[º°o]?[.:]?\s*)?(\d+-\d+\/\d{4})/i)?.[1];
const mantenedora=flat.match(/(?:cuja mantenedora é (?:[ao] )?|mantid[oa] pel[ao] )([^,;]{2,160})/i)?.[1];
const vig=extrairVigenciaDoe(contexto,dataDocumento);
let tipos=tiposRegulatoriosDoe(contexto).filter(t=>t&&t!=='RECONHECIMENTO');
if(!tipos.length)continue;
if(tipos.includes('MUDANCA_SEDE')&&!/\b(?:AUTORIZAR|AUTORIZE|RENOVAR|RENOVE|AUTORIZA|RENOVA)\b/.test(nBloco))
 tipos=tipos.filter(t=>!t.includes('AUTORIZACAO'));
const estende=/ESTEND[AE]R?[^.;]{0,30}CREDENCIAMENTO/.test(nBloco);
if(estende&&/TECNIC[AO]/.test(nBloco)){
 const renov=/\bRENOV(?:AR|E|A|ACAO)\b/.test(nBloco);
 tipos=[renov?'RENOVACAO_AUTORIZACAO_TECNICO':'AUTORIZACAO_TECNICO','EXTENSAO_CREDENCIAMENTO',...tipos.filter(t=>!t.includes('AUTORIZACAO')&&t!=='CREDENCIAMENTO')];
}
if(/APROV(?:AR|E|A)[^.;]{0,60}PLANO D[EO] CURSO/.test(nBloco))tipos.push('APROVACAO_PLANO_CURSO');
if(/RECOLHIMENTO DE TODO (?:O )?ARQUIVO ESCOLAR/.test(nBloco))tipos.push('RECOLHIMENTO_ACERVO');
const principal=tipos.includes('EXTINCAO')?'EXTINCAO':prioridade.find(t=>tipos.includes(t))||tipos[0];
const decisao=decisaoRegulatoriaDoe(contexto);
const tipo=(decisao==='INDEFERIDO'?'INDEFERIMENTO_':decisao==='PARCIALMENTE_DEFERIDO'?'DEFERIMENTO_PARCIAL_':'')+principal;
const chave=[docs.especie,docs.numero,bloco.normalizado].join('|');
if(vistos.has(chave))continue;
vistos.add(chave);
const metadata=[locaisDivergentes?'[BLOQUEIO RC74] Municípios divergentes':null,cnpjs.size>1?'[BLOQUEIO RC74] Múltiplos CNPJs':null,
 'PDF DOE · página '+bloco.pagina+' · '+docs.especie+' nº '+docs.numero,
 'Efeitos RC74 · '+tipos.join(' + '),processo&&'Processo CEE · '+processo,
 mantenedora&&'Mantenedora · '+mantenedora,variante&&'Conferir grafias municipais divergentes no original'].filter(Boolean);
rows.push({arquivo_origem:file.name,linha_origem:bloco.pagina*100+bloco.ordem,
 nte_numero:nte||Number(inst?.nte_id)||null,municipio:municipio||inst?.municipio||null,
 escola_nome:nome||inst?.nome_instituicao||'Instituição não identificada — '+docs.numero,
 ato:docs.especie,tipo_ato:tipo,numero_publicacao:docs.numero,data_publicacao:dataDocumento,
 numero_processo:extrairSeiDoe(contexto),vigencia_inicio:vig.inicio,vigencia_fim:principal==='EXTINCAO'?null:vig.fim,
 vigencia_origem:vig.origem,situacao_funcional:null,dependencia_adm:null,
 detalhe:metadata.join('\n')+'\n[DOCUMENTO RC74]\n'+contexto,endereco_extraido:null,
 cnpj_extraido:extrairCnpjDoe(contexto),instituicao_id:Number(inst?.prontuario_id)||null,
 escola_id:Number(inst?.escola_id)||null,status_match:locaisDivergentes||cnpjs.size>1||variante||elegiveis.length>1?'AMBIGUO':inst?'IDENTIFICADO':'PENDENTE_CONFERENCIA'});
}if(!rows.length)throw new Error('Nenhum ato regulatório de unidade escolar foi identificado neste Diário Oficial. O arquivo foi analisado, mas as publicações localizadas não atenderam simultaneamente aos critérios de órgão competente, natureza regulatória, educação básica e identificação da unidade.');const harmonizados=harmonizarCadeiasRegulatoriasDoe(rows);if(paginas.some(p=>p.ocr)){for(const r of harmonizados){r.status_match='PENDENTE_CONFERENCIA';r.detalhe='Leitura OCR — conferir integralmente com o PDF original. · '+r.detalhe;}}for(const r of harmonizados)diagnosticoDoe303('03_ROW_POS_HARMONIZACAO',r,{ato:r.ato,numero:r.numero_publicacao,status:r.status_match});return harmonizados;}
async function gravarLoteAtos(rows,onProgress){const lote=(crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`).toString(),svc=window.SIGEE_LEGALIZACAO_SERVICE,totais={IDENTIFICADO:0,PENDENTE_CONFERENCIA:0,AMBIGUO:0,DUPLICADO:0},idsIdentificados=[],normalizados=[];const usados=new Set();for(let i=0;i<rows.length;i++){const r={...rows[i]};let origem=Number(r.linha_origem)||i+1;if(usados.has(origem)){const pagina=origem>100?Math.floor(origem/100):0;origem=(pagina*100000)+(i+1);}while(usados.has(origem))origem++;usados.add(origem);r.linha_origem=origem;normalizados.push(r);}onProgress?.({etapa:'GRAVANDO',atual:0,total:normalizados.length,mensagem:`Preparando ${normalizados.length} ato(s) para conferência…`,encontrados:normalizados.length});for(let i=0;i<normalizados.length;i+=5){const loteRows=normalizados.slice(i,i+5).map(x=>({...x,lote_id:lote}));for(const r of loteRows)diagnosticoDoe303('04_ANTES_IMPORTAR_ATOS_LOTE',r,{ato:r.ato,numero:r.numero_publicacao});const gravados=await svc.importarAtosLote(loteRows);for(const r of gravados)diagnosticoDoe303('05_RETORNO_IMPORTAR_ATOS_LOTE',r,{id:r.id,status:r.status_match});for(const x of gravados){totais[x.status_match]=(totais[x.status_match]||0)+1;if(upper(x.status_match)==='IDENTIFICADO'&&x.escola_id)idsIdentificados.push(x.id);}onProgress?.({etapa:'GRAVANDO',atual:Math.min(i+5,normalizados.length),total:normalizados.length,mensagem:`Gravando atos para conferência… ${Math.min(i+5,normalizados.length)}/${normalizados.length}`,encontrados:normalizados.length});}return{total:normalizados.length,lote,totais,integracao:{integrados:0,falhas:0,erros:[]}};}
async function importarArquivoAtos(file,onProgress,alvo=""){if(!podeGerirDoe())throw new Error('Importação do Diário Oficial autorizada apenas para os perfis Master e SEC.');const nome=String(file?.name||''),tipo=String(file?.type||'').toLowerCase();onProgress?.({etapa:'CARREGANDO',atual:0,total:0,mensagem:'Carregando o arquivo do Diário Oficial…'});if(tipo==='application/pdf'||/\.pdf$/i.test(nome)){const rows=await extrairAtosPdf(file,(n,total,mensagem)=>onProgress?.({etapa:'LENDO_PDF',atual:n,total,mensagem:mensagem||'Analisando páginas do Diário Oficial…',encontrados:0}),alvo);if(!rows)return null;onProgress?.({etapa:'CLASSIFICANDO',atual:rows.length,total:rows.length,mensagem:`${rows.length} ato(s) regulatório(s) identificado(s). Preparando vínculos…`,encontrados:rows.length});return gravarLoteAtos(rows,onProgress);}const buf=await file.arrayBuffer(),texto=new TextDecoder('iso-8859-1').decode(buf);if(!/<table[\s>]/i.test(texto))throw new Error('Formato não reconhecido. Use preferencialmente o PDF do Diário Oficial; HTML/XLS são aceitos apenas como formatos auxiliares.');const rows=extrairAtosHtml(texto,file.name);if(!rows.length)throw new Error('Nenhum ato legal foi identificado no arquivo.');onProgress?.({etapa:'CLASSIFICANDO',atual:rows.length,total:rows.length,mensagem:`${rows.length} ato(s) identificado(s).`,encontrados:rows.length});return gravarLoteAtos(rows,onProgress);}
return Object.freeze({dataIsoBr,somarAnosMenosUmDia,vigenciaDoDetalhe,nomeEscolaCabecalho,extrairAtosHtml,normalizarBuscaDoe,normalizarTextoDoe,somenteDigitosDoe,dataIsoDoe,primeiraDataIsoNoTexto,adicionarAnosIso,extrairNumeroDocumentoDoe,extrairDocumentosDoe,tipoRegulatorioDoe,decisaoRegulatoriaDoe,atoNormativoGeralDoe,referenciaHistoricaNaoRegulatoriaDoe,rotuloObjetoDecisaoDoe,tiposRegulatoriosDoe,ruidoNaoRegulatorioEscolarDoe,contextoRegulatorioDoe,extrairVigenciaDoe,nomeCredenciamentoExplicitoDoe,extrairNomeInstituicaoDoe,limparNomeInstituicaoExtraidoDoe,extrairNteDoe,extrairMunicipioDoe,extrairSeiDoe,extrairCnpjDoe,segmentarPublicacoesDoe,extrairAtoDoContexto,diagnosticoDoe303,textoPdfPorColunasDoe,carregarOcrDoe,regioesImagemDoe,lerImagemDoe,extrairPaginasPdfDoe,prepararBaseDoe,contextoDaInstituicaoDoe,pontuarInstituicaoDoe,harmonizarCadeiasRegulatoriasDoe,candidatosHistoricosDoe,pontuarAlvoHistoricoDoe,reconhecerRegiaoHistoricaDoe,conferirHistoricoDoe,extrairAtosPdf,gravarLoteAtos,importarArquivoAtos});
};
})(window);

"use strict";
// DOE RC75.2
window.SIGEE_DOE_VALIDACAO=function({clean,client,upper,digits}){
function ehReferenciaNormativaImportada(r){
  const especie=upper(r?.ato),n=normalizarChaveDoe([r?.detalhe,r?.tipo_ato].filter(Boolean).join(' '));
  if(!['RESOLUCAO','PARECER'].includes(especie))return false;
  const comando=/\b(RESOLVE|DEFERIR|INDEFERIR|CREDENCIAR|RECREDENCIAR|AUTORIZAR|RENOVAR|DESCREDENCIAR|HOMOLOGAR|APROVAR)\b/.test(n);
  if(comando)return false;
  // Fragmentos como “Resolução CEE nº 26/2016, solicitando credenciamento...”
  // são referências/fundamentação do processo, não uma concessão à instituição.
  return /\b(SOLICITANDO|NOS TERMOS|CONFORME|COM BASE|ATRIBUICOES|DISPOSTO|REFERIDA|REGIDA)\b/.test(n);
}
function limparAjustesAtoImportado(ajustes={}){const permitidos=['ato','tipo_ato','numero_publicacao','numero_processo','data_publicacao','vigencia_inicio','vigencia_fim','escola_nome'];const out={};for(const k of permitidos){if(!Object.prototype.hasOwnProperty.call(ajustes,k))continue;out[k]=clean(ajustes[k]);}return out;}
function normalizarChaveDoe(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
async function validarDocumentoDoe(r,inst){
  if(!inst?.id)throw new Error('Vincule uma instituição antes de confirmar o ato.');
  if(/\[BLOQUEIO RC74\]/.test(r.detalhe)||(!r.doe_revisao_id&&/Conferir grafias municipais divergentes|REVISÃO TERRITORIAL/.test(r.detalhe)))throw new Error('Divergência documental. Encaminhe para revisão antes de confirmar.');
  if(normalizarChaveDoe(r.escola_nome)!==normalizarChaveDoe(inst.nome_instituicao)||
    (r.municipio&&normalizarChaveDoe(r.municipio)!==normalizarChaveDoe(inst.municipio))||
    (r.nte_numero&&inst.nte_id&&Number(r.nte_numero)!==Number(inst.nte_id)))
    throw new Error('Instituição, município ou NTE divergente da publicação.');
  if(r.cnpj_extraido&&digits(r.cnpj_extraido)!==digits(inst.cnpj)){
    const {data,error}=await client().from('legalizacao_mantenedoras').select('cnpj').eq('instituicao_id',inst.id).eq('ativa',true);
    if(error)throw error;
    if(!(data||[]).some(m=>digits(m.cnpj)===digits(r.cnpj_extraido)))throw new Error('CNPJ sem correspondência na instituição ou mantenedora.');
  }
  if(/EXTINCAO/.test(r.tipo_ato)&&r.vigencia_fim)throw new Error('Extinção não admite vencimento.');
}

return Object.freeze({ehReferenciaNormativaImportada,limparAjustesAtoImportado,normalizarChaveDoe,validarDocumentoDoe});
};

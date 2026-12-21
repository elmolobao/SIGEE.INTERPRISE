"use strict";
// DOE RC75.2
window.SIGEE_DOE_IDENTIFICACAO=function({normalizarTextoDoe,normalizarBuscaDoe,semAcento,upper,somenteDigitosDoe,decisaoRegulatoriaDoe}){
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

return Object.freeze({prepararBaseDoe,contextoDaInstituicaoDoe,pontuarInstituicaoDoe,harmonizarCadeiasRegulatoriasDoe});
};

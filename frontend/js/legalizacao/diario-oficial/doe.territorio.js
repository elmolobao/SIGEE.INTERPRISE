// A fonte é a mesma tabela municipal já carregada pelo SIGEE.
window.SIGEE_DOE_TERRITORIO=(()=>{
 'use strict';
 const chave=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
   .replace(/(?:-|\/)\s*(?:BAHIA|BA)\s*$/,'').replace(/[^A-Z0-9]+/g,' ').trim()
   .replace(/^STA /,'SANTA ').replace(/^STO /,'SANTO ').replace(/^VIT /,'VITORIA ');
 const simples=v=>chave(v).replace(/\b(DO|DA|DE|DOS|DAS)\b/g,'').replace(/\s/g,'');
 const idx=new Map(),flex=new Map();
 const add=(m,k,t)=>m.set(k,[...(m.get(k)||[]),t]);
 for(const t of window.SIGEE_TERRITORIOS_MUNICIPIOS||[]){
   add(idx,chave(t.municipio),t);add(flex,simples(t.municipio),t);
 }
 function resolver(nome,nte){
   const lista=idx.get(chave(nome))||flex.get(simples(nome))||[];
   if(lista.length!==1)return {municipio:nome||null,nte:Number(nte)||null,revisar:!!nome};
   const t=lista[0];
   return {municipio:t.municipio,nte:Number(t.nte),revisar:!!nte&&Number(nte)!==Number(t.nte)};
 }
 return Object.freeze({resolver});
})();

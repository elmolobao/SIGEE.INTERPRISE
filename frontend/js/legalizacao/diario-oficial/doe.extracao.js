"use strict";
// DOE RC75.2
window.SIGEE_DOE_EXTRACAO=function({normalizarTextoDoe,normalizarBuscaDoe,semAcento,upper,contextoRegulatorioDoe,ruidoNaoRegulatorioEscolarDoe}){
function dataIsoBr(v){const m=String(v||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null;}
function somarAnosMenosUmDia(iso,anos){if(!iso||!anos)return null;const d=new Date(`${iso}T00:00:00Z`);d.setUTCFullYear(d.getUTCFullYear()+anos);d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
function vigenciaDoDetalhe(detalhe,inicio,fim){if(fim)return{inicio,fim,origem:'PLANILHA'};const t=String(detalhe||'');let m=t.match(/(?:anos?|per[ií]odo)\s+de\s+(\d{4})\s+a\s+(\d{4})/i);if(m)return{inicio:inicio||`${m[1]}-01-01`,fim:`${m[2]}-12-31`,origem:'INFERIDA_DETALHE'};m=t.match(/(?:at[eé]|final(?:\s+do\s+ano\s+letivo\s+de)?)\D{0,18}(19\d{2}|20\d{2})/i);if(m)return{inicio,fim:`${m[1]}-12-31`,origem:'INFERIDA_DETALHE'};const palavras={um:1,uma:1,dois:2,duas:2,tres:3,três:3,quatro:4,cinco:5,seis:6};m=t.match(/(?:por|per[ií]odo\s+de)\s+(\d{1,2}|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis)\s*\(?\s*anos?/i);if(m&&inicio){const n=Number(m[1])||palavras[upper(m[1]).toLowerCase()]||null;if(n)return{inicio,fim:somarAnosMenosUmDia(inicio,n),origem:'INFERIDA_DETALHE'};}return{inicio,fim:null,origem:'NAO_IDENTIFICADA'};}
function nomeEscolaCabecalho(v){let s=String(v||'').replace(/^\s*-\s*/,'').trim();const p=s.search(/\s+-\s+(?=(?:Ensino|Educa[cç][aã]o|Curso|Modalidade|EJA|Regular|T[eé]cnico))/i);if(p>=0)s=s.slice(0,p);return s.replace(/(?:\s+-\s*)+$/,'').trim();}
function extrairAtosHtml(texto,arquivo){const doc=new DOMParser().parseFromString(texto,'text/html'),rows=[...doc.querySelectorAll('tr')];let contexto=null,ultimo=null,linha=0;const atos=[];for(const tr of rows){const c=[...tr.querySelectorAll(':scope > td')],vals=c.map(x=>x.textContent.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim());if(c.length===2){const n=vals[0].match(/NTE\s*-?\s*(\d{1,2})\s*-\s*(.+)/i);if(n&&vals[1]){contexto={nte_numero:Number(n[1]),municipio:n[2].trim(),escola_nome:nomeEscolaCabecalho(vals[1])};continue;}}if(c.length===9&&upper(vals[0])!=='ATO'&&contexto?.escola_nome){linha++;ultimo={lote_id:'',arquivo_origem:arquivo,linha_origem:linha,...contexto,ato:vals[0]||null,tipo_ato:vals[1]||null,numero_publicacao:vals[2]||null,data_publicacao:dataIsoBr(vals[3]),numero_processo:vals[4]&&vals[4]!=='-/'?vals[4]:null,vigencia_inicio:dataIsoBr(vals[5]),vigencia_fim:dataIsoBr(vals[6]),vigencia_origem:vals[6]?'PLANILHA':'NAO_IDENTIFICADA',situacao_funcional:vals[7]||null,dependencia_adm:vals[8]||null,detalhe:null,endereco_extraido:null,cnpj_extraido:null};atos.push(ultimo);continue;}if(ultimo&&vals.length===1&&/^Detalhe\s*:/i.test(vals[0])){const d=vals[0].replace(/^Detalhe\s*:\s*/i,'').trim(),v=vigenciaDoDetalhe(d,ultimo.vigencia_inicio,ultimo.vigencia_fim),end=d.match(/localizad[ao]\s+(?:na|no)\s+(.+?),\s*no munic[ií]pio/i),cnpj=d.match(/CNPJ\s*(?:n[º°o]\.?\s*)?[:\s]*([\d.\/\-]{14,18})/i);ultimo.detalhe=d||null;ultimo.vigencia_inicio=v.inicio;ultimo.vigencia_fim=v.fim;ultimo.vigencia_origem=v.origem;ultimo.endereco_extraido=end?.[1]?.trim()||null;ultimo.cnpj_extraido=cnpj?.[1]?.trim()||null;}}
  return atos;
}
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

return Object.freeze({dataIsoBr,somarAnosMenosUmDia,vigenciaDoDetalhe,nomeEscolaCabecalho,extrairAtosHtml,segmentarPublicacoesDoe,diagnosticoDoe303,textoPdfPorColunasDoe,carregarOcrDoe,regioesImagemDoe,lerImagemDoe,extrairPaginasPdfDoe});
};

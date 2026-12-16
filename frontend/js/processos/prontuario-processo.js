/* =====================================================================
   SIGEE Enterprise — RC11.3.15
   Prontuário Eletrônico do Processo
   Camada aditiva: não altera regras, transições ou persistência do workflow.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__SIGEE_PRONTUARIO_RC11315__) return;
  window.__SIGEE_PRONTUARIO_RC11315__ = true;

  const ETAPAS = Object.freeze([
    { tipo:'SOLICITACAO', label:'Solicitação' },
    { tipo:'DOCUMENTO_SOLICITADO', label:'Documento Solicitado' },
    { tipo:'PASTA_LOCALIZADA', label:'Pasta Localizada' },
    { tipo:'PASTA_RECEBIDA', label:'Pasta Recebida' },
    { tipo:'DESARQUIVAMENTO', label:'Desarquivamento' },
    { tipo:'ANALISE', label:'Análise' },
    { tipo:'PENDENCIA', label:'Pendência' },
    { tipo:'DIGITACAO', label:'Digitação' },
    { tipo:'CONFERENCIA', label:'Conferência' },
    { tipo:'ASSINATURA', label:'Assinatura' },
    { tipo:'DEFERIDO', label:'Aguardando Retirada' },
    { tipo:'RETIRADO', label:'Retirado' },
    { tipo:'INDEFERIDO', label:'Indeferido' }
  ]);

  const texto = v => v == null ? '' : String(v).trim();
  const normalizar = v => texto(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const escapar = v => texto(v).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'
  }[c]));

  function processos() {
    if (Array.isArray(window.processosDB)) return window.processosDB;
    try { if (Array.isArray(processosDB)) return processosDB; } catch (_) {}
    return [];
  }

  function processo(id) {
    const chave = texto(typeof id === 'object' ? (id?.id ?? id?.processo_id ?? id?.workflow_instance_id ?? id?.codigo_sigee) : id);
    return processos().find(p => [p.id, p.processo_id, p.workflow_instance_id, p.codigo_sigee, p.codigo, p.protocolo]
      .some(v => texto(v) && texto(v) === chave));
  }

  async function resolverProcesso(id) {
    const local = processo(id);
    if (local) return local;

    const c = supabase();
    if (!c) return null;
    const bruto = typeof id === 'object' ? id : { id };
    const candidatos = [
      ['id', bruto?.id ?? bruto?.processo_id],
      ['workflow_instance_id', bruto?.workflow_instance_id],
      ['codigo_sigee', bruto?.codigo_sigee ?? (typeof id === 'string' && !/^\d+$/.test(id) ? id : null)]
    ].filter(([,v]) => v != null && texto(v));

    // Se recebemos apenas um ID numérico, ele é primeiro tratado como processos.id.
    if (!candidatos.length && id != null) candidatos.push(['id', id]);

    for (const [campo, valorBusca] of candidatos) {
      try {
        const { data, error } = await c.from('processos').select('*').eq(campo, valorBusca).limit(1);
        if (error) { console.warn(`[SIGEE RC11.3.15] Falha ao resolver processo por ${campo}:`, error); continue; }
        const achado = Array.isArray(data) ? data[0] : data;
        if (achado) {
          if (!Array.isArray(window.processosDB)) window.processosDB = [];
          if (!window.processosDB.some(x => String(x.id) === String(achado.id))) window.processosDB.push(achado);
          return achado;
        }
      } catch (e) { console.warn(`[SIGEE RC11.3.15] Consulta do processo por ${campo} indisponível:`, e); }
    }
    return null;
  }

  function supabase() {
    try {
      return window.obterSupabaseSIGEE?.()
        || window.criarClienteSupabaseSIGEE?.()
        || window.SIGEE_SUPABASE?.criarCliente?.()
        || null;
    } catch (_) { return null; }
  }

  function valor(p, ...campos) {
    for (const c of campos) if (p && p[c] != null && texto(p[c])) return texto(p[c]);
    return '';
  }

  function estadoTemporal(p) {
    try {
      const resolvedor = window.SIGEE_WORKFLOW_TEMPORAL;
      if (resolvedor && typeof resolvedor.resolve === 'function') return resolvedor.resolve(p || {});
    } catch (e) {
      console.warn('[SIGEE RC10.3.0] Resolvedor temporal indisponível no prontuário:', e);
    }
    return null;
  }

  function etapaAtual(p) {
    const temporal = estadoTemporal(p);
    const etapaPersistida = valor(p, 'etapa_atual', 'etapa', 'fase_atual') || 'Desarquivamento';
    const normalizada = normalizar(etapaPersistida);
    const fluxoExterno = ['DESARQUIVAMENTO', 'REITERACAO', 'REITERACAO URGENTE', 'CONFIRMACAO DOS DADOS', 'PEDIDO DE ATAS SEM PASTA'];
    return temporal && fluxoExterno.some(item => normalizada.includes(item)) ? temporal.name : etapaPersistida;
  }

  function codigo(p) {
    return valor(p, 'codigo_sigee', 'codigo', 'protocolo') || `PROCESSO ${p?.id || ''}`;
  }

  function dataValida(v) {
    if (!v) return null;
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : new Date(v.getTime());
    const t = texto(v);

    // Datas civis sem horário não podem ser interpretadas como UTC,
    // pois isso desloca 00:00 UTC para 21:00 do dia anterior na Bahia.
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);

    m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 0, 0, 0, 0);

    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function temHorarioReal(v) {
    if (!v) return false;
    if (v instanceof Date) return true;
    const t = texto(v);
    return /[T ]\d{2}:\d{2}(?::\d{2})?/.test(t) || /^\d{2}\/\d{2}\/\d{4}[, ]+\d{2}:\d{2}/.test(t);
  }

  function formatarData(v, hora = true) {
    const d = dataValida(v);
    if (!d) return 'Data não informada';
    const mostrarHora = hora && temHorarioReal(v);
    return d.toLocaleString('pt-BR', mostrarHora
      ? { dateStyle:'short', timeStyle:'short' }
      : { dateStyle:'short' });
  }

  function diasEntre(inicio, fim = new Date()) {
    const a = dataValida(inicio);
    const b = dataValida(fim) || new Date();
    if (!a) return 0;
    return Math.max(0, Math.floor((b - a) / 86400000));
  }

  function agoraWorkflow() {
    try {
      const relogio = window.SIGEE_WORKFLOW_CLOCK;
      const valorAtual = relogio && typeof relogio.now === 'function' ? relogio.now() : new Date();
      return dataValida(valorAtual) || new Date();
    } catch (_) {
      return new Date();
    }
  }

  function fechar() {
    prontuarioAbertoId = null;
    document.getElementById('sigee-prontuario-overlay')?.remove();
    document.body.classList.remove('sigee-prontuario-aberto');
  }

  function iconeEvento(ev) {
    const tipo = etapaOperacionalEvento(ev) === 'INDEFERIDO' ? 'INDEFERIDO' : normalizar(ev?.tipo || '');
    const n = normalizar(`${ev.acao || ''} ${ev.etapa || ''}`);
    if (tipo === 'SOLICITACAO') return '📄';
    if (tipo === 'DOCUMENTO_SOLICITADO') return '📧';
    if (tipo === 'PASTA_LOCALIZADA') return '📦';
    if (tipo === 'PASTA_RECEBIDA' || tipo === 'DOCUMENTO_RECEBIDO' || n.includes('PASTA RECEBIDA') || n.includes('DOCUMENTO RECEBIDO')) return '📁';
    if (tipo === 'COMUNICACAO' || n.includes('COMUNIC')) return '✉️';
    if (tipo === 'RETIFICACAO' || n.includes('RETIFIC')) return '🔁';
    if (tipo.includes('REITERACAO') || n.includes('REITER')) return '⏱️';
    if (tipo === 'PENDENCIA' || n.includes('PEND')) return '⚠️';
    if (tipo === 'DIGITACAO' || n.includes('DIGIT')) return '⌨️';
    if (tipo === 'CONFERENCIA' || n.includes('CONFER')) return '✔️';
    if (tipo === 'ASSINATURA' || n.includes('ASSIN')) return '✒️';
    if (tipo === 'DEFERIDO' || tipo === 'RETIRADO') return '🏁';
    if (tipo === 'INDEFERIDO') return '⛔';
    if (tipo === 'ANALISE' || n.includes('ANAL')) return '🔎';
    return '●';
  }

  function classeEvento(ev) {
    const n = normalizar(`${ev.acao || ''} ${ev.etapa || ''}`);
    if (n.includes('INDEFER') || n.includes('VENCID')) return 'critico';
    if (n.includes('PEND') || n.includes('URG')) return 'alerta';
    if (n.includes('DEFER') || n.includes('RETIR') || n.includes('RECEBID')) return 'sucesso';
    if (n.includes('RETIFIC') || n.includes('REITER')) return 'ciclo';
    return 'padrao';
  }

  function dadosEvento(ev) {
    const bruto = ev?.dados || ev?.metadata || ev?.detalhes;
    if (!bruto) return {};
    if (typeof bruto === 'object') return bruto;
    try { return JSON.parse(bruto); } catch (_) { return {}; }
  }


  function jsonSeguro(valorBruto) {
    if (!valorBruto) return null;
    if (typeof valorBruto === 'object') return valorBruto;
    const valorTexto = texto(valorBruto);
    if (!valorTexto || (!valorTexto.startsWith('{') && !valorTexto.startsWith('['))) return null;
    try { return JSON.parse(valorTexto); } catch (_) { return null; }
  }

  function payloadCiencia(ev) {
    const candidatos = [ev?.observacao, ev?.descricao, ev?.detalhes, ev?.dados, ev?.metadata];
    for (const candidato of candidatos) {
      const objeto = jsonSeguro(candidato);
      if (objeto && normalizar(objeto.tipo) === 'CIENCIA_ALERTA_ETAPA_LOGIN') return objeto;
    }
    const d = dadosEvento(ev);
    return normalizar(d?.tipo) === 'CIENCIA_ALERTA_ETAPA_LOGIN' ? d : null;
  }

  function etapaPayloadCiencia(payload, ev) {
    const processos = Array.isArray(payload?.processos) ? payload.processos : [];
    const processoId = texto(ev?.processo_id || ev?.processoId);
    const correspondente = processos.find(item => texto(item?.processo_id) === processoId);
    return correspondente?.etapa || ev?.etapa || processos[0]?.etapa || 'Etapa com prazo vencido';
  }

  function descricaoCiencia(payload, ev) {
    const quantidade = Number(payload?.quantidade || (Array.isArray(payload?.processos) ? payload.processos.length : 0));
    const etapa = etapaPayloadCiencia(payload, ev);
    const sufixo = quantidade > 1 ? ` O alerta consolidado contemplou ${quantidade} processos.` : '';
    return `Ciência confirmada no login para a etapa ${etapa}. O processo permanece nessa etapa até a execução da ação correspondente.${sufixo}`;
  }

  function tituloEvento(ev) {
    if (etapaOperacionalEvento(ev) === 'INDEFERIDO') return 'Indeferimento';
    const codigo = normalizar(ev?.acao || ev?.evento || '');
    const titulos = {
      PASTA_RECEBIDA: 'Pasta Recebida',
      DOCUMENTO_RECEBIDO: 'Pasta Recebida',
      RETIFICAR_DADOS: 'Retificação de Dados',
      SEND_REITERACAO: 'Reiteração',
      SEND_REITERACAO_URGENTE: 'Reiteração com Urgência',
      CONFIRMAR_DADOS: 'Confirmação dos Dados da Busca',
      PEDIDO_ATAS_DESARQUIVAMENTO: 'Pedido de Atas sem Pasta'
    };
    return titulos[codigo] || ev.acao || ev.titulo || ev.etapa || 'Movimentação processual';
  }

  function descricaoEvento(ev) {
    const codigo = normalizar(ev?.acao || ev?.evento || '');
    const ciencia = payloadCiencia(ev);
    if (ciencia) return descricaoCiencia(ciencia, ev);
    const d = dadosEvento(ev);
    if (codigo === 'PASTA_RECEBIDA' || codigo === 'DOCUMENTO_RECEBIDO' || /PASTA RECEBIDA|RECEBIMENTO DA PASTA|DOCUMENTO RECEBIDO/.test(codigo)) {
      const tipo = d.tipo_arquivo || ev.documento || ev.tipo_arquivo;
      const local = d.local_arquivo || d.local || ev.localArquivo || ev.local_arquivo;
      const complemento = [tipo ? `Tipo: ${tipo}.` : '', local ? `Local: ${local}.` : ''].filter(Boolean).join(' ');
      return ev.observacao || `Recebimento da pasta registrado${complemento ? `. ${complemento}` : '.'}`;
    }
    if (codigo === 'RETIFICAR_DADOS') {
      const novo = d.novo_ciclo || ev.novo_ciclo;
      const numero = Math.max(1, Number(novo || cicloEvento(ev) || 2) - 1);
      return ev.observacao || `Retificação ${String(numero).padStart(2, '0')} executada. O prazo do Desarquivamento foi reiniciado por 30 dias.`;
    }
    if (codigo === 'SEND_REITERACAO') return ev.observacao || 'Reiteração registrada, mantendo a contagem contínua do Desarquivamento.';
    if (codigo === 'SEND_REITERACAO_URGENTE') return ev.observacao || 'Reiteração com urgência registrada, mantendo a contagem contínua do Desarquivamento.';
    if (codigo === 'CONFIRMAR_DADOS') return ev.observacao || 'Confirmação dos dados da busca solicitada ao requerente.';
    if (codigo === 'PEDIDO_ATAS_DESARQUIVAMENTO') return ev.observacao || 'Pedido de Atas sem Pasta registrado. Processo encaminhado para Análise no contexto do Desarquivamento.';
    return ev.observacao || ev.descricao || ev.resumo || 'Movimentação registrada no processo.';
  }



  const ACOES_DESARQUIVAMENTO = Object.freeze([
    'SEND_REITERACAO', 'SEND_REITERACAO_URGENTE', 'CONFIRMAR_DADOS',
    'PEDIDO_ATAS_DESARQUIVAMENTO', 'RETIFICAR_DADOS', 'PASTA_RECEBIDA',
    'DOCUMENTO_RECEBIDO', 'CIENCIA_ALERTA_ETAPA_LOGIN'
  ]);

  function codigoAcao(ev) {
    const ciencia = payloadCiencia(ev);
    if (ciencia) return 'CIENCIA_ALERTA_ETAPA_LOGIN';
    return normalizar(ev?.acao || ev?.evento || ev?.tipo || '').replace(/\s+/g, '_');
  }

  function cicloEvento(ev) {
    const ciencia = payloadCiencia(ev);
    if (ciencia && Array.isArray(ciencia.processos)) {
      const processoId = texto(ev?.processo_id || ev?.processoId);
      const item = ciencia.processos.find(x => texto(x?.processo_id) === processoId) || ciencia.processos[0];
      if (item?.ciclo != null) return Number(item.ciclo) || 1;
    }
    const d = dadosEvento(ev);
    return Number(ev?.workflow_ciclo || ev?.ciclo || ev?.novo_ciclo || d?.workflow_ciclo || d?.ciclo || d?.novo_ciclo || 1) || 1;
  }

  function etapaOperacionalEvento(ev) {
    const acao = codigoAcao(ev);
    const etapa = normalizar(ev?.etapa || ev?.etapa_atual || '');
    const acaoTexto = normalizar(ev?.acao || ev?.evento || ev?.titulo || '');
    const base = normalizar(`${ev?.etapa || ''} ${ev?.acao || ''} ${ev?.evento || ''} ${ev?.tipo || ''} ${ev?.observacao || ''}`);

    // RC11.3.15 — separação semântica definitiva:
    // "Aguardando Retirada" é uma etapa em andamento após deferimento;
    // "Retirado" só existe após evidência efetiva de retirada/entrega.
    // A etapa persistida prevalece sobre palavras soltas do texto do evento.
    if (etapa === 'INDEFERIDO') return 'INDEFERIDO';
    if (/^(AGUARDANDO RETIRADA|DEFERIDO)$/.test(etapa)) return 'DEFERIDO';
    if (/^RETIRADO$/.test(etapa)) return 'RETIRADO';

    if (ACOES_DESARQUIVAMENTO.includes(acao)
      || /REITER|CONFIRMACAO DOS DADOS|PEDIDO DE ATAS|RETIFIC|DESARQUIV/.test(base)
      || payloadCiencia(ev)) return 'DESARQUIVAMENTO';
    if (/DOCUMENTO SOLICITADO/.test(base)) return 'DOCUMENTO_SOLICITADO';
    if (/PASTA LOCALIZADA/.test(base)) return 'PASTA_LOCALIZADA';
    if (/PASTA RECEBIDA|DOCUMENTO RECEBIDO/.test(base)) return 'PASTA_RECEBIDA';
    if (/SOLICIT/.test(base)) return 'SOLICITACAO';
    if (/ANALISE/.test(base)) return 'ANALISE';
    if (/PENDENCIA/.test(base)) return 'PENDENCIA';
    if (/DIGITACAO/.test(base)) return 'DIGITACAO';
    if (/CONFERENCIA/.test(base)) return 'CONFERENCIA';
    if (/ASSINATURA/.test(base)) return 'ASSINATURA';
    if (/INDEFER/.test(base)) return 'INDEFERIDO';
    if (/DEFERID|AGUARDANDO RETIRADA|DISPONIVEL PARA RETIRADA/.test(base)) return 'DEFERIDO';
    if (/DOCUMENTO RETIRADO|RETIRADA (PELO|POR|REGISTRADA|CONCLUIDA)|CONCLUIR RETIRADA|^RETIRADO$/.test(acaoTexto)
      || /DOCUMENTO RETIRADO|RETIRADA (PELO|POR|REGISTRADA|CONCLUIDA)/.test(base)) return 'RETIRADO';
    return 'OUTROS';
  }

  function naturezaEvento(ev) {
    if (payloadCiencia(ev)) return 'CIENCIA';
    const acao = codigoAcao(ev);
    if (['SEND_REITERACAO','SEND_REITERACAO_URGENTE','CONFIRMAR_DADOS','PEDIDO_ATAS_DESARQUIVAMENTO','RETIFICAR_DADOS','PASTA_RECEBIDA','DOCUMENTO_RECEBIDO'].includes(acao)) return 'ACAO_EXECUTADA';
    const origem = normalizar(Array.isArray(ev?.fontes) ? ev.fontes.join(' ') : ev?.origem || '');
    if (origem.includes('SIGEE_WORKFLOW_ACOES_EXECUTADAS')) return 'ACAO_EXECUTADA';
    return 'REGISTRO';
  }

  function chaveSemanticaEvento(ev) {
    const data = dataValida(ev?.created_at || ev?.data || ev?.data_hora);
    const minuto = data ? data.toISOString().slice(0,16) : '';
    return [etapaOperacionalEvento(ev), cicloEvento(ev), codigoAcao(ev), minuto,
      normalizar(ev?.usuario_nome || ev?.responsavel || ev?.executado_por || ''), texto(ev?.observacao || ev?.descricao || ev?.detalhes)].join('|');
  }

  function deduplicarEventos(eventos) {
    const mapa = new Map();
    eventos.forEach(ev => {
      const chave = chaveSemanticaEvento(ev);
      const atual = mapa.get(chave);
      if (!atual) {
        mapa.set(chave, { ...ev, totalRegistrosAgrupados: ev.totalRegistrosAgrupados || 1 });
        return;
      }
      const fontes = new Set([...(Array.isArray(atual.fontes) ? atual.fontes : [atual.origem]), ...(Array.isArray(ev.fontes) ? ev.fontes : [ev.origem])].filter(Boolean));
      atual.fontes = [...fontes];
      atual.registrosAgrupados = [...(atual.registrosAgrupados || [atual.bruto || atual]), ...(ev.registrosAgrupados || [ev.bruto || ev])];
      atual.totalRegistrosAgrupados = Number(atual.totalRegistrosAgrupados || 1) + Number(ev.totalRegistrosAgrupados || 1);
      if (!atual.observacao && ev.observacao) atual.observacao = ev.observacao;
    });
    return [...mapa.values()].sort((a,b) => (dataValida(a.created_at || a.data || a.data_hora)?.getTime() || 0) - (dataValida(b.created_at || b.data || b.data_hora)?.getTime() || 0));
  }

  function dataEvento(ev) {
    return ev?.created_at || ev?.data || ev?.data_hora || ev?.executado_em || null;
  }

  function responsavelEvento(ev) {
    return texto(ev?.tecnico_responsavel || ev?.responsavel_etapa || ev?.executado_por_nome || ev?.usuario_nome || ev?.responsavel || ev?.executado_por);
  }

  // RC10.8.43 — autoridade histórica do responsável.
  // Eventos reconstruídos pela migração nunca podem herdar o usuário atual do processo
  // quando a planilha não informa um responsável para aquela etapa.
  function eventoMigrado(ev) {
    if (!ev) return false;
    return Boolean(
      ev.processo_migrado === true ||
      ev.historico_reconstruido === true ||
      normalizar(ev.origem).includes('MIGRA') ||
      normalizar(ev.origem_registro).includes('MIGRA')
    );
  }

  function processoMigrado(p) {
    if (!p) return false;
    return Boolean(
      p.processo_migrado === true ||
      normalizar(p.origem_registro).includes('MIGRA') ||
      normalizar(p.selo_origem).includes('MIGRA') ||
      normalizar(p.migration_key)
    );
  }

  function responsavelDoGrupo(grupo, p) {
    const eventos = Array.isArray(grupo?.eventos) ? grupo.eventos : [];
    const responsavelExplicito = eventos.map(responsavelEvento).find(Boolean);
    if (responsavelExplicito) return responsavelExplicito;

    // Se a etapa nasceu exclusivamente da reconstrução histórica e não há nome
    // no evento, não usa tecnico_responsavel/responsavel do processo como fallback.
    // Isso evita que o executor da importação (ex.: Master) seja mostrado como técnico.
    const historicoSemAutor = processoMigrado(p) && eventos.length > 0 && eventos.every(eventoMigrado);
    if (historicoSemAutor) return 'Migração Histórica';

    return (p ? responsavelPersistidoPorEtapa(p, grupo?.etapaTipo) : '') ||
      (processoMigrado(p) ? 'Migração Histórica' : 'Não identificado');
  }

  function responsavelPersistidoPorEtapa(p, etapaTipo) {
    const campos = {
      SOLICITACAO:['criado_por_nome','criado_por','usuario_lancamento_nome','responsavel'],
      DOCUMENTO_SOLICITADO:['responsavel','tecnico_responsavel'],
      PASTA_LOCALIZADA:['responsavel','tecnico_responsavel'],
      PASTA_RECEBIDA:['responsavel','tecnico_responsavel'],
      DESARQUIVAMENTO:['tecnico_responsavel','responsavel','usuario_responsavel'],
      ANALISE:['analista_nome','analista','responsavel'],
      PENDENCIA:['analista_nome','analista','responsavel'],
      DIGITACAO:['digitador_nome','digitador','responsavel'],
      CONFERENCIA:['conferente_nome','conferente','responsavel'],
      ASSINATURA:['responsavel_assinatura','responsavel'],
      DEFERIDO:['responsavel','tecnico_responsavel'],
      RETIRADO:['responsavel','tecnico_responsavel']
    };
    return valor(p, ...(campos[etapaTipo] || ['tecnico_responsavel','responsavel','usuario_responsavel']));
  }

  function agruparEventosPorEtapa(eventos, p = null) {
    const limpos = deduplicarEventos(eventos);
    const grupos = new Map();
    limpos.forEach(ev => {
      const etapaTipo = etapaOperacionalEvento(ev);
      const ciclo = etapaTipo === 'DESARQUIVAMENTO' ? cicloEvento(ev) : 1;
      const chave = `${etapaTipo}|1`; // Desarquivamento permanece em um único cartão contínuo.
      if (!grupos.has(chave)) grupos.set(chave, { etapaTipo, ciclo, eventos: [] });
      grupos.get(chave).eventos.push(ev);
    });

    const atual = p ? tipoEtapaAtual(p) : '';
    if (atual) {
      const cicloAtual = atual === 'DESARQUIVAMENTO' ? Number(p?.workflow_ciclo || p?.ciclo || 1) : 1;
      const chaveAtual = `${atual}|1`;
      if (!grupos.has(chaveAtual)) grupos.set(chaveAtual, { etapaTipo:atual, ciclo:cicloAtual, eventos:[], atual:true });
      else grupos.get(chaveAtual).atual = true;
    }

    const ordem = new Map(ETAPAS.map((e,i) => [e.tipo, i]));
    const lista = [...grupos.values()].sort((a,b) => (ordem.get(a.etapaTipo) ?? 99) - (ordem.get(b.etapaTipo) ?? 99) || a.ciclo - b.ciclo);

    const criada = p ? (valor(p,'created_at','criado_em','data_solicitacao','data_abertura') || null) : null;
    let limiteAnterior = dataValida(criada);
    lista.forEach((grupo, i) => {
      grupo.eventos.sort((a,b) => (dataValida(dataEvento(a))?.getTime() || 0) - (dataValida(dataEvento(b))?.getTime() || 0));
      const eventoInicio = grupo.eventos.find(ev => normalizar(ev?.acao) === 'ETAPA INICIADA' || normalizar(dadosEvento(ev)?.tipo_evento) === 'ETAPA INICIADA');
      const primeiraReal = grupo.eventos.map(dataEvento).find(v => dataValida(v));
      let enviado = (eventoInicio && dataEvento(eventoInicio)) || primeiraReal || null;

      if (grupo.etapaTipo === 'SOLICITACAO' && criada) enviado = criada;
      if (!enviado && grupo.atual && p) enviado = valor(p,'data_etapa_atual','updated_at') || criada;

      let dtEnvio = dataValida(enviado);
      if (limiteAnterior && (!dtEnvio || dtEnvio < limiteAnterior)) {
        enviado = limiteAnterior.toISOString();
        dtEnvio = new Date(limiteAnterior);
      }
      grupo.enviadoEm = enviado;
      grupo.responsavel = responsavelDoGrupo(grupo, p);
      grupo.atual = grupo.atual || grupo.etapaTipo === atual;
      grupo.situacao = grupo.etapaTipo === 'INDEFERIDO' ? 'Encerrado' : grupo.atual ? 'Em andamento' : 'Concluída';
      limiteAnterior = dtEnvio || limiteAnterior;
    });

    // A conclusão explícita persistida é a autoridade. Para registros antigos,
    // utiliza-se a entrada cronologicamente validada na próxima etapa.
    lista.forEach((grupo, i) => {
      const proxima = lista[i + 1];
      const eventoConclusao = grupo.eventos.find(ev => normalizar(ev?.acao) === 'ETAPA CONCLUIDA' || normalizar(dadosEvento(ev)?.tipo_evento) === 'ETAPA CONCLUIDA');
      if (grupo.etapaTipo === 'INDEFERIDO') grupo.concluidoEm = valor(p,'finalizado_em','data_etapa_atual') || grupo.enviadoEm;
      else if (grupo.atual) grupo.concluidoEm = null;
      else if (eventoConclusao && dataEvento(eventoConclusao)) grupo.concluidoEm = dataEvento(eventoConclusao);
      else if (proxima?.enviadoEm) grupo.concluidoEm = proxima.enviadoEm;
      else {
        const ultimo = grupo.eventos.length ? dataEvento(grupo.eventos[grupo.eventos.length - 1]) : null;
        const du = dataValida(ultimo), de = dataValida(grupo.enviadoEm);
        grupo.concluidoEm = du && de && du >= de ? ultimo : grupo.enviadoEm;
      }
      const dc = dataValida(grupo.concluidoEm), de = dataValida(grupo.enviadoEm);
      if (dc && de && dc < de) grupo.concluidoEm = null;
      const fimDuracao = dataValida(grupo.concluidoEm) || (grupo.atual ? agoraWorkflow() : null);
      grupo.diasNaEtapa = de && fimDuracao ? diasEntre(de, fimDuracao) : 0;
    });
    return lista;
  }

  function rotuloEtapaGrupo(grupo) {
    const base = ETAPAS.find(e => e.tipo === grupo.etapaTipo)?.label || 'Outros registros';
    return base;
  }

  function tituloAcaoInterna(ev) {
    if (payloadCiencia(ev)) return `Ciência de vencimento — ${etapaPayloadCiencia(payloadCiencia(ev), ev)}`;
    return tituloEvento(ev);
  }

  function badgeNatureza(ev) {
    const natureza = naturezaEvento(ev);
    const rotulos = { CIENCIA:'Ciência institucional', ACAO_EXECUTADA:'Ação executada', REGISTRO:'Registro auditável' };
    return `<span class="sigee-pep-badge-natureza ${natureza.toLowerCase()}">${rotulos[natureza]}</span>`;
  }

  function detalhesEvento(ev) {
    const data = ev.created_at || ev.data || ev.data_hora;
    const ciencia = payloadCiencia(ev);
    const d = dadosEvento(ev);
    const fontes = Array.isArray(ev.fontes) ? ev.fontes.join(', ') : ev.origem;

    if (ciencia) {
      const quantidade = Number(ciencia.quantidade || (Array.isArray(ciencia.processos) ? ciencia.processos.length : 0));
      const camposCiencia = [
        ['Evento', 'Ciência de alerta institucional'],
        ['Data e hora', formatarData(data || ciencia.confirmado_em)],
        ['Responsável', ev.usuario_nome || ev.responsavel || ev.executado_por || 'Não identificado'],
        ['Perfil', ev.usuario_perfil || ev.perfil],
        ['Etapa', etapaPayloadCiencia(ciencia, ev)],
        ['Quantidade de processos', quantidade || 1],
        ['Retificação vigente', (() => { const c = Array.isArray(ciencia.processos) ? (ciencia.processos.find(item => texto(item?.processo_id) === texto(ev?.processo_id || ev?.processoId))?.ciclo || ciencia.processos[0]?.ciclo) : null; return Number(c) > 1 ? `Retificação ${String(Number(c)-1).padStart(2,'0')}` : 'Sem retificação'; })()],
        ['Origem auditável', fontes],
        ['Logs consolidados', ev.totalRegistrosAgrupados > 1 ? `${ev.totalRegistrosAgrupados} registros equivalentes` : '1 registro'],
        ['Sessão', ev.sessaoId || ev.sessao_id],
        ['Observação', descricaoCiencia(ciencia, ev)]
      ].filter(([,v]) => texto(v));
      return camposCiencia.map(([k,v]) => `<div><span>${k}</span><strong>${escapar(v)}</strong></div>`).join('');
    }

    const observacaoBruta = ev.observacao || ev.descricao || ev.detalhes;
    const observacaoExibivel = jsonSeguro(observacaoBruta) ? '' : observacaoBruta;
    const campos = [
      ['Evento', tituloEvento(ev)],
      ['Data e hora', formatarData(data)],
      ['Responsável', ev.usuario_nome || ev.responsavel || ev.executado_por || 'Não identificado'],
      ['Perfil', ev.usuario_perfil || ev.perfil],
      ['Etapa', ev.etapa],
      ['Prazo', ev.prazoFinal ? formatarData(ev.prazoFinal, false) : (ev.prazoDias ? `${ev.prazoDias} dias` : '')],
      ['E-mail / modelo', ev.mensagemCodigo || ev.mensagem_codigo || ev.mensagem],
      ['Tipo do documento', ev.documento || ev.tipo_arquivo || ev.arquivo],
      ['Local do arquivo', ev.localArquivo || ev.local_arquivo || d.local_arquivo || d.local],
      ['Origem auditável', fontes],
      ['Logs consolidados', ev.totalRegistrosAgrupados > 1 ? `${ev.totalRegistrosAgrupados} registros equivalentes` : '1 registro'],
      ['Sessão', ev.sessaoId || ev.sessao_id],
      ['Observação', observacaoExibivel]
    ].filter(([,v]) => texto(v));

    const conhecidos = new Set(['id','created_at','data','data_hora','acao','evento','titulo','etapa','observacao','descricao','detalhes','tipo','processos']);
    const extras = d && typeof d === 'object'
      ? Object.entries(d).filter(([k,v]) => !conhecidos.has(k) && v != null && typeof v !== 'object')
          .slice(0, 12)
          .map(([k,v]) => `<div><span>${escapar(k.replaceAll('_',' '))}</span><strong>${escapar(v)}</strong></div>`).join('')
      : '';
    return campos.map(([k,v]) => `<div><span>${k}</span><strong>${escapar(v)}</strong></div>`).join('') + extras;
  }

  function comTimeoutProntuario(promise, ms, rotulo) {
    let timer = null;
    return Promise.race([
      Promise.resolve(promise).finally(() => { if (timer) clearTimeout(timer); }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${rotulo || 'Operação'} excedeu ${ms} ms`)), ms);
      })
    ]);
  }

  async function carregarEventos(p) {
    try {
      if (window.SIGEE6?.timeline?.carregar) {
        const timeline = await comTimeoutProntuario(window.SIGEE6.timeline.carregar(p.id, p), 7000, 'Timeline Enterprise');
        return {
          processo: timeline?.processo || p,
          eventos: Array.isArray(timeline?.eventos) ? timeline.eventos : [],
          marcos: timeline?.marcos || { pastaRecebida:false, documentoRecebido:false },
          origem: 'SIGEE6.timeline'
        };
      }
    } catch (e) {
      console.warn('[SIGEE RC6.1.5] Timeline Enterprise indisponível; aplicando leitura compatível:', e);
    }

    const eventos = [];
    const cliente = supabase();
    if (cliente && p?.id != null) {
      try {
        const { data, error } = await comTimeoutProntuario(cliente
          .from('historico_processos')
          .select('id,processo_id,codigo_sigee,created_at,acao,etapa,usuario_nome,usuario_email,usuario_perfil,nte,observacao,detalhes,dados')
          .eq('processo_id', p.id)
          .order('created_at', { ascending: true }), 7000, 'Consulta do histórico');
        if (!error && Array.isArray(data)) eventos.push(...data);
      } catch (e) {
        console.warn('[SIGEE Prontuário] histórico_processos indisponível:', e);
      }
    }

    if (!eventos.length) {
      const criada = valor(p, 'created_at', 'criado_em', 'data_solicitacao', 'data_abertura');
      eventos.push({
        created_at: criada || new Date().toISOString(),
        acao: 'Solicitação criada',
        etapa: 'Solicitação',
        usuario_nome: valor(p, 'criado_por', 'responsavel') || 'Sistema SIGEE',
        observacao: 'Registro inicial do processo.'
      });
    }

    const pastaRecebida = eventos.some(ev => /PASTA (FISICA )?RECEBIDA|RECEBIMENTO (DA|DE) PASTA|ACERVO (FISICO )?RECEBIDO/i.test(`${ev.acao || ''} ${ev.etapa || ''} ${ev.observacao || ''} ${ev.detalhes || ''}`));
    return { eventos, marcos:{ pastaRecebida, documentoRecebido:eventos.some(ev => /DOCUMENTO RECEBIDO/i.test(`${ev.acao || ''} ${ev.etapa || ''}`)) }, origem:'compatibilidade' };
  }

  function tipoEtapaAtual(p) {
    const atual = normalizar(etapaAtual(p));
    const mapa = {
      'SOLICITACAO':'SOLICITACAO', 'DOCUMENTO SOLICITADO':'DOCUMENTO_SOLICITADO',
      'PASTA LOCALIZADA':'PASTA_LOCALIZADA', 'PASTA RECEBIDA':'PASTA_RECEBIDA',
      'DOCUMENTO RECEBIDO':'PASTA_RECEBIDA', 'DESARQUIVAMENTO':'DESARQUIVAMENTO',
      'REITERACAO':'DESARQUIVAMENTO', 'REITERACAO URGENTE':'DESARQUIVAMENTO',
      'CONFIRMACAO DOS DADOS':'DESARQUIVAMENTO', 'PEDIDO DE ATAS SEM PASTA':'DESARQUIVAMENTO',
      'ANALISE':'ANALISE', 'PENDENCIA':'PENDENCIA', 'DIGITACAO':'DIGITACAO',
      'CONFERENCIA':'CONFERENCIA', 'ASSINATURA':'ASSINATURA',
      'INDEFERIDO':'INDEFERIDO', 'DEFERIDO':'DEFERIDO', 'AGUARDANDO RETIRADA':'DEFERIDO', 'RETIRADO':'RETIRADO'
    };
    return mapa[atual] || ETAPAS.find(e => atual.includes(normalizar(e.label)))?.tipo || '';
  }

  function workflowHTML(p, eventos = [], marcos = {}) {
    const executados = new Set(eventos.map(etapaOperacionalEvento));
    const atual = tipoEtapaAtual(p);
    return ETAPAS.filter(e => executados.has(e.tipo) || e.tipo === atual).map((etapa, i) => {
      const concluida = executados.has(etapa.tipo);
      const ehAtual = etapa.tipo === atual;
      let classe = etapa.tipo === 'INDEFERIDO' ? 'indeferido' : concluida ? 'concluida' : ehAtual ? 'atual' : 'futura';
      if (etapa.tipo === 'PASTA_RECEBIDA' && !concluida) classe += ' pendente-registro marco-pasta';
      if (etapa.tipo === 'PASTA_RECEBIDA' && concluida) classe += ' marco-pasta';
      const simbolo = etapa.tipo === 'INDEFERIDO' ? '×' : concluida ? '✓' : ehAtual ? '●' : i + 1;
      const titulo = concluida ? 'Evento confirmado pela Timeline' : ehAtual ? 'Etapa atual do processo' : 'Evento não localizado na Timeline';
      return `<div class="sigee-pep-etapa ${classe}" title="${titulo}">
        <span>${simbolo}</span><small>${escapar(etapa.label)}</small>
      </div>`;
    }).join('');
  }

  function listaFlexivel(v) {
    if (Array.isArray(v)) return v.map(texto).filter(Boolean);
    if (v == null) return [];
    if (typeof v === 'string') {
      const t = texto(v);
      if (!t) return [];
      try {
        const j = JSON.parse(t);
        if (Array.isArray(j)) return j.map(texto).filter(Boolean);
      } catch (_) {}
      return t.split(/\s*[;|]\s*/).map(texto).filter(Boolean);
    }
    return [texto(v)].filter(Boolean);
  }

  function dadosPendenciaDoEvento(ev) {
    const d = dadosEvento(ev) || {};
    const aluno = listaFlexivel(d.aluno || d.pendencia_aluno_itens || d.itens_aluno);
    const instituicao = listaFlexivel(d.instituicao || d.pendencia_instituicao_itens || d.itens_instituicao);
    const compAluno = texto(d.pendencia_aluno_complemento || d.complemento_aluno || '');
    const compInst = texto(d.pendencia_instituicao_complemento || d.complemento_instituicao || '');
    const recebidos = listaFlexivel(d.itens_recebidos || d.recebidos);
    const resolvida = d.pendencia_resolvida === true || normalizar(ev?.acao || '').includes('PENDENCIA RESOLVIDA');
    return { aluno, instituicao, compAluno, compInst, recebidos, resolvida };
  }

  function consolidarPendencia(p, eventos = []) {
    const pendEventos = (Array.isArray(eventos) ? eventos : []).filter(ev => etapaOperacionalEvento(ev) === 'PENDENCIA');
    const aluno = new Set(listaFlexivel(p?.pendencia_aluno_itens));
    const instituicao = new Set(listaFlexivel(p?.pendencia_instituicao_itens));
    const recebidos = new Set();
    let compAluno = texto(p?.pendencia_aluno_complemento || '');
    let compInst = texto(p?.pendencia_instituicao_complemento || '');
    let houveDetalheHistorico = false;
    let resolvidaHistorico = false;

    pendEventos.forEach(ev => {
      const d = dadosPendenciaDoEvento(ev);
      d.aluno.forEach(x => aluno.add(x));
      d.instituicao.forEach(x => instituicao.add(x));
      d.recebidos.forEach(x => recebidos.add(x));
      if (!compAluno && d.compAluno) compAluno = d.compAluno;
      if (!compInst && d.compInst) compInst = d.compInst;
      if (d.aluno.length || d.instituicao.length || d.compAluno || d.compInst || d.recebidos.length) houveDetalheHistorico = true;
      if (d.resolvida) resolvidaHistorico = true;
    });

    const emPendencia = tipoEtapaAtual(p) === 'PENDENCIA' || p?.pendencia_aberta === true;
    const possui = aluno.size || instituicao.size || compAluno || compInst || recebidos.size || pendEventos.length;
    return {
      possui: Boolean(possui), emPendencia,
      status: emPendencia ? 'Em aberto' : (resolvidaHistorico ? 'Resolvida' : 'Histórico registrado'),
      aluno:[...aluno], instituicao:[...instituicao], recebidos:[...recebidos],
      compAluno, compInst, houveDetalheHistorico, pendEventos
    };
  }

  function pendenciaDetalheHTML(p, eventos = []) {
    const d = consolidarPendencia(p, eventos);
    if (!d.possui) return '';
    const itens = arr => arr.length ? `<ul>${arr.map(x => `<li>${escapar(x)}</li>`).join('')}</ul>` : '<span class="sigee-pep-nao-informado">Nenhum item informado.</span>';
    const semDetalhe = !d.aluno.length && !d.instituicao.length && !d.compAluno && !d.compInst;
    return `<section class="sigee-pep-pendencia-detalhe ${d.emPendencia ? 'aberta' : 'historica'}">
      <div class="sigee-pep-pendencia-titulo"><div><span>DETALHAMENTO DA PENDÊNCIA</span><strong>${escapar(d.status)}</strong></div>${d.emPendencia ? '<b>Prazo suspenso</b>' : ''}</div>
      ${semDetalhe ? '<p class="sigee-pep-pendencia-alerta">Pendência registrada sem detalhamento estruturado. Consulte os registros auditáveis abaixo para a descrição histórica disponível.</p>' : ''}
      <div class="sigee-pep-pendencia-grade">
        <div><span>Pendências do aluno/requerente</span>${itens(d.aluno)}</div>
        <div><span>Pendências da instituição</span>${itens(d.instituicao)}</div>
        ${d.compAluno ? `<div><span>Complemento — aluno</span><p>${escapar(d.compAluno)}</p></div>` : ''}
        ${d.compInst ? `<div><span>Complemento — instituição</span><p>${escapar(d.compInst)}</p></div>` : ''}
        ${d.recebidos.length ? `<div><span>Itens já recebidos</span>${itens(d.recebidos)}</div>` : ''}
      </div>
    </section>`;
  }

  function estadoRecebimentoPasta(p, eventos = [], marcos = {}) {
    if (marcos?.pastaRecebida) return {
      classe:'registrado', titulo:'✓ Pasta recebida',
      descricao:'Há evidência auditável de recebimento da pasta na cronologia oficial.'
    };
    const textoEventos = normalizar((eventos || []).map(ev => `${ev?.acao || ''} ${ev?.evento || ''} ${ev?.etapa || ''} ${ev?.observacao || ''} ${ev?.detalhes || ''}`).join(' | '));
    const semPastaPorAtas = /PEDIDO DE ATAS|PEDIDO_ATAS_DESARQUIVAMENTO|ATAS SEM PASTA/.test(textoEventos);
    const atual = tipoEtapaAtual(p);
    const ordem = ['SOLICITACAO','DOCUMENTO_SOLICITADO','PASTA_LOCALIZADA','PASTA_RECEBIDA','DESARQUIVAMENTO','ANALISE','PENDENCIA','DIGITACAO','CONFERENCIA','ASSINATURA','DEFERIDO','RETIRADO'];
    const avancou = ordem.indexOf(atual) > ordem.indexOf('DESARQUIVAMENTO');
    if (semPastaPorAtas && avancou) return {
      classe:'fluxo-sem-pasta', titulo:'Fluxo avançou sem pasta',
      descricao:'O processo avançou por rota auditável de solicitação de atas/regularização sem recebimento da pasta física.'
    };
    if (avancou) return {
      classe:'superado-sem-evidencia', titulo:'Desarquivamento superado',
      descricao:'O processo já avançou além do Desarquivamento, porém o evento específico de recebimento da pasta não foi localizado. O relatório não presume recebimento sem evidência explícita.'
    };
    return {
      classe:'nao-registrado', titulo:'Aguardando registro',
      descricao:'Nenhum recebimento da pasta foi localizado nas fontes consultadas.'
    };
  }

  function mensagensHTML(eventos, p, decisao = false) {
    const linhas = [];
    const vistos = new Set();
    function incluir(v, ev, rotulo) {
      if (typeof v !== 'string' || !v.trim() || jsonSeguro(v)) return;
      const msg = v.trim();
      if (/^(Processo recebido na etapa|Etapa .+ concluída e processo encaminhado|Registro inicial do processo)/i.test(msg)) return;
      if (vistos.has(msg)) return;
      vistos.add(msg);
      linhas.push(`<div class="sigee-pep-mensagem"><small>${escapar(rotulo)}${ev ? ' • '+escapar(responsavelEvento(ev))+' • '+escapar(formatarData(dataEvento(ev))) : ''}</small><div>${escapar(msg)}</div></div>`);
    }
    if (decisao) {
      incluir(p?.motivo_indeferimento, null, 'Motivo registrado');
      incluir(p?.justificativa_indeferimento, null, 'Justificativa registrada');
      incluir(p?.processo_sei_indeferimento, null, 'Processo SEI');
    }
    eventos.forEach(ev => {
      const registros = [ev, ev.bruto, ...(ev.registrosAgrupados || [])].filter(Boolean);
      registros.forEach(reg => {
        const d = dadosEvento(reg);
        [reg.observacao, reg.mensagem, reg.descricao, reg.detalhes, d.justificativa, d.observacao, typeof d.mensagem === 'string' ? d.mensagem : d.mensagem?.texto].forEach(v => incluir(v, ev, 'Registro da etapa'));
      });
    });
    return linhas.join('') || '<p class="sigee-pep-sem-mensagem">Nenhuma mensagem complementar localizada.</p>';
  }

  function duracaoEtapa(grupo) {
    const a = dataValida(grupo.enviadoEm), b = dataValida(grupo.concluidoEm) || (grupo.atual ? agoraWorkflow() : null);
    if (!a || !b) return 'Não informada';
    const m = Math.max(0, Math.floor((b-a)/60000));
    return m >= 1440 ? `${Math.floor(m/1440)} dias` : m >= 60 ? `${Math.floor(m/60)}h ${m%60}min` : `${m} min`;
  }

  function timelineHTML(eventos, p) {
    const grupos = agruparEventosPorEtapa(eventos, p);
    return grupos.map((grupo, gi) => {
      const ultimo = grupo.eventos[grupo.eventos.length - 1] || {};
      const executadas = grupo.eventos.filter(ev => naturezaEvento(ev) === 'ACAO_EXECUTADA').length;
      const ciencias = grupo.eventos.filter(ev => naturezaEvento(ev) === 'CIENCIA').length;
      return `
      <article class="sigee-pep-evento sigee-pep-grupo-etapa ${grupo.etapaTipo === 'DESARQUIVAMENTO' ? 'ciclo' : classeEvento(ultimo)}">
        <div class="sigee-pep-marcador">${grupo.etapaTipo === 'DESARQUIVAMENTO' ? '🗂️' : iconeEvento(ultimo)}</div>
        <div class="sigee-pep-evento-card">
          <header>
            <div>
              <time>${escapar(formatarData(grupo.enviadoEm))}</time>
              <h3>${escapar(rotuloEtapaGrupo(grupo))}</h3>
            </div>
            <button type="button" aria-expanded="false" data-pep-expandir="grupo-${gi}">Ver auditoria</button>
          </header>
          <div class="sigee-pep-metadados-etapa">
            <div><span>Início da etapa</span><strong>${escapar(formatarData(grupo.enviadoEm))}</strong></div>
            <div><span>Término da etapa</span><strong>${grupo.concluidoEm ? escapar(formatarData(grupo.concluidoEm)) : 'Em andamento'}</strong></div>
            <div><span>Tempo na etapa</span><strong>${duracaoEtapa(grupo)}</strong></div>
            <div><span>Técnico responsável</span><strong>${escapar(grupo.responsavel)}</strong></div>
            <div><span>Situação</span><strong>${escapar(grupo.situacao)}</strong></div>
          </div>
          <p>${grupo.eventos.length} registro(s) nesta etapa${executadas ? ` • ${executadas} ação(ões) executada(s)` : ''}${ciencias ? ` • ${ciencias} ciência(s)` : ''}.</p>
          ${grupo.etapaTipo === 'PENDENCIA' ? pendenciaDetalheHTML(p, grupo.eventos) : ''}
          ${grupo.etapaTipo !== 'INDEFERIDO' ? mensagensHTML(grupo.eventos, p) : ''}
          <div class="sigee-pep-detalhes sigee-pep-acoes-etapa" data-pep-detalhes="grupo-${gi}">
            ${grupo.eventos.length ? grupo.eventos.map(ev => `
              <section class="sigee-pep-acao-interna ${naturezaEvento(ev).toLowerCase()}">
                <div class="sigee-pep-acao-cabecalho">
                  <span class="sigee-pep-acao-icone">${iconeEvento(ev)}</span>
                  <div><time>${formatarData(dataEvento(ev))}</time><strong>${escapar(tituloAcaoInterna(ev))}</strong></div>
                  ${badgeNatureza(ev)}
                </div>
                <p>${escapar(descricaoEvento(ev))}</p>
                <div class="sigee-pep-acao-metadados">${detalhesEvento(ev) || '<div><span>Registro</span><strong>Sem informações complementares.</strong></div>'}</div>
              </section>`).join('') : '<div class="sigee-pep-vazio-etapa">Etapa atual sem ação interna registrada.</div>'}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function resumoComunicacoes(eventos) {
    return eventos.filter(e => /MENSAGEM|COMUNIC|EMAIL|E-MAIL/i.test(`${e.acao || ''} ${e.observacao || ''}`));
  }

  function resumoDocumentos(eventos) {
    return eventos.filter(e => /DOCUMENT|PASTA|ATA|CADERNETA|PARECER|BOLETIM/i.test(`${e.acao || ''} ${e.observacao || ''} ${e.tipo_arquivo || ''}`));
  }

  function ultimaMovimentacao(eventos) {
    return eventos.filter(e => dataValida(e.created_at || e.data || e.data_hora))
      .slice().sort((a,b) => dataValida(b.created_at || b.data || b.data_hora) - dataValida(a.created_at || a.data || a.data_hora))[0] || null;
  }

  function ultimaAcaoExecutada(eventos) {
    return eventos.filter(e => naturezaEvento(e) === 'ACAO_EXECUTADA' && dataValida(e.created_at || e.data || e.data_hora))
      .slice().sort((a,b) => dataValida(b.created_at || b.data || b.data_hora) - dataValida(a.created_at || a.data || a.data_hora))[0] || null;
  }

  function riscoProcesso(p, tempoParado) {
    const prazo = dataValida(valor(p,'prazo_fim'));
    if (prazo && prazo < new Date()) return 'Crítico';
    if (tempoParado >= 15) return 'Atenção';
    return 'Normal';
  }

  function modalHTML(p, eventos, marcos = {}) {
    const temporal = estadoTemporal(p);
    const metricas = (() => {
      try { return window.SIGEE_WORKFLOW_TEMPORAL?.processMetrics?.(p || {}, agoraWorkflow()) || null; }
      catch (e) { console.warn('[SIGEE RC11.3.15] Métricas temporais indisponíveis:', e); return null; }
    })();
    const inicio = metricas?.opening || valor(p, 'data_abertura', 'data_solicitacao', 'created_at', 'criado_em', 'data_inicio_desarquivamento');
    const tempoNormal = metricas?.normalDays ?? metricas?.totalDays ?? diasEntre(inicio, valor(p,'deferido_em','data_deferimento','finalizado_em') || agoraWorkflow());
    const tempoRetirada = metricas?.withdrawalDays ?? metricas?.postDeferredDays ?? 0;
    const tempoPosDeferimento = metricas?.postDeferredDays ?? metricas?.withdrawalDays ?? 0;
    const tempoTotal = metricas?.overallDays ?? diasEntre(inicio, valor(p,'retirado_em','finalizado_em') || agoraWorkflow());
    const etapa = etapaAtual(p);
    const grupos = agruparEventosPorEtapa(eventos, p);
    const grupoAtual = grupos.find(g => g.atual) || grupos.find(g => g.etapaTipo === tipoEtapaAtual(p)) || null;
    const comunicacoes = resumoComunicacoes(eventos);
    const documentos = resumoDocumentos(eventos);
    const ultima = ultimaMovimentacao(eventos);
    const ultimaExecutada = ultimaAcaoExecutada(eventos);
    const ultimaData = ultima?.created_at || ultima?.data || ultima?.data_hora || inicio;
    const semMovimentacao = diasEntre(ultimaData, agoraWorkflow());
    const etapaTipoAtual = tipoEtapaAtual(p);
    const emPendencia = etapaTipoAtual === 'PENDENCIA';
    const cicloExterno = etapaTipoAtual === 'DESARQUIVAMENTO';
    const prazoEtapaCalculado = window.SIGEE_PRAZO_ETAPA?.calcular?.(p, agoraWorkflow()) || null;
    const tempoEtapa = Number.isFinite(Number(grupoAtual?.diasNaEtapa))
      ? Number(grupoAtual.diasNaEtapa)
      : (cicloExterno ? (temporal?.days ?? metricas?.stageDays ?? 0) : (prazoEtapaCalculado?.diasNaEtapa ?? metricas?.stageDays ?? 0));
    const tempoParado = emPendencia ? tempoEtapa : semMovimentacao;
    const rotuloTempoParado = emPendencia ? 'tempo suspenso (dias)' : 'sem movimentação (dias)';
    const prazoFinalCalculado = prazoEtapaCalculado?.prazoFinal || dataValida(valor(p,'prazo_fim'));
    const responsavelAtual = valor(p,'tecnico_responsavel','responsavel','usuario_responsavel') || 'Não atribuído';
    const risco = prazoEtapaCalculado?.vencido ? 'Crítico' : riscoProcesso(p, tempoParado);
    const pasta = estadoRecebimentoPasta(p, eventos, marcos);
    const pendencia = consolidarPendencia(p, eventos);
    const ehEscolaAtiva = Boolean(window.SIGEE_TEMPO_PROCESSO?.ehEscola?.(p));
    const slaEscola = ehEscolaAtiva ? window.SIGEE_TEMPO_PROCESSO?.slaEscola?.(p, agoraWorkflow()) : null;

    return `
    <div id="sigee-prontuario-overlay" class="sigee-pep-overlay" role="dialog" aria-modal="true" aria-label="Prontuário Eletrônico do Processo">
      <div class="sigee-pep-shell">
        <header class="sigee-pep-topo">
          <div class="sigee-pep-marca"><b>SIGEE</b><span>Prontuário Eletrônico do Processo</span></div>
          <div class="sigee-pep-topo-acoes">
            <button type="button" onclick="window.print()">🖨️ Imprimir</button>
            <button type="button" data-pep-fechar>✕ Fechar</button>
          </div>
        </header>

        <section class="sigee-pep-cabecalho">
          <div class="sigee-pep-titulo">
            <span>PROCESSO</span>
            <h1>${escapar(codigo(p))}</h1>
            <div class="sigee-pep-status ${etapaTipoAtual === 'INDEFERIDO' ? 'indeferido' : ''}"><i></i>${escapar(etapa)}</div>
          </div>
          <div class="sigee-pep-grade">
            <div><span>Aluno</span><strong>${escapar(valor(p,'aluno_nome','aluno','nome_solicitante') || 'Não informado')}</strong></div>
            <div><span>Escola</span><strong>${escapar(valor(p,'escola_nome','escola','nome_escola','instituicao') || 'Não informada')}</strong></div>
            <div><span>NTE</span><strong>${escapar(valor(p,'nte','nte_nome','grupo') || 'Não informado')}</strong></div>
            <div><span>Responsável</span><strong>${escapar(valor(p,'tecnico_responsavel','responsavel','usuario_responsavel') || 'Não atribuído')}</strong></div>
            <div><span>Prioridade</span><strong>${escapar(valor(p,'prioridade') || 'Normal')}</strong></div>
            <div><span>Documento</span><strong>${escapar(valor(p,'documento_tipo','documento','documento_solicitado') || 'Não informado')}</strong></div>
            <div><span>Tempo normal</span><strong>${tempoNormal} dias</strong></div>
            <div><span>Espera para retirada</span><strong>${etapaTipoAtual === 'INDEFERIDO' ? 'Não aplicável' : tempoRetirada + ' dias'}</strong></div>
          </div>
        </section>

        <section class="sigee-pep-workflow">${workflowHTML(p, eventos, marcos)}</section>

        <div class="sigee-pep-conteudo">
          <main class="sigee-pep-timeline">
            <div class="sigee-pep-secao-titulo"><div><span>LINHA DO TEMPO</span><h2>Trajetória completa do processo</h2></div><b>${grupos.length} etapas • ${eventos.length} registros</b></div>
            ${etapaTipoAtual === 'INDEFERIDO' ? `<section class="sigee-pep-decisao"><h3>Resultado: Indeferido</h3><p>${escapar(formatarData(valor(p,'finalizado_em','data_etapa_atual')))} • ${escapar(responsavelAtual)}</p>${mensagensHTML(eventos.filter(e => etapaOperacionalEvento(e) === 'INDEFERIDO'), p, true)}</section>` : ''}
            ${timelineHTML(eventos, p) || '<div class="sigee-pep-vazio">Nenhum evento auditável foi localizado para este processo.</div>'}
          </main>

          <aside class="sigee-pep-lateral">
            <section><h3>Visão executiva</h3>
              <div class="sigee-pep-kpis sigee-pep-kpis-executivos">
                <div><strong>${tempoTotal}</strong><span>tempo total (dias)</span></div>
                <div><strong>${tempoParado}</strong><span>${rotuloTempoParado}</span></div>
                ${metricas?.deferred ? `<div><strong>${tempoPosDeferimento}</strong><span>deferido até retirada (dias)</span></div>` : ''}
              </div>
              <dl class="sigee-pep-resumo-executivo">
                <div><dt>Responsável</dt><dd>${escapar(responsavelAtual)}</dd></div>
                <div><dt>Última movimentação</dt><dd>${formatarData(ultimaData)}</dd></div>
                <div><dt>Última ação</dt><dd>${escapar(ultima ? tituloEvento(ultima) : 'Nenhuma movimentação localizada')}</dd></div>
                <div><dt>Risco</dt><dd class="risco-${normalizar(risco).toLowerCase()}">${escapar(risco)}</dd></div>
              </dl>
            </section>
            <section class="sigee-pep-marco-pasta ${pasta.classe}">
              <h3>Recebimento da pasta</h3>
              <div class="sigee-pep-marco-status">
                <strong>${escapar(pasta.titulo)}</strong>
                <span>${escapar(pasta.descricao)}</span>
                <small class="sigee-pep-fontes">Fontes verificadas: ${(Array.isArray(marcos?.fontesConsultadas) && marcos.fontesConsultadas.length ? marcos.fontesConsultadas : ['processos','historico_processos','logs_sigee']).map(escapar).join(' • ')}</small>
              </div>
            </section>
            <section><h3>Prazos</h3>
              <dl>
                <div><dt>Etapa atual</dt><dd>${escapar(etapa)}</dd></div>
                <div><dt>Início do processo</dt><dd>${formatarData(inicio, false)}</dd></div>
                <div><dt>Tempo na etapa</dt><dd>${etapaTipoAtual === 'INDEFERIDO' ? 'Encerrado' : grupoAtual ? duracaoEtapa(grupoAtual) : tempoEtapa + ' dias'}</dd></div>
                ${ehEscolaAtiva && slaEscola ? `
                  <div><dt>SLA global</dt><dd>${slaEscola.diasConsumidos}/30 dias</dd></div>
                  <div><dt>Tempo suspenso</dt><dd>${slaEscola.diasPendencia} dias</dd></div>
                  <div><dt>Saldo do SLA</dt><dd>${slaEscola.diasRestantes} dias${slaEscola.diasAtraso ? ` • ${slaEscola.diasAtraso} em atraso` : ''}</dd></div>
                ` : `
                  <div><dt>Prazo da etapa</dt><dd>${prazoEtapaCalculado?.prazoEtapa ? `${prazoEtapaCalculado.prazoEtapa} dias` : 'Sem prazo próprio'}</dd></div>
                  <div><dt>Prazo final</dt><dd>${formatarData(prazoFinalCalculado, false)}${prazoEtapaCalculado?.vencido ? ' <strong class="sigee-pep-prazo-vencido">VENCIDO</strong>' : ''}</dd></div>
                `}
                ${emPendencia ? '<div><dt>Contagem</dt><dd>Suspensa durante a Pendência</dd></div>' : ''}
                ${metricas?.deferred ? `<div><dt>Deferido até retirada</dt><dd>${tempoPosDeferimento} dias${metricas?.postDeferredFrozen ? ' (encerrado)' : ''}</dd></div>` : ''}
              </dl>
            </section>
            ${pendencia.emPendencia ? `<section class="sigee-pep-pendencia-resumo"><h3>Pendência atual</h3>${pendenciaDetalheHTML(p, eventos)}</section>` : ''}
            <section><h3>Responsáveis</h3>
              <dl>
                <div><dt>Analista</dt><dd>${escapar(valor(p,'analista','analista_nome') || 'Não atribuído')}</dd></div>
                <div><dt>Digitador</dt><dd>${escapar(valor(p,'digitador','digitador_nome') || 'Não atribuído')}</dd></div>
                <div><dt>Conferente</dt><dd>${escapar(valor(p,'conferente','conferente_nome') || 'Não atribuído')}</dd></div>
              </dl>
            </section>
            <section class="sigee-pep-selo"><b>Registro Institucional</b><span>Eventos auditáveis do SIGEE Enterprise</span><small>RC11.3.15</small></section>
          </aside>
        </div>
        <footer class="sigee-pep-rodape-impressao">
          <span>SIGEE — Sistema Integrado de Gestão de Escolas Extintas | Secretaria da Educação do Estado da Bahia</span>
          <strong>${escapar(codigo(p))}</strong>
        </footer>
      </div>
    </div>`;
  }

  let prontuarioAbertoId = null;
  let sequenciaAbertura = 0;

  function erroCarregamentoHTML(erro) {
    return `<div class="sigee-pep-erro-carregamento"><strong>Não foi possível carregar o prontuário.</strong><small>${escapar(erro?.message || 'Falha de comunicação ou de montagem do prontuário.')}</small><button type="button" data-pep-tentar>Tentar novamente</button><button type="button" data-pep-fechar>Fechar</button></div>`;
  }

  function mostrarErroCarregamento(id, erro, token) {
    if (token !== sequenciaAbertura) return;
    console.error('[SIGEE RC11.3.15] Falha ao abrir prontuário:', erro);
    const atual = document.getElementById('sigee-prontuario-overlay');
    if (!atual) return;
    atual.classList.remove('sigee-pep-carregando');
    atual.innerHTML = erroCarregamentoHTML(erro);
    atual.querySelector('[data-pep-tentar]')?.addEventListener('click', () => abrir(id));
    atual.querySelector('[data-pep-fechar]')?.addEventListener('click', fechar);
  }

  async function abrir(id) {
    const token = ++sequenciaAbertura;
    const p = await resolverProcesso(id);
    if (!p) {
      alert('Processo não localizado para abertura do prontuário. Verifique se o processo ainda existe e se seu perfil possui acesso.');
      return;
    }
    id = p.id;

    fechar();
    // fechar() zera o ID; a atribuição deve ocorrer depois dele.
    prontuarioAbertoId = id;

    const carregando = document.createElement('div');
    carregando.id = 'sigee-prontuario-overlay';
    carregando.className = 'sigee-pep-overlay sigee-pep-carregando';
    carregando.innerHTML = '<div><span></span><strong>Preparando Prontuário Eletrônico...</strong><small>Consultando dados auditáveis do processo.</small></div>';
    document.body.appendChild(carregando);
    document.body.classList.add('sigee-prontuario-aberto');

    // Defesa adicional: nenhum prontuário pode permanecer indefinidamente no spinner.
    const watchdog = setTimeout(() => {
      if (token !== sequenciaAbertura) return;
      const atual = document.getElementById('sigee-prontuario-overlay');
      if (atual?.classList.contains('sigee-pep-carregando')) {
        mostrarErroCarregamento(id, new Error('A abertura ultrapassou o tempo máximo de segurança. Verifique a conexão e tente novamente.'), token);
      }
    }, 20000);

    try {
      const timeline = await comTimeoutProntuario(carregarEventos(p), 15000, 'Preparação do prontuário');
      if (token !== sequenciaAbertura) return;

      const eventos = Array.isArray(timeline?.eventos) ? timeline.eventos : [];
      const processoAtualizado = timeline?.processo || p;
      const marcos = timeline?.marcos && typeof timeline.marcos === 'object' ? timeline.marcos : {};

      // A montagem também precisa ficar protegida. Antes da RC10.8.42, qualquer
      // erro de template após a consulta deixava o usuário preso no carregamento.
      const html = modalHTML(processoAtualizado, eventos, marcos);
      if (token !== sequenciaAbertura) return;

      const atual = document.getElementById('sigee-prontuario-overlay');
      if (!atual) return;
      atual.outerHTML = html;

      const overlay = document.getElementById('sigee-prontuario-overlay');
      if (!overlay) throw new Error('O prontuário foi montado, mas a janela não pôde ser exibida.');
      overlay.querySelector('[data-pep-fechar]')?.addEventListener('click', fechar);
      overlay.addEventListener('click', e => { if (e.target === overlay) fechar(); });
      overlay.querySelectorAll('[data-pep-expandir]').forEach(btn => {
        btn.addEventListener('click', () => {
          const detalheId = btn.dataset.pepExpandir;
          const box = overlay.querySelector(`[data-pep-detalhes="${detalheId}"]`);
          if (!box) return;
          const aberto = box.classList.toggle('aberto');
          btn.textContent = aberto ? 'Ocultar detalhes' : 'Ver detalhes';
          btn.setAttribute('aria-expanded', String(aberto));
        });
      });
    } catch (erro) {
      mostrarErroCarregamento(id, erro, token);
    } finally {
      clearTimeout(watchdog);
    }
  }

  function renomearBotoes() {
    document.querySelectorAll('button').forEach(btn => {
      const onclick = btn.getAttribute('onclick') || '';
      const textoBotao = normalizar(btn.textContent);
      const ehHistorico = /abrirHistorico(SIGEE|ProcessoSIGEE)?\s*\(/i.test(onclick)
        || textoBotao === 'HISTORICO';

      if (!ehHistorico || btn.classList.contains('sigee-btn-prontuario')) return;

      btn.textContent = '📑 Prontuário';
      btn.classList.add('sigee-btn-prontuario');
    });
  }

  window.abrirProntuarioSIGEE = abrir;
  window.abrirHistoricoSIGEE = abrir;
  window.abrirHistoricoProcessoSIGEE = abrir;



  window.addEventListener('sigee:workflow-action-executed', function (event) {
    const processoId = event?.detail?.processoId;
    try { window.SIGEE6?.timelineService?.invalidar?.(processoId); } catch (_) {}
    if (prontuarioAbertoId == null || String(prontuarioAbertoId) !== String(processoId)) return;
    if (!document.getElementById('sigee-prontuario-overlay')) return;
    setTimeout(function () { abrir(processoId); }, 0);
  });

  window.addEventListener('sigee:workflow-clock-change', function () {
    if (prontuarioAbertoId == null || !document.getElementById('sigee-prontuario-overlay')) return;
    const id = prontuarioAbertoId;
    setTimeout(function () { abrir(id); }, 0);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('sigee-prontuario-overlay')) fechar();
  });

  let timerRenomeacao = null;
  const observadorProntuario = new MutationObserver(mudancas => {
    if (document.hidden) return;
    const relevante = mudancas.some(m => [...m.addedNodes].some(no =>
      no.nodeType === 1 && (no.matches?.('button,[id*="prontuario"],[class*="prontuario"]') || no.querySelector?.('button,[id*="prontuario"],[class*="prontuario"]'))
    ));
    if (!relevante) return;
    clearTimeout(timerRenomeacao);
    timerRenomeacao = setTimeout(() => { timerRenomeacao = null; renomearBotoes(); }, 100);
  });
  observadorProntuario.observe(document.body || document.documentElement, { childList:true, subtree:true });
  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', renomearBotoes)
    : renomearBotoes();

  console.info('[SIGEE RC10.8.42] Prontuário com abertura protegida, watchdog e correção para processos deferidos.');
})();

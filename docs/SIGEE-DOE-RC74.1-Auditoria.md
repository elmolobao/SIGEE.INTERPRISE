# SIGEE Enterprise · DOE RC74.1

**Situação em 21/12/2026** — Migração incremental testada em PostgreSQL local. Não aplicada ao Supabase. Sem alterações de frontend, saneamento retroativo ou atualização de registros durante a instalação e a reversão.

## Base examinada

O ZIP de 18h55min48s já carrega os dois scripts DOE-RC74. O leitor e o serviço coincidem com os usados na etapa anterior. O frontend chama sigee_doe_rc74_confirmar com os quatro argumentos esperados e aceita o retorno de inserção sem linha para documento preservado.

| Diagnóstico recebido | Uso na reprodução |
|---|---|
| 185242 | Colunas e tipos de quatro tabelas. Os dois campos de autoria são bigint |
| 185312 | Corpo da RPC antiga, incluindo a validação da identidade ativa e o perfil global |
| 185355 | Três gatilhos, 21 políticas RLS e acesso à RPC anterior |
| 185425 | Definições das duas funções legadas de identificação, da guarda, do normalizador e da RPC RC74 |

SHA-256 do ZIP recebido nesta etapa — 8858f097433a4920d501246d48d70c7b6dc6b51579520f5aaa3c377efa1abfc2

## Causa e correção

1. Os três gatilhos BEFORE rodavam em ordem alfabética. Depois da guarda, o identificador legado recalculava o status por escola, nome ou NTE. O segundo gatilho promovia vínculos diretos a IDENTIFICADO. Com as definições recebidas e catálogo local, o parecer do MUNDI perdeu a ambiguidade na RC74. A RC74.1 restringe os dois gatilhos legados por WHEN. Eles continuam atendendo os formatos auxiliares, sem sobrescrever os documentos marcados, decisões encerradas ou duplicidades já detectadas.
2. A guarda anterior podia considerar qualquer CEE com a mesma data, espécie e número como o mesmo documento encerrado. Também atualizava pendências antigas. A guarda incremental normaliza o número, compara identidade, efeito principal, processo, datas e corpo documental quando disponível. Ignora diferenças de lote, nome do arquivo e linha física na repetição equivalente. A inserção repetida retorna zero linhas. Uma versão CEE conflitante com outra RC74 ou uma decisão encerrada entra bloqueada para revisão. Atos DUPLICADO sem confirmação não impedem nova leitura. Pendências antigas divergentes podem coexistir com a extração nova, pois o histórico não é saneado.
3. A função antiga conferia o perfil autenticado, mas gravava apenas a ocorrência. O ensaio original reproduziu uma confirmação sem ato. Agora as duas RPCs mantêm os parâmetros públicos e executam como invocador. A autorização é feita por uma função de leitura em sigee_security, com privilégios do proprietário, identidade ativa, auth.uid(), cadastro ativo único, ativo, "Ativo" e perfil MASTER ou SEC. O identificador passado pelo cliente não concede acesso nem define autoria. A atribuição usada na consolidação é l.criado_por_id := r.confirmado_por_id.
4. O gatilho AFTER UPDATE cria o ato legal na mesma instrução que confirma a ocorrência. Cobre a RPC anterior, a RC74 e a atualização direta autorizada. Erro de inserção ou recusa RLS desfaz a transição. O gatilho do ato legal protege a gravação vinculada ao DOE contra inserção direta, edição e exclusão. Atos manuais sem importacao_id e sem a fonte IMPORTACAO: ficam fora dessa guarda. O escopo atômico é ocorrência e ato legal. Ofertas, situação da instituição e procedimentos continuam em chamadas posteriores do frontend.
5. A migração não substitui funções SECURITY03/05B, não altera as políticas nem concede acesso às tabelas. Verifica RLS nas quatro tabelas, presença das 16 políticas restritivas esperadas por contagem e permissões básicas. As 21 definições foram comparadas no ensaio. O teste de permissão territorial negada comprova a reversão quando a política recusa a inserção.

## Ensaios locais

| Perfil | RPC RC74 | RPC anterior | Atualização direta |
|---|---|---|---|
| Master | Confirmou | Confirmou | Confirmou com autoria da sessão |
| SEC | Confirmou | Confirmou | Confirmou com autoria da sessão |
| Gestor | Sem confirmação | Sem confirmação | Sem confirmação |
| Técnico | Sem confirmação | Sem confirmação | Sem confirmação |
| Master inativo | Sem confirmação | Sem confirmação | Sem confirmação |
| Anônimo | Sem confirmação | Sem confirmação | Sem confirmação |

Também passaram a tentativa com ID de usuário diferente do autenticado, bloqueio de edição documental, versão desatualizada, inserção direta com confirmação, reimportação de confirmados e rejeitados, falha forçada no ato legal, reversão do SQL e comparação das seis definições de funções originais. Cada caminho autorizado gravou um ato por ocorrência. Os testes foram sequenciais. Não houve teste de carga ou de concorrência entre sessões independentes.

O Chromium 138 com PDF.js 3.11.174 releu o PDF integral de 78 páginas. Os seis registros coincidiram com a referência RC74. Foram verificados cartões, campos do modal e bloqueio do MUNDI. O navegador também processou duas amostras tabulares no formato HTML e XLS aceito pelo leitor. As linhas alimentaram a simulação SQL. Não houve teste de planilha binária nativa nem comunicação HTTP com PostgREST.

**Limites da reprodução.** PGlite 0.6.4 executou as definições extraídas dos diagnósticos em banco descartável. As tabelas têm as colunas e tipos fornecidos, com chaves e valores padrão mínimos para teste. As definições internas de auth.uid(), identidade_ativa(), territorio_05b() e instituicao_05b(), o catálogo real de usuários e escolas, as demais permissões, índices, restrições e eventuais gatilhos não listados não estavam nos quatro diagnósticos. Essas dependências foram simuladas. O teste não certifica as permissões reais de SEC, o acesso por JWT ou a configuração efetiva do projeto.

## Aplicação em homologação

1. Preservar cópia do esquema, funções, gatilhos, permissões e contagens atuais. Confirmar que a RC74 original está instalada e que não houve outra migração desde os diagnósticos. Verificar com atenção a existência de outros gatilhos sobre atos legais. A guarda espera inserção aninhada no segundo nível de gatilho.
2. Em janela sem gravações DOE, executar integralmente apenas SIGEE-DOE-RC74.1.sql. A transação usa limite de oito segundos para obter os bloqueios. Em erro, desfazer a transação aberta e investigar o pré-requisito. Não desativar RLS nem conceder privilégios amplos. Não reaplicar a RC74 original.
3. Em base isolada, repetir a importação sob Master e SEC. Conferir seis documentos em edição limpa, o Parecer 213 ambíguo, o 215 sem vencimento e as duas resoluções com vencimento em 15/09/2019. Repetir a importação e verificar que os IDs permanecem iguais. Conferir também os fluxos auxiliares HTML/XLS.
4. Com sessões reais separadas, validar as duas RPCs, gravação direta e inserção do ato legal, inclusive fora do território, com perfil inativo e sem sessão. Usar ocorrências de teste. Verificar a correspondência entre confirmado_por_id e criado_por_id e a existência de um único ato por confirmação. Testar simultaneamente em duas sessões. Avaliar a função de identidade ativa sob as permissões reais e a visibilidade das instituições e mantenedoras pela 05B antes de liberar.
5. Não corrigir retroativamente dados divergentes. Se houver registros antigos, conferir separadamente a fila e os encerrados. A ausência de alterações retroativas permite que conflitos históricos continuem visíveis.

## Reversão

Suspender gravações. Somente se a RC74.1 foi aplicada e nenhuma migração posterior alterou esses objetos, executar integralmente SIGEE-DOE-RC74.1-Reversao.sql. O arquivo restaura as definições anteriores recebidas e remove os objetos exclusivos da RC74.1. Não apaga atos criados após a instalação. As permissões das RPCs permanecem restritas a authenticated entre os papéis da API. Conferir as políticas e as contagens antes de reabrir. A reversão reintroduz as limitações da versão anterior, inclusive a RPC que pode confirmar sem criar ato legal. Manter a confirmação suspensa até nova validação.

## Reprodução automatizada

O ZIP de testes contém arquivos de uso local. Não executar os arquivos internos de esquema ou diagnóstico no Supabase. Extrair em diretório separado, usar Node 24 e ajustar caminhos. Os dois SQLs entregues ficam no diretório superior.

~~~sh
npm install --no-save --ignore-scripts @electric-sql/pglite@0.6.4 pdfjs-dist@3.11.174 playwright
CHROMIUM=/usr/bin/chromium node browser.cjs /caminho/doe_2015-09-15_completo.pdf /caminho/SIGEE.INTERPRISE-main
node test.cjs ../SIGEE-DOE-RC74.1.sql ../SIGEE-DOE-RC74.1-Reversao.sql
~~~

O teste de banco também pode ser executado sozinho com as amostras incluídas. O arquivo execucao.txt guarda o resultado da execução local.

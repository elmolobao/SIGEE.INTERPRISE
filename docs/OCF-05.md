# SIGEE Campo • OCF-05 | Legalização Escolar

Pacote incremental sobre OCF-04. Base SIGEE.INTERPRISE-main(20261216-175611).zip. Homologação local com dados fictícios, sem publicação. A etapa entrega coleta online e leitura para conferência. A decisão administrativa e a integração definitiva após aceite ficam para OCF-09.

## Instalação

1. Usar ambiente de homologação com OCF-02, 03 e 04 instaladas. Conferir esquema, chaves, tipos e políticas das relações indicadas em sigee_ocf.modelo_leg. O banco precisa expor aos serviços internos os vínculos institucionais, o indicador credenciada_res_26_2016, as irregularidades como lista e os itens com os campos usados pelo SIGEE. Manter o esquema sigee_ocf privado. Conferir perfis e isolamento territorial.
2. Em janela sem distribuição ou edição, rodar sql/OCF-05.sql inteiro como proprietário no SQL Editor. A transação cria o armazenamento temporário de coleta, funções privadas de validação, duas RPCs e dois gatilhos somente em sigee_ocf.tarefas. Não grava nas tabelas de Legalização. Confirmar COMMIT e recarga do esquema antes de avançar.
3. Atualizar frontend no SIGEE administrativo e campo no projeto da PWA. Não substituir pastas inteiras. Se o HTML estiver mais recente, atualizar apenas a referência a js/campo/equipes.js para v=OCF-05. Manter as quatro variáveis da OCF-03. Entregar API e PWA juntas. Fechar e reabrir as abas sem limpar os dados da instalação.
4. Confirmar em Android e iOS reais antes de publicar. O pacote não traz segredos nem dados de teste.

## Distribuição e preenchimento

- Central → Operações em Campo → Agenda e distribuição. A regulação usa legalizacao_inspecao_itens da inspeção agendada. O sistema lê a lista oficial inteira, sem gerar outra versão por oferta. Se a origem estiver vazia, corrigir no procedimento.
- A fiscalização usa legalizacao_irregularidade_checklist para acompanhamentos ativos. Verifica se cada irregularidade tem grupo e exige o bloco de credenciamento quando o indicador institucional assim determina. Caso falte grupo, a Central permite solicitar a preparação pelo serviço original garantirChecklistIrregularidade, com as permissões do operador. Confirmar novamente para revalidar. Se continuar faltando requisito, revisar a parametrização oficial. A verificação de grupos não certifica a completude do catálogo de cada oferta. Conferir com exemplos anonimizados de EF I, EF II, EM e filial. Não há modelo independente para fiscalizações sem acompanhamento.
- A orientação utiliza uma atribuição ligada a acompanhamento existente. A escola fica fixa. O INEP informado não altera o cadastro. Preserva as sete opções de irregularidade, ciência do representante, cargo, declaração e acordo. Os prazos disponíveis são 15, 20, 25, 30, 35, 40, 45, 50 ou 60 dias corridos. A data limite é recalculada no banco.
- No aparelho autorizado, o principal confirma recebimento, registra início e abre o formulário. Os demais integrantes acompanham a atribuição. Rascunhos são salvos no servidor manualmente ou após quatro segundos de inatividade durante edição. Aguardar confirmação antes de sair. Sem conexão, edições ainda não confirmadas podem ser perdidas. A OCF-08 tratará a persistência offline. Evidências ficam para OCF-07.
- Na regulação, resolver todas as pendências e informar parecer e relatório. Na fiscalização, “Não apresentado” e “Em análise” são situações válidas. Conferir cada item antes de enviar. O aplicativo permite revisar e corrigir antes da entrega. Limites de 12 mil caracteres por texto de item, 30 mil por texto geral e 1 MB para as respostas em JSON no banco.
- Após o envio, a Central mostra Em conferência → Ver entrega. A tarefa da OCF-04 permanece iniciada e a entrega fica bloqueada por versão. Uma repetição recebe a confirmação existente. Não há aceite, devolução ou edição após envio nesta etapa. A entrega não conclui a inspeção, não notifica a escola e não movimenta o processo.
- Se a origem mudar após um rascunho, o servidor bloqueia a gravação. O registro anterior fica preservado por versão. A redistribuição inicia revisão sem migrar respostas. Se o modelo mudar após o envio, a Central exibe identificadores e respostas com aviso, sem atribuir descrições novas a itens antigos. Definir retenção e acesso às coletas antes da produção.

## Testes executados

PostgreSQL 16 local com Auth e tabelas oficiais simuladas. Aplicação e reaplicação do SQL, três fluxos, revisão concorrente, bloqueio por mudança de origem, cobertura insuficiente, item estranho, pendências, prazo recalculado, reenvio, leitura territorial, proteção de entrega e regressão da OCF-04. Chromium com HTTPS local e Supabase simulado para edição, rascunho, retomada, revisão, envio dos três formulários, perfil, saída e abertura da tela inicial sem conexão. Central em DOM simulado com leitura da entrega. Verificação de sintaxe JavaScript. Não houve validação de ponta a ponta no Supabase e Vercel reais.

## Reversão técnica

Suspender a operação e preservar as coletas. Restaurar os arquivos administrativos e móveis da OCF-04 em conjunto. Executar o bloco abaixo como proprietário. Manter a proteção de entregas, inclusive após reversão. O painel anterior não exibe as coletas, que continuam armazenadas. Para reativar, reaplicar o SQL e os arquivos desta versão.

```sql
begin;
revoke execute on function public.sigee_ocf05_admin(integer,jsonb),
 public.sigee_ocf05_acesso(text,uuid,text,text,jsonb) from authenticated;
drop trigger if exists ocf_verificar_modelo on sigee_ocf.tarefas;
commit;
```

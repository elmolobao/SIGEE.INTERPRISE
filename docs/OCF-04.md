# SIGEE Campo • OCF-04 | Agenda e distribuição

Entrega incremental de 16/12/2026 sobre a versão SIGEE.INTERPRISE-main(20261216-175611) com OCF-02 e OCF-03. Sem publicação. Não contém dependências inalteradas.

## Instalação em homologação

1. Confirmar que as etapas 02 e 03 estão instaladas no mesmo banco de teste. Comparar a estrutura real de gt_agenda, extintas_descredenciamentos, extintas_acervo_recolhimentos, extintas_descredenciamento_historico, legalizacao_instituicoes, legalizacao_inspecoes e legalizacao_irregularidade_acompanhamentos com as referências em sql/OCF-04.sql. Conferir tipos de data, identificadores e escopo territorial, RLS e permissões dos perfis nas fontes. Manter sigee_ocf fora dos esquemas expostos. Testar com dados fictícios.
2. Reservar janela sem novas programações de acervo. Aplicar sql/OCF-04.sql como proprietário em transação. A migração acrescenta ocf_modalidade e ocf_justificativa a gt_agenda e uma validação de programação. Os registros antigos continuam sem classificação. Outros clientes que criem RECOLHIMENTO_ACERVO na fase RECOLHIMENTO também precisarão enviar a modalidade e o recolhimento. A validação não substitui a RLS existente.
3. Atualizar frontend no projeto administrativo e campo no projeto Vercel de origem exclusiva da OCF-03. Mesmas quatro variáveis. Atualizar API e aplicativo juntos, pois a assinatura inclui a ação de recebimento ou início. Fechar todas as abas e reabrir a PWA. Não limpar os dados locais, pois isso remove a chave da instalação. Se o SIGEE recebeu alterações posteriores, mesclar o index.html preservando as três referências atualizadas para OCF-04 e revisar conflitos nos dois arquivos de Extintas.
4. Validar em Chromium, Android e iOS antes de liberar. Não aplicar diretamente em produção sem conferir o esquema e homologar. Falhas na criação de views devem interromper a migração. Não desativar RLS para contorná-las.

## Uso

- Na origem, agendar a inspeção regulatória ou a atividade de Extintas. Na programação do recolhimento selecionar In loco ou Interno (NTE). Registrar justificativa ao reprogramar. O preenchimento de hora em Extintas usa a hora da Bahia.
- Em Operações em Campo, selecionar NTE e Agenda e distribuição. Master e Administrador seguem a autorização OCF-02. Escolher a origem, conferir data, prazo, endereço e orientações. Acompanhamentos de irregularidade em EM_ACOMPANHAMENTO permitem programar fiscalização ou orientação. A data operacional desses dois tipos é definida na Central, sem mudar data de visita ou prazo legal do acompanhamento.
- Selecionar equipe ativa com todas as competências exigidas. Escolher um técnico, grupo de pelo menos dois ou equipe inteira. Indicar um principal. A composição é registrada no momento da distribuição. Novos integrantes precisam de redistribuição. Atribuir não autoriza automaticamente o dispositivo. O técnico só recebe atividades com vínculo, conta, equipe, competência e instalação válidos.
- A visita por suspeita pode incluir inventário in loco da mesma escola, NTE e dia se ambas as origens estiverem disponíveis. A visita preventiva do recolhimento não equivale à suspeita de extinção. Um inventário interno ou sem classificação fica fora da distribuição móvel. O inventário independente exige programação de recolhimento vinculada ao chamado e acervo, fase RECOLHIMENTO e ausência do marco de conclusão. A Central não cria acervo nem altera a situação da instituição.
- Para remarcação regulatória ou de Extintas, usar o procedimento original e revisar a atribuição. Mudanças na referência invalidam o envio anterior. Quando a origem recebe outro identificador, cancelar a atribuição antiga e criar a nova. Ao mudar uma atividade conjunta para inventário interno, a distribuição conjunta é suspensa. Revisar e redistribuir apenas a visita. Reprogramações não apagam registros anteriores.
- A Central exibe prazos, recebimentos, início, histórico, revisão e cancelamento. Toda redistribuição exige motivo e nova confirmação. O cancelamento afeta apenas a atribuição. A interface móvel atualiza na consulta, ao retornar à tela ou a cada minuto em primeiro plano. Recebimento individual e início pelo principal são idempotentes por versão. A API valida o vínculo novamente em cada ação.
- Minhas atividades e Agenda exibem apenas a equipe selecionada. As autorizações de foto, documentos e localização são registradas como permissões futuras. Ainda não há preenchimento de formulários, anexos, encerramento nem sincronização de dados offline. Somente a estrutura inicial está disponível sem rede.

## Validação local e limites

PostgreSQL 16 isolado com estruturas de origem simuladas e funções das etapas 02 e 03. Validados criação, reaplicação, isolamento territorial, três modos de distribuição, duplicidade, equipe incompleta, recebimento repetido, início, mudança de data, reprogramação interna, recusa de versão antiga, redistribuição, cancelamento e ausência de modalidade. Interface administrativa simulada em jsdom. Chromium via HTTPS local e Supabase simulado para acesso, atividade, agenda, registro de início, perfil, saída e recarga offline. JavaScript verificado com node --check. Sem validação no Supabase ou Vercel reais, nem em aparelhos físicos. Confirmar cobertura da fiscalização por irregularidade na OCF-05. Os testes não comprovam equivalência dos checklists.

## Reversão

Suspender alterações de agenda, restaurar os arquivos administrativos e móveis anteriores em conjunto e executar o bloco abaixo como proprietário. Preservar colunas, tarefas, programas e movimentos para auditoria. Reativar a entrega reaplicando o SQL e o pacote compatível.

```sql
begin;
revoke execute on function public.sigee_ocf04_admin(integer,jsonb),
 public.sigee_ocf04_acesso(text,uuid,text,text,jsonb) from authenticated;
drop trigger if exists ocf_programa on public.gt_agenda;
commit;
```

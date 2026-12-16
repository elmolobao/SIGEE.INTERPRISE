# SIGEE Campo • OCF-06 | Escolas Extintas

Pacote incremental sobre OCF-05. Base SIGEE.INTERPRISE-main(20261216-175611).zip com OCF-02 a OCF-05 aplicadas. Homologação local. Sem publicação ou acesso à produção.

## Limite operacional antes da implantação

A entrega fica disponível em Ver entrega para leitura. O aceite, a devolução e a aplicação definitiva ao procedimento são da OCF-09. Nenhum registro de visita, contato, documento ou quantidade é gravado automaticamente nas tabelas definitivas. A situação funcional da escola e a situação de recolhimento permanecem inalteradas.

Enquanto a distribuição in loco estiver vigente, a edição concorrente dos itens e das seis respostas oficiais fica bloqueada no banco, inclusive pela Custódia. Depois do envio, a proteção da OCF-05 também impede cancelar ou redistribuir a versão entregue. Não usar esta versão em procedimento real que precise seguir imediatamente ao termo ou ao recolhimento. Homologar com registros fictícios até a integração de conferência. Antes do envio, pode-se cancelar a atribuição com justificativa e reprogramar no procedimento de origem. Não apagar rascunhos para contornar conflito.

## Aplicação em homologação

1. Confirmar as versões 02 a 05 e comparar o ambiente de teste com o esquema usado pelo SQL. Verificar public.extintas_acervo_itens, public.extintas_acervo_recolhimentos, as views privadas fontes e vigentes e as políticas de acesso territorial. Verificar se não existem gatilhos homônimos externos. Manter sigee_ocf fora da API pública. A tabela privada coletas_leg da OCF-05 é reaproveitada como área temporária comum, sem duplicar o acervo.
2. Em janela sem edição, executar sql/OCF-06.sql completo como proprietário do banco. Conferir COMMIT e atualização do cache PostgREST. O script adiciona duas RPCs, funções privadas e três gatilhos. Nenhuma reclassificação de registros anteriores.
3. Atualizar somente os caminhos presentes no ZIP. Aplicar frontend no projeto administrativo e campo na origem exclusiva da PWA, com a API e os arquivos estáticos juntos. Mesmas variáveis da OCF-03. Se o HTML atual tiver outras alterações, trocar somente a versão de js/campo/equipes.js de OCF-05 para OCF-06. Fechar e reabrir as abas sem apagar as chaves da instalação.
4. Conferir login, revogação, troca de equipe e isolamento territorial no ambiente integrado. Verificar Android e iOS reais, capacidade e tamanho dos formulários. A atualização do service worker não salva respostas offline. Aguardar a confirmação de salvamento antes de sair. Mudanças ainda não confirmadas podem ser perdidas ao desconectar.

## Uso e roteiro de aceite

- Abrir o chamado original para que o SIGEE prepare os itens oficiais. Uma lista sem os quatro códigos obrigatórios é recusada para distribuição. Conferir prontuários, diários, atas finais e atas complementares, além dos documentos adicionais. Verificar os códigos PRONTUARIOS, DIARIOS, ATAS_FINAIS e ATAS_COMPLEMENTARES e a marcação de obrigatoriedade nos acervos antigos.
- Para suspeita isolada, programar a inspeção no chamado e distribuir a visita. O técnico principal confirma recebimento e início. Registrar data, localização da escola, desativação, localização do responsável e do acervo, recuperação, diligências e relatório. Se a instituição estiver desativada e o responsável for localizado, preencher nome, telefone, e-mail e prazo de providências. O encaminhamento exibido é indicativo.
- Para inventário, selecionar In loco na programação do recolhimento. Interno (NTE) e ausência de modalidade não liberam o formulário móvel. Para atividade conjunta, selecionar o inventário na distribuição da suspeita. Exigem-se as duas origens válidas, mesma escola, NTE e dia, equipe competente e um principal. A visita preventiva não substitui uma inspeção de suspeita. Uma mudança para interno suspende a combinação anterior. Para continuar somente com a visita, revisar a distribuição antes da entrega.
- Verificar quatro condições e oito formas de acondicionamento. Obrigatórios são contados em caixas. Itens adicionais aceitam caixa, classificador, livro, pasta, envelope, volume, avulso ou outro. Manter a ordem e conferir observações. Informar quantidades inteiras não negativas para os entregues. Zero é aceito. Não entregue fica fora dos totais. Outros documentos podem ser incluídos no rascunho. A retirada de um opcional original é uma solicitação para conferência. É possível desfazê-la. Um novo documento ainda não entregue à Central pode ser retirado diretamente do rascunho.
- Responder às seis perguntas do diagnóstico. Nas cinco primeiras, detalhar toda resposta Parcialmente. Na sexta, detalhar a resposta Sim. Salvar, retomar, conferir a composição e os totais, revisar e enviar. A revisão salva o inventário pendente antes do envio. A gravação automática ocorre após cerca de quatro segundos sem digitação, com rede. A API aceita formulários de até 1 MB de respostas serializadas no banco.
- Conferir na Central em Agenda e distribuição → Ver entrega. Para a atividade conjunta há uma só entrega com os dois blocos. Validar a não duplicação do envio e o bloqueio de edição simultânea. Evidências nesta etapa são textuais. Arquivos e fotos ficam para OCF-07, sincronização offline para OCF-08.

## Testes executados

PostgreSQL 16 isolado com cadastros fictícios, Auth simulado e versões anteriores das funções. Aplicação e reaplicação do SQL, visita isolada, inventário isolado, combinação, rascunho, retomada, repetição do envio, quantidades, documento estranho ao escopo da visita, omissão de item obrigatório, detalhes ausentes, retirada opcional, edição concorrente, mudança para interno e regressão de Legalização. O cenário de composição retornou seis caixas, três livros e duas pastas. Chromium com HTTPS local e Supabase simulado para os formulários de Extintas e Legalização. Central em DOM simulado. Sem homologação ponta a ponta no Supabase e Vercel reais.

## Reversão técnica

Parar os envios. Preservar as coletas e conciliar pendências antes de liberar a edição interna. Restaurar as versões OCF-05 dos arquivos alterados nos dois projetos. Executar como proprietário o bloco abaixo. O painel anterior não interpreta as entregas de Extintas. Manter o histórico para recuperação. Para reativar, aplicar novamente o pacote e o SQL completo.

```sql
begin;
revoke execute on function public.sigee_ocf06_admin(integer,jsonb),
 public.sigee_ocf06_acesso(text,uuid,text,text,jsonb) from authenticated;
drop trigger if exists ocf_modelo_ext on sigee_ocf.tarefas;
drop trigger if exists ocf_itens_ext on public.extintas_acervo_itens;
drop trigger if exists ocf_diag_ext on public.extintas_acervo_recolhimentos;
commit;
```

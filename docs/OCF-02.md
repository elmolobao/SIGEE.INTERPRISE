# SIGEE Campo • OCF-02 | Equipes e competências

Base SIGEE.INTERPRISE-main(20261216-175611).zip. Somente dois pontos acrescentados ao index.html, o botão após a navegação dinâmica e o carregamento do controlador. Se houver nova versão do HTML, incorporar esses dois pontos sem substituir atualizações posteriores.

## Instalação em homologação

1. Conferir no Supabase as relações public.usuarios_sigee e public.perfis_acesso_sigee, os campos usados na visão sigee_ocf.pessoas e o vínculo auth_user_id com auth.uid(). Confirmar que perfis, NTE e permissões são protegidos contra alteração pelo próprio usuário. Confirmar que o esquema sigee_ocf e a função public.sigee_ocf02 estão livres ou pertencem a esta mesma versão. Não expor o esquema privado pela API.
2. Executar sql/OCF-02.sql integralmente como proprietário no SQL Editor de homologação. A migração é transacional. Cria equipes, membros e histórico no esquema privado com RLS e sem acesso direto dos clientes. A visão consulta os usuários existentes. A RPC SECURITY DEFINER verifica a identidade e restringe as operações. Nenhuma alteração nas políticas ou dados dos módulos anteriores.
3. Aplicar frontend/index.html e frontend/js/campo/equipes.js nos caminhos originais. Abrir Operações em Campo acima da saída no menu lateral. Não publicar em produção antes de homologar.
4. Para suspender, remover as duas inserções no HTML e executar REVOKE EXECUTE ON FUNCTION public.sigee_ocf02(integer,jsonb) FROM authenticated; preservar o esquema para auditoria.

## Decisões desta versão

Master seleciona um dos 27 NTEs. Administrador gerencia o próprio NTE. A RPC respeita bloqueios explícitos de pode_editar e usuarios.editar com precedência da exceção individual sobre o perfil de acesso. Na ausência desses controles, prevalece a regra dos dois perfis. Só técnicos ativos, vinculados ao Auth, do território e sem troca de senha pendente entram na lista. Coordenador é um integrante. Competências são da equipe. Uma pessoa pode integrar várias equipes. Área e território são fixos após criação. Inativação mantém vínculos e histórico. Antes de reativar, revisar os integrantes. Cada gravação registra autor, horário, revisão e composição. A consulta do histórico em tela fica para OCF-09.

## Validação

PostgreSQL 16.2 isolado com usuários fictícios e auth.uid() simulado. Migração reaplicada, cadastro, participação múltipla, troca de coordenador, inativação após perda de elegibilidade, reativação e cinco revisões registradas entre duas equipes. Verificados bloqueios de NTE, perfil técnico na gestão, competência incompatível, nome duplicado, coordenador externo, alteração de área e versão vencida. Verificados privilégios de anon e authenticated. JavaScript validado por node --check. Teste de DOM com jsdom, HTML anexado e RPC simulada para cadastro, edição, inativação e saída. Falta verificar layout, políticas reais e autenticação integrada. Não há publicação.

## Regra de descredenciamento para OCF-04 e OCF-06

Exigir modalidade In loco ou Interno (NTE) na programação do inventário. Só distribuir o checklist integral ao dispositivo quando for In loco e houver atividade, técnico, equipe, competência e dispositivo autorizados. Interno permanece no SIGEE. Em atividade conjunta com inventário interno, liberar apenas a visita no dispositivo. Sem modalidade, bloquear distribuição do inventário. Não classificar registros anteriores automaticamente. Mudança após início exige justificativa, histórico e preservação das respostas. Invalidar a versão anterior no servidor e reconciliar rascunhos offline na reconexão. A troca para interno retira somente o acesso àquele inventário. Não alterar o recolhimento. Esta etapa cadastra a competência e ainda não distribui atividades nem altera o formulário.

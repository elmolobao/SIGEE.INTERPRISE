# SIGEE Campo • OCF-03 | Homologação e operação

Pacote incremental sobre OCF-02. Não publicado. Inclui aplicação de campo isolada, API Node, atualização do painel administrativo e migração. O identificador é o registro de uma instalação no navegador. Não é uma comprovação física do hardware.

## 1. Implantação de teste

1. Usar uma cópia de homologação com usuários fictícios, Supabase Auth e OCF-02 aplicada. Verificar no SQL Editor se a função public.sigee_ocf02 existe e se os objetos OCF-03 estão livres ou pertencem a esta versão. Confirmar que o esquema sigee_ocf permanece privado, que os próprios usuários não podem elevar perfil ou NTE e que a função anterior permite o acesso administrativo esperado.
2. Rodar sql/OCF-03.sql inteiro como proprietário. O script transacional cria somente objetos de campo e mantém a chave gerada nas reaplicações. Depois, em sessão restrita do proprietário, executar a consulta abaixo uma única vez para configurar a variável protegida OCF_SECRET. Não compartilhar o resultado, não gravar no Git, não incluir no frontend ou em logs. Restringir acesso aos registros de consultas e parâmetros do banco.

```sql
select chave from sigee_ocf.segredo where unico;
```

3. Aplicar frontend/js/campo/equipes.js e frontend/index.html ao SIGEE administrativo. Se o HTML mudou após OCF-02, basta trocar a versão do script equipes.js de OCF-02 para OCF-03. Preservar os demais ajustes existentes.
4. Na Vercel, usar outro projeto conectado ao mesmo repositório, com Root Directory igual a campo, preset Other, sem build de framework, servindo a raiz e a função api/campo.js. Manter a raiz anterior do SIGEE administrativo. Definir uma origem exclusiva HTTPS estável e protegida para homologação. Não hospedar essa pasta como subdiretório da aplicação principal. A origem dedicada permite limitar a sessão e o service worker. Mudança de origem exige nova ativação.
5. Configurar as quatro variáveis somente no ambiente de servidor do projeto Campo. Não usar service_role.

| Variável | Valor |
|---|---|
| SUPABASE_URL | URL HTTPS do mesmo projeto Supabase do SIGEE de teste, sem barra final |
| SUPABASE_ANON_KEY | Chave pública anon do projeto |
| OCF_SECRET | Os 64 caracteres hexadecimais retornados pela consulta restrita |
| CAMPO_ORIGIN | Origem exata da PWA, com https:// e sem barra final ou caminho |

6. Após autorização de implantação, testar em domínio estável. Confirmar resposta JSON a POST /api/campo, cabeçalhos, ausência de logs de senha, cookie, código e segredo, limites de requisição no provedor e políticas do Auth. Não publicar em produção antes da homologação. Se houver MFA verificado, a versão atual bloqueia a entrada até integrar o segundo fator. Verificar também políticas de CAPTCHA e sessão única do projeto.

## 2. Ativação e revogação

- No celular ou tablet, abrir a origem dedicada e instalar antes de ativar. No Android usar o menu do navegador. No iOS usar Compartilhar e Adicionar à Tela de Início. Abrir pelo ícone instalado.
- No SIGEE, Master ou Administrador habilitado seleciona Operações em Campo, NTE e Dispositivos. Informar nome do aparelho, técnico e uma ou mais equipes ativas das quais ele participa. Gerar e entregar diretamente ao técnico o código de 12 caracteres. Validade de dez minutos. Cinco tentativas incorretas em dez minutos suspendem novas tentativas de ativação desse usuário até sair da janela de limite.
- No aparelho, preencher e-mail, senha e código. Nos próximos acessos deixar o campo de código vazio. A chave privada não exportável permanece no IndexedDB. A sessão tem duração máxima de uma hora, limitada também pelo token do Supabase. O logout remove a sessão e preserva a autorização da instalação.
- Na Central, atualizar a lista e conferir registro, técnico, equipes, ativação e último acesso. Última sincronização permanece vazia até haver transferência de atividades. Revogar encerra a autorização desse registro. A API rejeita a próxima consulta. A tela em primeiro plano consulta a cada minuto e ao retornar à página. Sem rede, só a estrutura visual inicial fica disponível. Nenhuma garantia de apagamento remoto de aparelho desconectado.
- Uma instalação tem um vínculo ativo por vez. Para trocar de técnico ou de conjunto de equipes, revogar o anterior e gerar outro código. Limpar dados do navegador, trocar de navegador ou reinstalar pode exigir nova autorização. Revogar registros perdidos. O código anterior não é recuperável.
- O escopo desta etapa é autenticação, dispositivo, seleção de equipe e perfil. Os menus de atividades, agenda, sincronização e histórico informam sua etapa futura. Ainda não há envio de escolas nem checklist. Na OCF-04 e OCF-06, para descredenciamento, liberar inventário apenas com modalidade In loco, respeitando a atribuição. Interno (NTE) fica no SIGEE.

## 3. Verificação e reversão

Testes locais em PostgreSQL 16 com Auth simulado e dados fictícios cobriram reaplicação, território, ativação, código vencido, reutilização, limite, desafio repetido, segredo inválido, equipe inativa, acesso e revogação. Chromium com HTTPS local e Supabase simulado exercitou login, assinatura, consulta, perfil, saída e recarga offline em dimensões de celular e tablet. Painel testado com DOM e RPC simulada. Pendentes testes ponta a ponta no Supabase e Vercel reais, aparelhos físicos Android e iOS, política de retenção de eventos e avaliação de segurança e privacidade antes da produção.

Para suspender o Campo, desativar o projeto específico e revogar a execução das funções abaixo como proprietário. Restaurar os dois arquivos administrativos da OCF-02. Preservar registros e eventos. Para rotação emergencial, substituir o segredo protegido no banco por outro aleatório de mesmo formato e atualizar OCF_SECRET na Vercel. A troca invalida os cookies existentes.

```sql
revoke execute on function public.sigee_ocf03_admin(integer,jsonb),
 public.sigee_ocf03_acesso(text,uuid,text,text) from authenticated;
```

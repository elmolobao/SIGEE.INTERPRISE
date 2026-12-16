# SIGEE Campo • OCF-07 | Evidências de campo

Entrega incremental sobre a OCF-06. Sem publicação, acesso à produção ou alteração de cadastros. A OCF-05 foi informada como publicada. Confirmar a instalação da OCF-06 antes desta etapa.

## Instalação em homologação

1. Conferir as etapas 02 a 06 no mesmo banco de teste, especialmente a chave composta de sigee_ocf.coletas_leg, as funções de acesso, os vínculos de usuário, permissões territoriais, regras de autenticação e o isolamento do esquema privado. Não expor sigee_ocf no PostgREST.
2. Em janela sem edição, executar sql/OCF-07.sql como proprietário. Conferir COMMIT e atualização do cache. O script cria a tabela privada de evidências, funções auxiliares, um gatilho de integridade e duas RPCs. Não migra anexos anteriores. Não usa service_role.
3. Aplicar somente os arquivos presentes no pacote nas respectivas raízes. No SIGEE principal atualizar frontend. Se o HTML foi alterado posteriormente, mesclar apenas a versão de js/campo/equipes.js para OCF-07. Na origem isolada da PWA aplicar campo, incluindo api/campo.js e vercel.json. As quatro variáveis da OCF-03 continuam válidas. Verificar cabeçalhos em HTTPS, com câmera e localização limitadas à própria origem e microfone desativado. Reabrir a PWA sem limpar os dados da instalação.
4. Homologar em aparelhos reais e confirmar limites de requisição, permissões, desempenho, armazenamento e procedimentos de segurança antes da produção.

## Como utilizar

- Em Agenda e distribuição, escolher os recursos por atividade. FOTO habilita câmera e seleção de imagem. DOC habilita PDF. GPS habilita registro pontual de coordenadas. Sem recurso autorizado, o painel de anexos não aparece. A permissão do servidor é conferida independentemente da interface.
- No aparelho, o principal recebe a atividade, registra o início e abre o formulário. Salvar o rascunho antes de anexar. No final do formulário, escolher atividade geral ou item específico. A lista acompanha o rascunho salvo e inclui itens regulatórios, requisitos de fiscalização, irregularidades selecionadas, ciência, acordo, perguntas da visita, documentos ativos e os seis itens de diagnóstico, conforme a modalidade. Registrar descrição opcional de até 500 caracteres.
- Usar câmera solicita a câmera traseira pelo seletor nativo. O comportamento depende do navegador. Imagens JPEG, PNG ou WebP de até 20 MiB são redesenhadas no navegador, com lado maior limitado a 1920 pixels, e enviadas em JPEG sem copiar os metadados originais. A imagem é uma cópia processada. Documentos PDF são enviados sem conversão. Não há suporte direto a HEIC ou arquivos de escritório.
- Registrar localização solicita confirmação e permissão do sistema. O registro contém latitude e longitude arredondadas a cinco casas, precisão informada pelo navegador e hora de registro do servidor. Não existe monitoramento contínuo. O registro não comprova presença física por si só.
- Até 10 evidências por versão, incluindo posições. Máximo de 2 MiB por arquivo após processamento. Confirmar vínculo antes de fechar a tela. Remover um anexo exclui seu conteúdo do rascunho e preserva o evento de auditoria. Para renomear ou retirar um item vinculado, remover antes sua evidência. A revisão exibe os anexos. A entrega bloqueia mudanças. Uma nova versão da distribuição não recebe automaticamente anexos da anterior.
- Na Central, usar Ver entrega. A gestão autorizada consulta dados de registro e pode baixar foto ou PDF após envio. Os downloads são conferidos por SHA-256. Usar apenas dispositivo institucional protegido para arquivos baixados. Não compartilhar por canais pessoais.
- Valem as restrições de edição do inventário in loco da OCF-06. Aceite, devolução e integração definitiva pertencem à OCF-09. A captura e o envio de evidências nesta versão dependem de conexão. A OCF-08 tratará a fila local. Não utilizar dados reais na homologação.

## Arquitetura e cuidados

A implementação guarda os binários em bytea no PostgreSQL privado do Supabase, com RLS, privilégios diretos revogados e operações transacionais. Essa escolha evita expor links ou exigir credenciais administrativas na PWA. Não é preciso criar bucket. O limite por versão corresponde a até 20 MiB de binários, além dos metadados, índices e backups. Dimensionar o espaço, custo e retenção de versões antigas antes da expansão aos 27 NTEs. Se o volume justificar, avaliar migração para Storage privado com os mesmos controles. Não há rotina automática de descarte nesta entrega.

A API valida tamanho e marcadores de formato e recusa alguns recursos ativos de PDF. A checagem de formato e o hash não substituem inspeção antimalware. Prever controle de arquivos e proteção do dispositivo de download. Restringir logs de corpo de requisição, parâmetros de RPC e respostas no ambiente de hospedagem. Revisar minimização, base de tratamento, acesso, retenção, descarte e proteção de dados de estudantes e representantes. Não há certificação de conformidade nesta etapa.

## Testes realizados

Chromium com HTTPS local, API Node, ponte local para PostgreSQL 16 e autenticação simulada. Testados login, recebimento, início, rascunho, foto via arquivo de teste no seletor de captura, download, PDF gerado para teste, posição simulada, remoção, retomada e entrega conjunta. No banco foram verificados permissão ausente, alvo inválido, coordenadas inválidas, duplicidade, vínculo de documento, bloqueio após envio, consulta de outro território, download administrativo e aparelho revogado. Testes complementares de Legalização e da Central com dados fictícios. Não foram testados câmera física, GPS real, PostgREST hospedado, Supabase Auth real, Vercel ou instalação em Android/iOS.

## Reversão

Suspender novas coletas. As versões anteriores não exibem as evidências. Não permitir conclusão de rascunhos com anexos em uma versão que não permita revisá-los. Preservar dados e trilhas. Restaurar frontend e campo da OCF-06, inclusive os cabeçalhos anteriores de campo/vercel.json (originais da OCF-03). Revogar acesso às RPCs desta etapa como proprietário. Manter o gatilho de integridade enquanto houver vínculos.

```sql
begin;
revoke execute on function public.sigee_ocf07_admin(integer,jsonb),
 public.sigee_ocf07_acesso(text,uuid,text,text,jsonb) from authenticated;
commit;
```

Para reativar, reaplicar SQL e arquivos compatíveis em conjunto.

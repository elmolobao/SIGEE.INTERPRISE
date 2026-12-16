# SIGEE Campo | Revisão das etapas 05 e 06 sobre a versão 07

A revisão encontrou listas de opções e perguntas repetidas no aplicativo e na conferência administrativa. Isso permitia divergências em relação ao SIGEE. O pacote remove essas listas das telas de Campo e usa as definições fornecidas pelo servidor. Não cria tabelas, modelos de checklist ou cadastros de itens.

## Origem dos dados

| Procedimento | Fonte existente |
| --- | --- |
| Inspeção regulatória | legalizacao_inspecao_itens |
| Inspeção fiscalizatória | legalizacao_irregularidade_checklist |
| Inventário | extintas_acervo_itens |
| Orientação, visita, diagnóstico e opções fixas | HTML e JavaScript dos módulos originais, extraídos pelo verificador |

Os itens do banco são consultados ao montar o modelo. Para os campos fixos, o SQL inclui uma representação gerada a partir dos arquivos originais. Alterar apenas o HTML ou JavaScript em produção não atualiza essa representação. A versão considera as definições aplicáveis à atividade. Em caso de divergência de versão, preserve o rascunho e confira a origem antes de reenviar.

O inventário no descredenciamento continua condicionado à escolha da modalidade. Somente in loco permite a liberação ao dispositivo. Interno permanece no SIGEE. A revisão também impede finalizar uma visita com indicação de recuperação sem localização do acervo.

O envio mantém a coleta para conferência. A liberação automática a partir da etapa de origem e o retorno definitivo ao processo para continuidade do fluxo ainda são pendências das etapas 08 e 09. Não trate o envio como conclusão administrativa.

## Aplicação

1. Confirme a instalação sequencial das etapas OCF-02 até OCF-07 e guarde os arquivos e definições SQL em uso. Este pacote é incremental.
2. Em uma cópia completa do projeto, mescle os arquivos nos caminhos do ZIP. Se o index.html já tiver evoluído, preserve as mudanças posteriores e ajuste a versão de equipes.js para OCF-REV-01.
3. Na raiz, execute `python tools/revisar_origem.py` com Python 3.10 ou superior. O SQL fornecido já foi gerado para as fontes recebidas. Se houver divergência, revise as diferenças antes de aplicar.
4. Em homologação, execute sql/OCF-REV-01.sql com o proprietário das funções. Em seguida publique frontend e campo juntos. Feche e reabra o aplicativo conectado para atualizar o cache. Preserve rascunhos locais.
5. Confira as modalidades de inventário, a atribuição ao técnico, a abertura, o salvamento, a reabertura e o envio para conferência. Compare as opções com as telas de origem antes da publicação em produção.

Para futuras alterações compatíveis nos campos fixos, execute `python tools/revisar_origem.py --atualizar`, confira a diferença no SQL, execute novamente a verificação e reaplique o SQL revisado em homologação. Preserve evoluções posteriores das funções. Mudanças estruturais ou de regras exigem revisão dos validadores e das telas. O verificador cobre os campos mapeados.

Para reverter, restaure em conjunto as versões anteriores das telas e das funções modelo_leg, validar_leg, modelo_campo e validar_ext. Preserve os dados e anexos.

## Verificação realizada

Testes locais com dados sintéticos em PostgreSQL e navegador, autenticação simulada, três modalidades de Legalização, visita com inventário, anexos, validação de recuperação e conferência administrativa. Uma opção temporária de orientação confirmou a propagação após regenerar e aplicar o SQL. O pacote contém as opções originais. Não houve execução no banco de produção nem publicação.

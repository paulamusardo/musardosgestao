# Calendário no painel compartilhado

## Objetivo
Permitir que qualquer pessoa com o link público alterne entre o Kanban e um calendário mensal do projeto, sem precisar entrar.

## O que será feito
- Adicionar abas **Kanban** e **Calendário** no topo do painel compartilhado.
- Exibir no calendário todas as atividades do projeto que tenham prazo, inclusive as concluídas.
- Permitir navegar entre meses, voltar para hoje e abrir um dia para ver todas as atividades, com rolagem quando necessário.
- Abrir os mesmos detalhes completos do card ao clicar em uma atividade do calendário.
- Manter toda a visualização pública somente leitura.

## Detalhes técnicos
- Reaproveitar os dados já entregues pelo link público; nenhuma nova permissão será aberta no banco.
- Montar a grade mensal com `date-fns` e idioma português, seguindo o calendário interno existente.
- Preservar a visualização Kanban atual e os links já criados.

## Verificação
- Testar a troca entre Kanban e calendário.
- Confirmar navegação de meses, lista completa por dia e abertura dos detalhes.
- Confirmar que o link funciona sem login e não oferece ações de edição.

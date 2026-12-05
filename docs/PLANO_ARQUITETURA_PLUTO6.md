# Plano de Evolução Arquitetural — PLUTO 6

## Premissas Fixas do Projeto
- **Tabuleiro:** Grid tático em **Top-Down 2D** com **movimento octagonal (8 direções: n, ne, e, se, s, sw, w, nw)**.
- **Sistema de Dados:** **100% d6** (incluindo Dado Selvagem e RNG injetável para testes e reprodução).
- **Arquitetura Atual:** `src/rules/`, `src/spatial/`, `src/engine/`, `src/data/`, `data/` e `tests/` (30/30 testes passando).

## O Que Vamos Implementar (Aprendizados Aplicáveis)
1. **Fluxo centralizado de resolução e eventos de ação:**
   - Garantir que ações passem por validações consistentes (estado do turno, condições, alcance/posição no grid 2D e custo/desconto de recursos) e retornem resultados estruturados com eventos claros (ex.: `CharacterMoved`, `DamageApplied`, `ConditionApplied`, `SpellCast`, `TurnEnded`).
2. **Pipeline organizado de modificadores:**
   - Centralizar modificadores de condições, flanqueamento, terreno, itens e efeitos em regras previsíveis em vez de espalhar `if` soltos pela lógica de combate.
3. **Qualidade e padronização dos catálogos (`data/` + `src/data/dataLoader.js`):**
   - Manter fontes únicas de verdade em YAML/JSON com validação de esquema, normalização, cache em memória e proteção do molde original (`Object.freeze`).
   - Expandir gradualmente novos catálogos (como monstros em `data/monsters/*.yml`, raças, vantagens e desvantagens) seguindo a mesma validação.
4. **Rastreabilidade de regras e testes integrados:**
   - Manter correspondência clara entre regras do sistema, módulos em `src/` e testes em `tests/` (unitários + cenários integrados de turno, condições e grid 2D).

## O Que Não Vamos Fazer Agora (Evitar Excesso de Complexidade)
- **Não fragmentar em dezenas de subpastas** (`application/`, `domain/`, `infrastructure/`, `presentation/`, `turn/`, `core/` etc.) antes de haver necessidade real no código.
- **Não reescrever o balanceamento ou regras centrais** por conta própria sem solicitação explícita.
- **Não adicionar coordenada `z` global em tudo** no tabuleiro Top-Down 2D sem necessidade; tratar elevação/voo/salto apenas onde a mecânica exigir.
- **Não criar 6 pastas separadas de teste** agora; manter a suíte em `tests/` cobrindo regras, grid e cenários integrados.

## Próximos Passos
1. Padronizar retorno de eventos/resultados nas ações principais do motor.
2. Expandir os catálogos de dados com validação no `dataLoader.js`.
3. Seguir implementando o conteúdo e as mecânicas do PLUTO 6 com base nos testes.

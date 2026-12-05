# Auditoria T?cnica para DeepSeek ? PLUTO6 Motor Zero (Checkpoint 4)

> **Prop?sito deste documento:** Este arquivo ? um prompt-dossi? t?cnico pronto para ser colado diretamente no **DeepSeek** para auditoria de arquitetura, regras de RPG, edge cases no `dispatchAction`, contratos de eventos para UI Top-Down 2D e riscos de mutabilidade/acoplamento.

---

## 1. Marco Atual do Projeto
- **Reposit?rio:** `Plutoloko/PLUTO6_Motor_Zero` (branch `main`)
- **Marco atingido:** **Checkpoint 4 Conclu?do** ? Superf?cies interativas (`flammable`, `slippery`, `hazard`) e propaga??o de eventos integradas ao `dispatchAction`.
- **Estado da su?te de testes:** **75/75 testes passando** (`npm test` via `node --test tests/*.test.js`).
- **Pr?ximo passo planejado:** **Demo UI Top-Down 2D** (camada visual desacoplada consumindo o estado e os `events` emitidos pelo motor).

---

## 2. Arquitetura Modular Atual
- `src/spatial/`:
  - `grid.js`: dist?ncia Chebyshev (diagonais = 1), custo de terreno dif?cil, ocupa??o de criaturas (incluindo `2x2`), flanqueamento em melee (incluindo diagonais opostas; n?o aplica ? dist?ncia), Ataques de Oportunidade (AoO) ao sair de 1 casa (n?o dispara ao circular adjacente nem ao desengajar, voar, teletransportar ou em movimento for?ado), levantar de *Ca?do* (`ceil(MovMax / 2)`), Salto Mundano (alvo >= 5; sucesso 2c; falha 1c, gasta 2c e cai *Ca?do*), eleva??o, cobertura (`half`, `threeQuarters`, `total`) e voo (teto de 10, custos de decolagem/pouso e alcance vertical em melee).
  - `surfaces.js`: superf?cies `flammable` (igni??o e propaga??o em cadeia para c?lulas adjacentes convertendo para `hazard`), `slippery` (aplica `prone` ao entrar sem voar) e `hazard` (aplica dano ao entrar sem voar).
- `src/engine/`:
  - `turnEngine.js`: valida??o e execu??o de turno/a??es via `dispatchAction(action, context)` (`MOVE`, `STAND_UP`, `JUMP`, `GUARD`, `PLANT_FEET`, `DISENGAGE`, `ATTACK`, `CAST_SPELL`, `END_TURN`) e hooks de superf?cie/eventos.
  - `events.js`: constru??o e anexa??o de eventos estruturados (`CharacterMoved`, `OpportunityAttackTriggered`, `SurfaceTriggered`, `SurfaceHazardTriggered`, `SurfaceIgnited`, `SurfacePropagated`, `SpellCast`, `TurnEnded`, etc.).
- `src/rules/` e `src/data/`:
  - Cat?logo das 15 condi??es oficiais sem mutar atributos base, Dado Selvagem (apenas 1 dado explode no 6), erro em 1 natural em ataque f?sico, Esquiva (empate favorece atacante; 6 dobra H), concentra??o (metade do dano arredondada para baixo, m?n. 5; nova concentra??o encerra anterior), regra de morte e lacaios, chefes, invoca??es/fus?es, itens m?gicos, descanso curto, f?ria, progress?o PE e carregamento de magias em YAML com cache e prote??o de molde.

---

## 3. Pontos de Auditoria Solicitados ao DeepSeek
1. **Consist?ncia de Regras vs. Execu??o (`turnEngine.js` + `surfaces.js` + `grid.js`):**
   - Verifique a ordem de execu??o e poss?veis conflitos entre deslocamento (`MOVE` e `JUMP`), AoO, superf?cies (`slippery` aplicando `prone`, `hazard` causando dano) e condi??es/recursos do turno.
   - Avalie como ataques e magias com elemento de fogo (`element: "fire"`) interagem com superf?cies `flammable`, alvos, cobertura, ?rea e propaga??o em cadeia.
2. **Contrato de Eventos para UI Top-Down 2D:**
   - Audite os payloads, nomes e ordem dos eventos emitidos por `dispatchAction` para garantir que uma UI Top-Down 2D consiga animar movimentos, superf?cies, condi??es e dano sem duplicar l?gica de regra no frontend.
3. **Mutabilidade, Estado Compartilhado e Edge Cases:**
   - Identifique riscos de muta??o indevida em `map.cells` / `map.tiles`, `turnState`, `actor` ou `combatants`, al?m de casos extremos (ex.: `altitude > 0`, `hp <= 0`, destinos inv?lidos ou repeti??o de a??es).
4. **Plano de Implementa??o para a Demo UI Top-Down 2D:**
   - Proponha a arquitetura m?nima e segura para a Demo UI antes de avan?ar para refinamentos adicionais.

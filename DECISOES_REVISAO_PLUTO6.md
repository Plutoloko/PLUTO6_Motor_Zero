# DECISÕES OFICIAIS DE REVISÃO — PLUTO 6 (v3.1.1)

> **Documento-Mestre de Regras Fechadas.**  
> Regra-mestra: 100% d6 (nunca d4, d20 ou outros dados) · Características: F, H, R, PdF, A · Turno: Maior, Menor e Movimento.  
> Nada na base muda sem aprovação explícita.

---

## BLOCO 1 — Turno, Grid, Movimento, Reações, Flanquear, Desengajar e Salto (FECHADO)

### Pergunta 1 — Desengajar (Ação Maior → Menor com "ágeis")
- **Pergunta:** Qual critério exato o código deve usar para reduzir Desengajar para Ação Menor?
- **Decisão (1A ajustada):** Desengajar custa **Ação Maior** por padrão. Cai para **Ação Menor** apenas para quem tiver `Aceleração`, `Teleporte`, ou pertencer a **raças pequenas** (`Halflings`, `Gnomos`, `Goblins`, `Kobolds`).

### Pergunta 2 — Guarda (+2 FD, Ação Menor) + Movimento
- **Pergunta:** Ativar Guarda exige 0 casas andadas antes e trava o movimento depois?
- **Decisão (2A):** Sim. Exige **`0` casas andadas** para ativar **e trava o movimento pelo resto do turno** (não pode usar Guarda e andar depois).

### Pergunta 3 — Combo "Plantar os Pés" (Mov → Menor) + Guarda
- **Pergunta:** Ficar parado permite combinar Guarda + trocar Movimento por outra Ação Menor?
- **Decisão (3B):** **Bloqueado.** Usar `Guarda` já consome a condição de "não se mover" e impede converter o Movimento em uma Ação Menor extra no mesmo turno.

### Pergunta 4 — Falha no Salto Mundano de 2 casas (F ou H + 1d6 ≥ 5)
- **Pergunta:** O que acontece ao falhar no teste de salto de 2 casas?
- **Decisão (4A):** Percorre apenas **1 casa**, consome as **2 casas de movimento** e termina **Caído** (ou cai no fosso/obstáculo).

### Pergunta 5 — Flanqueamento (+1 FA e +1 Disputas)
- **Pergunta:** Vale só para corpo a corpo ou também à distância? Diagonais opostas contam?
- **Decisão (5A):** Vale **apenas para ataques corpo a corpo (melee/toque)**, e **diagonais opostas contam** normalmente (Chebyshev).

### Pergunta 6 — Ataque de Oportunidade (AoO) ao circular
- **Pergunta:** Andar ao redor de um inimigo mantendo-se adjacente (1c) provoca AoO?
- **Decisão (6A):** **Não.** Andar mantendo-se adjacente (1c) não provoca AoO; o gatilho dispara apenas ao **sair de 1c** sem Desengajar, Teleporte, Voo ou movimento forçado.

### Pergunta 7 — Levantar-se (Caído) — Arredondamento de ½ Movimento Máximo
- **Pergunta:** Como arredondar metade do Movimento Máximo ao se levantar?
- **Decisão (7A):** **Arredondar para cima** (`Math.ceil(movMax / 2)`), mínimo de **1 casa**.

### Resumo para Código (`turnState` — Bloco 1)
- `canDisengageAsMinor`: vantagem `Aceleração` ou `Teleporte`, ou raça em `["Halfling", "Gnomo", "Goblin", "Kobold"]`.
- `activateGuard()`: exige `movementSpent === 0 && !extraMinorFromMove`; marca `isGuarding = true` e bloqueia tanto movimento restante quanto `Plantar os Pés`.
- `plantFeet()` (`Mov → Menor`): exige `movementSpent === 0 && !isGuarding`.
- `standUp()`: custa `Math.max(1, Math.ceil(movementMax / 2))`.
- `leap2Cells()`: teste `F` ou `H + 1d6 >= 5`; falha = anda 1c, gasta 2c, aplica `Caído`.
- `isFlanking`: apenas `melee/touch`, inclui diagonais opostas.
- `triggersAoO`: apenas ao sair da adjacência (`dist <= 1` → `dist > 1`).

---

## BLOCO 2 — Testes, Ataque, Defesa e Esquiva (FECHADO)

### Pergunta 1 — Empate na Esquiva (H + Bônus + 1d6 vs FA)
- **Pergunta:** Quem vence em caso de empate na Esquiva?
- **Decisão (1B):** Empate favorece o **Atacante** (`Esquiva > FA` para evitar o golpe).

### Pergunta 2 — Falha Crítica (1 natural) em Ataque Físico (1d6)
- **Pergunta:** Tirar 1 natural no ataque físico erra automaticamente?
- **Decisão (2A):** **Sim.** Erro automático (`0` de dano, mesmo se `FA > FD`).

### Pergunta 3 — Crítico (6 natural) na Esquiva
- **Pergunta:** Tirar 6 natural no dado de Esquiva tem efeito especial?
- **Decisão (3B):** **Sim.** Dobra `H` naquela Esquiva (`effectiveH = H * 2`).

### Pergunta 4 — Dado Selvagem (1d6!) em Magias com Múltiplos Dados
- **Pergunta:** Em magias `2d6!`, `3d6!`, apenas 1 dado é Selvagem ou todos?
- **Decisão (4A):** **Apenas 1 dado** da rolagem é o Dado Selvagem (só ele explode infinitamente no `6` e ativa Instabilidade no `1`, reduzindo potência final à metade, mín. `1`). Os demais dados são `1d6` comuns.

### Pergunta 5 — Regra de Morte (0 PV)
- **Pergunta:** Substituir a tabela clássica pela regra simplificada?
- **Decisão (5A):** **Sim (Regra Simplificada):**
  - `1` (Falha Crítica): retorna de pé com **1 PV** e condição **`disoriented`**.
  - `2–5`: cai **inconsciente / derrotado** (0 PV).
  - `6` (Crítico): estado crítico — **morre na próxima rodada se não for curado**.
  - Sofrer dano a 0 PV exige novo Teste de Morte (adota-se o pior resultado).

### Pergunta 6 — Cobertura e Arredondamento na Concentração
- **Pergunta:** Onde vale Cobertura e como arredondar metade do dano na Concentração?
- **Decisão (6A):** Cobertura (`½: +1/+1`, `¾: +2/+2`) vale para **ataques à distância** (e melee apenas se houver barreira física entre os combatentes). Metade do dano na Concentração (`R + 1d6 >= max(5, floor(dano / 2))`) arredonda **para baixo**.

---

## REGRA DE FLUXO E VERSIONAMENTO
- **Registro Obrigatório:** Toda alteração ou ajuste de regra (mesmo pequeno) deve ser gravada imediatamente em `DECISOES_REVISAO_PLUTO6.md` e sincronizada no repositório `PLUTO6_Motor_Zero`.

---

## ARQUITETURA DO MOTOR (`PLUTO6_Motor_Zero`)
- **Constantes centralizadas:** `config.js` concentra valores de regras (`GUARD_FD_BONUS`, `CONCENTRATION_MIN_TARGET`, `SMALL_AGILE_RACES`, etc.).
- **Lógica pura separada de logs:** Funções retornam objetos com `{ ..., logs }` e aceitam `rng` injetável para compatibilidade tanto com terminal quanto com HTML/JS.
- **Testes automatizados:** `npm test` (`node --test tests/*.test.js`) valida as regras pétreas de forma determinística.

# PLUTO 6 — Motor de Combate (v3.1.1)

Motor tático de combate em **JavaScript (Node.js)** construído do zero para o sistema **PLUTO 6 (v3.1.1)**, focado em fidelidade matemática às regras oficiais, lógica pura separada de logs (pronta para terminal e HTML/JS) e testes automatizados determinísticos.

## Pilares do Sistema
- **100% d6:** Apenas dados de 6 faces (`1d6` padrão e `Xd6!` com 1 Dado Selvagem para magias).
- **Atributos Base:** `F` (Força), `H` (Habilidade), `R` (Resistência), `A` (Armadura), `PdF` (Poder de Fogo).
- **Economia de Turno:** Ação Maior, Movimento Fracionado (`Y + H`), Ação Menor, 1 Reação Tática + pool de `H` Esquivas.
- **Matriz Elemental:** `0×` (Imune), `½×` (Resistência), `1×` (Normal) e `2×` (Fraqueza).

## Estrutura do Projeto
- `config.js` — Constantes centrais das regras fechadas (Blocos 1 a 4).
- `character.js` — Fábrica de personagens (`createCharacter`) com atributos, PV/PM (`R × 5`), bônus de esquiva, matriz elemental, condições e flag de Chefe.
- `dice.js` — Motor de rolagens (`rollD6`, `rollWildD6` com 1 Dado Selvagem que explode no `6` e ativa Instabilidade no `1`) com suporte a RNG injetável.
- `combat.js` — Ataque físico (`FA`, `1` natural = erro automático), Defesa (`FD` + Guarda + Cobertura), Esquiva de Alto Risco (`Esquiva > FA`, `6` dobra `H`, falha desconta apenas `A`), pipeline de dano elemental, Concentração (`floor(dano / 2)`, mín. `5`) e Regra de Morte (0 PV).
- `resources.js` — Economia de PM (descontos acumulados, piso `1 PM`), Descanso Curto/Longo, gatilhos e teste de Fúria, Regeneração (salva do estado crítico) e Preço Biológico do Poder Oculto (isento de Concentração).
- `progression.js` — Template de Chefes (`+50%` PV, `+2` Anti-Stun-Lock contra perda de turno, Teste de Morte), Itens Mágicos (3 slots, teto `+2`) e Progressão por PE (`10 PE = +1 PP`, `20 PE` para atributo `6–7` no teto Ningen, `2 PE` magia extra).
- `tests/` — Suíte automatizada com `node --test` (`core.test.js`, `resources.test.js`, `progression.test.js`).
- `DECISOES_REVISAO_PLUTO6.md` — Registro oficial de todas as decisões de regras fechadas.

## Como Testar no Terminal
Requer **Node.js** instalado:

~~~~bash
npm test
~~~~

Para rodar uma simulação rápida de combate no terminal:

~~~~bash
node combat.js
~~~~

## Progresso da Revisão (v3.1.1)
- [x] **Bloco 1:** Turno, Grid, Movimento, Reações, Flanquear, Desengajar e Salto
- [x] **Bloco 2:** Testes, Ataque, Defesa e Esquiva
- [x] **Bloco 3:** Vantagens, Desvantagens e Recursos
- [x] **Bloco 4:** Monstros, Chefes e Progressão

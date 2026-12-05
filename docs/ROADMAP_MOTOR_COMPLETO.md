# Roadmap Oficial do Motor Completo ? PLUTO6 Motor Zero

> **Diretriz de Projeto:** A camada de **UI Top-Down 2D est? congelada** at? que 100% das regras centrais do PLUTO 6 estejam implementadas, integradas no `dispatchAction` e validadas por testes automatizados.
> **Marco Base Atual:** Checkpoint 4 Conclu?do (75/75 testes passando).

---

## Checkpoint 5 ? Movimento Multi-Passo, Linha de Vis?o e Manobras T?ticas
- **Objetivo:** Fechar toda a camada t?tica de grid e manobras universais de combate.
- **Entregas:**
  - `MOVE` multi-passo (caminho casa a casa): valida ocupa??o, terreno dif?cil, AoO e superf?cies em cada c?lula percorrida, interrompendo imediatamente em queda (`prone`), `0 PV` ou bloqueio.
  - Movimento fracionado (dividir deslocamento antes e depois de agir).
  - Linha de Vis?o (LoS) e ilumina??o: bloqueio real por `cover: "total"`, escurid?o m?gica/natural e sentidos especiais.
  - Manobras t?ticas no `dispatchAction`: Empurrar/Derrubar (disputa `F vs F` com intera??o com eleva??o/queda e superf?cies), Choque de Energia, Sacrif?cio Heroico, alcance de `PdF` e regra opcional de Muni??o Limitada.
- **Arquivos alvo:** `src/spatial/grid.js`, `src/spatial/los.js`, `src/engine/turnEngine.js`, `tests/maneuvers.test.js`.

---

## Checkpoint 6 ? Cria??o de Personagem (PP) e Escalas de Poder
- **Objetivo:** Garantir que toda ficha criada pelo motor respeite as regras de pontua??o e escalas.
- **Entregas:**
  - `characterBuilder.js`: or?amento de PP (5?20 PP), teto de atributos por patamar (3/4/5 incluindo b?nus raciais), limite de desvantagens na cria??o, Aptid?es (1 PP) e regra `R=0` (1 PV / 1 PM).
  - `scales.js`: Escalas de Poder (`Ningen`, `Sugoi`, `Kiodai`, `Kami`) com multiplicadores `?10` e resolu??o entre escalas diferentes.
- **Arquivos alvo:** `src/rules/characterBuilder.js`, `src/rules/scales.js`, `tests/characterBuilder.test.js`.

---

## Checkpoint 7 ? Ra?as (Vantagens ?nicas) e Per?cias
- **Objetivo:** Trazer o cat?logo completo de ra?as e o sistema das 11 per?cias para o motor.
- **Entregas:**
  - Cat?logo validado em `data/races/` para as 32 ra?as nos 4 n?cleos do PLUTO 6 (b?nus, aptid?es, deslocamento `Y`, vis?o, pacotes de vantagens/desvantagens, imunidades e vulnerabilidades).
  - Motor das 11 Per?cias e especializa??es (`src/rules/skills.js`): testes F?ceis/M?dios/Dif?ceis, modificadores de tra?os, Furtividade em disputa, Medicina/Primeiros Socorros e a??es t?ticas de per?cia em combate.
- **Arquivos alvo:** `data/races/`, `data/skills/`, `src/rules/skills.js`, `src/data/dataLoader.js`, `tests/racesSkills.test.js`.

---

## Checkpoint 8 ? Motor de Vantagens e Desvantagens
- **Objetivo:** Substituir regras soltas por um pipeline unificado de tra?os (vantagens e desvantagens).
- **Entregas:**
  - Cat?logo validado das 50+ vantagens (Acelera??o, Ataque Especial + progress?o e modificadores, Ataque/Tiro M?ltiplo, Deflex?o, Reflex?o, Paralisia, Teleporte, Invisibilidade, ?rea de Batalha, Arena, Forma Alternativa, Separa??o, Toque de Energia, Energia Extra/Vital, etc.).
  - Cat?logo validado das 17 desvantagens (C?digos de Honra, Assombrado, Fetiche, Insano/Fobias, Interfer?ncia M?gica, Restri??o de Poder, Poder Vingativo, Ponto Fraco, etc.).
- **Arquivos alvo:** `data/advantages/`, `data/flaws/`, `src/rules/traits.js`, `tests/traits.test.js`.

---

## Checkpoint 9 ? Grim?rio Completo em YAML e Efeitos M?gicos
- **Objetivo:** Expandir `data/spells/` dos 3 exemplos atuais para o Grim?rio completo do PLUTO 6.
- **Entregas:**
  - Migra??o estruturada das magias em arquivos `.yml` individuais com valida??o de esquema no `dataLoader.js`.
  - Resolu??o de ?reas geom?tricas (cone, linha, raio, esfera), gera??o/altera??o de superf?cies por magia (`Criar P?ntano`, `Terreno Escorregadio`, `Escurid?o`, `Luz`), cancelamento, maldi??es e controle de dura??o sustent?vel/permanente.
- **Arquivos alvo:** `data/spells/*.yml`, `src/rules/magic.js`, `src/spatial/areas.js`, `tests/grimoire.test.js`.

---

## Checkpoint 10 ? Orquestrador de Encontro e Loop de Rodadas
- **Objetivo:** Unificar todos os m?dulos em um gerenciador completo de combate e campanha.
- **Entregas:**
  - `encounterEngine.js`: gerenciamento de fila de iniciativa, virada autom?tica de turno/rodada, decaimento de dura??es, efeitos de in?cio/fim de turno, janela de rea??es fora do turno e serializa??o completa de estado/replay.
- **Arquivos alvo:** `src/engine/encounterEngine.js`, `tests/encounter.test.js`.

---

## Fase Final (Ap?s Checkpoint 10) ? UI Top-Down 2D
- Conex?o da interface visual desacoplada consumindo exclusivamente o `encounterEngine`, `dispatchAction` e o stream de `events`.

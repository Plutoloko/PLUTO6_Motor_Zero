---

## Camada Espacial e Ambiental Ativa (Estilo Tatico / BG3 Adaptado ao PLUTO 6)

### Organizacao de Pastas de Apoio
- `manual/`: manuais de inspiracao, Manual Basico do PLUTO 6 e expansoes/DLCs.
- `auditoria/`: registros e relatorios de auditoria da engine.

### Os 5 Pilares da Simulacao Espacial e Ambiental
1. **Espaco e Locomocao:** grid com distancia mensuravel, desniveis/altura (`elevation`), risco de queda, quadrados de cobertura (`cover`) aplicados enquanto o combatente ocupa o quadrado (com foco em Esquiva e Furtividade, respeitando `COVER_BONUS`), estados de voo e submerso, e modificadores de custo de movimento (terreno dificil, obstaculos e superficies).
2. **Objetos e Superficies Interativas:** tiles e props com estados proprios (ex.: inflamavel, condutivo, escorregadio, destrutivel, luz/nevoa, liquido/agua) que podem ser criados, alterados ou consumidos por acoes e habilidades.
3. **Regras de Interacao Espacial:** deslocamento forcado (empurroes, puxoes, quedas), areas de efeito (cones, linhas, raios, esferas) e posicionamento relativo (flanquear, altura, cobertura) consultam a geometria e o estado atual do tile/area antes de resolver o efeito.
4. **Arquitetura Orientada a Eventos:** movimento, colisao, mudanca de superficie ou dano ambiental emitem eventos estruturados para acionar reacoes, condicoes, propagacao de efeitos e atualizacao visual.
5. **Separacao de Camadas:** dados do mapa/superficie, consultas espaciais (alcance, linha de visao, altura, ocupacao, cobertura e superficies) e gerenciador de eventos/turnos ficam separados, sem embutir regra de jogo em scripts visuais ou de animacao.

### Diretriz de Autoria de Cenarios (Mapas Taticos)
Cada cenario deve ser descrito e estruturado em termos de:
- **Rotas de flanco:** caminhos laterais ou alternativos para alcancar diagonais/posicoes vantajosas sem expor-se frontalmente.
- **Pontos de altura:** desniveis (`elevation`) com vantagem posicional, controle de linha de visao ou risco de queda/empurrao.
- **Coberturas:** quadrados de obstaculo/abrigo definidos pelo mestre que concedem cover a quem os ocupa.
- **Perigos ambientais:** superficies ou bordas ativas (agua/condutividade, chamas/inflamaveis, piso escorregadio, abismos, terreno dificil/perigoso).
- **Interacoes intencionais:** elementos posicionados no cenario (ex.: barril inflamavel, poca/agua, borda elevada, caixa destrutivel) para incentivar empurroes, puxoes, quedas ou efeitos em area.

---

## Marco Registrado ? Checkpoint 4 Conclu?do (75/75 Testes)
- **Data:** 2026-12-05
- **Status:** Superf?cies interativas (`flammable`, `slippery`, `hazard`) e propaga??o de eventos integradas em `src/spatial/surfaces.js` e `src/engine/turnEngine.js`.
- **Auditoria para IA externa:** `AUDITORIA_DEEPSEEK_CHECKPOINT4.md`.
- **Pr?xima etapa:** Demo UI Top-Down 2D.


---

## Decisao Arquitetural ? Prioridade Total ao Motor Completo
- A camada de **UI Top-Down 2D** permanece congelada ate a conclusao dos **Checkpoints 5 a 10**.
- Roadmap detalhado registrado em `docs/ROADMAP_MOTOR_COMPLETO.md`.

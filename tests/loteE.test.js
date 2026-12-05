const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");

const seq = v => { let i = 0; return () => v[i++]; };

test("GUARD usa Acao Menor, exige 0 casas andadas, emite actorId e trava MOVE e JUMP", () => {
  const a = Object.assign(createCharacter({ name: "G", H: 3 }), { pos: { x: 0, y: 0 } });
  const ts = createTurnState(a);
  const g = dispatchAction({ type: "GUARD" }, { actor: a, turnState: ts });
  assert.equal(g.ok, true);
  assert.equal(ts.hasMinorAction, false);
  assert.equal(ts.hasMajorAction, true);
  assert.equal(g.events[0].actorId, a.id);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: a, turnState: ts }).ok, false);
  assert.equal(dispatchAction({ type: "JUMP" }, { actor: a, turnState: ts, rng: () => 6 }).ok, false);

  // Apos andar, GUARD e bloqueado
  const b = Object.assign(createCharacter({ name: "B", H: 3 }), { pos: { x: 0, y: 0 } });
  const tsB = createTurnState(b);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: b, turnState: tsB }).ok, true);
  assert.equal(dispatchAction({ type: "GUARD" }, { actor: b, turnState: tsB }).ok, false);
});

test("DISENGAGE consome acao e evita AoO; isDisengaging gratuito no MOVE nao funciona", () => {
  const a = Object.assign(createCharacter({ name: "A", H: 3 }), { team: "herois", pos: { x: 0, y: 0 } });
  const e = Object.assign(createCharacter({ name: "E", H: 2 }), { team: "monstros", pos: { x: 1, y: 0 } });

  const ts1 = createTurnState(a);
  const rFree = dispatchAction(
    { type: "MOVE", to: { x: -1, y: 0 }, moveOptions: { isDisengaging: true } },
    { actor: a, turnState: ts1, combatants: [a, e] }
  );
  assert.equal(rFree.opportunityAttackers.length, 1);

  a.pos = { x: 0, y: 0 };
  const ts2 = createTurnState(a);
  assert.equal(dispatchAction({ type: "DISENGAGE" }, { actor: a, turnState: ts2 }).ok, true);
  assert.equal(ts2.hasMajorAction, false);
  const rDis = dispatchAction(
    { type: "MOVE", to: { x: -1, y: 0 } },
    { actor: a, turnState: ts2, combatants: [a, e] }
  );
  assert.equal(rDis.opportunityAttackers.length, 0);
});

test("PLANT_FEET usa Acao Menor, exige 0 casas andadas e trava deslocamento", () => {
  const a = Object.assign(createCharacter({ name: "P", H: 3 }), { pos: { x: 0, y: 0 } });
  const ts = createTurnState(a);
  assert.equal(dispatchAction({ type: "PLANT_FEET" }, { actor: a, turnState: ts }).ok, true);
  assert.equal(ts.hasMinorAction, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: a, turnState: ts }).ok, false);
});

test("ATTACK via dispatchAction consome Acao Maior e respeita limite de Esquivas/Reacao do defensor", () => {
  const atk = createCharacter({ name: "Atk", F: 3, H: 3 });
  const def = createCharacter({ name: "Def", H: 0, A: 1, R: 5 });
  const tsAtk = createTurnState(atk);
  const tsDef = createTurnState(def);

  // Def tem H=0 -> dodgesMax=0 -> cai para defend automaticamente
  const r = dispatchAction(
    { type: "ATTACK", target: def, reaction: "dodge", defenderTurnState: tsDef },
    { actor: atk, turnState: tsAtk, rng: seq([4, 3]) }
  );
  assert.equal(r.ok, true);
  assert.equal(tsAtk.hasMajorAction, false);
  assert.equal(r.reactionUsed, "defend");
});

test("CAST_SPELL via dispatchAction consome Acao Maior e emite evento SpellCast", () => {
  const mage = createCharacter({ name: "M", H: 4, R: 3 });
  const target = createCharacter({ name: "T", H: 1, A: 1, R: 5 });
  const ts = createTurnState(mage);

  const r = dispatchAction(
    { type: "CAST_SPELL", target, spell: { name: "Raio", cost: 1, diceCount: 1 }, mode: "attack" },
    { actor: mage, turnState: ts, rng: seq([4, 2]) }
  );
  assert.equal(r.ok, true);
  assert.equal(ts.hasMajorAction, false);
  assert.equal(r.events[0].type, "SpellCast");
});
test("Desengajar com race em SMALL_AGILE_RACES usa Acao Menor", () => {
  const goblin = Object.assign(createCharacter({ name: "Goblin", H: 3, race: "Goblin" }), { pos: { x: 0, y: 0 } });
  const ts = createTurnState(goblin);
  const r = dispatchAction({ type: "DISENGAGE" }, { actor: goblin, turnState: ts });
  assert.equal(r.ok, true);
  assert.equal(ts.hasMinorAction, false);
  assert.equal(ts.hasMajorAction, true);

  const humano = Object.assign(createCharacter({ name: "Humano", H: 3, race: "Humano" }), { pos: { x: 0, y: 0 } });
  const tsH = createTurnState(humano);
  dispatchAction({ type: "DISENGAGE" }, { actor: humano, turnState: tsH });
  assert.equal(tsH.hasMajorAction, false);
});
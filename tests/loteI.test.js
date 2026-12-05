const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { processStartOfTurn } = require("../src/rules/resources");
const { castAttackSpell } = require("../src/rules/magic");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");
const { findSpellById } = require("../src/data/dataLoader");

const seq = v => { let i = 0; return () => v[i++]; };

test("Regeneracao nao cancela estado critico em dano massivo (>= 10x R)", () => {
  const char = createCharacter({ name: "FragilR2", R: 2 }); // maxHp = 10; dano massivo >= 20
  char.hp = 1;
  char.conditions.push("dying_next_round");

  const res = processStartOfTurn(char, { hasRegeneration: true, massiveDamage: true });
  assert.equal(res.savedFromDeath, false);
  assert.ok(char.conditions.includes("dying_next_round"));
  assert.equal(char.hp, 1);
});

test("Guarda (+2 FD) aplica tambem em magia de ataque quando alvo esta em guarda", () => {
  const mage = createCharacter({ name: "Mago", H: 4, R: 3 });
  const targetNormal = createCharacter({ name: "Alvo1", H: 2, A: 2, R: 5 });
  const targetGuarding = Object.assign(createCharacter({ name: "Alvo2", H: 2, A: 2, R: 5 }), { isGuarding: true });
  const spell = { name: "Raio", cost: 1, diceCount: 1 };

  const d1 = castAttackSpell(mage, targetNormal, spell, { rng: seq([4, 3]) }).damage;
  const d2 = castAttackSpell(mage, targetGuarding, spell, { rng: seq([4, 3]) }).damage;
  assert.equal(d1 - d2, 1);
});

test("YAML real de paralisia possui appliesCondition: paralyzed", () => {
  const spell = findSpellById("paralisia");
  assert.ok(spell);
  assert.equal(spell.appliesCondition, "paralyzed");
});

test("dispatchAction rejeita ator/turnState nulos, divergencia de turno, NaN e facing invalido", () => {
  const a = Object.assign(createCharacter({ name: "A", H: 3 }), { pos: { x: 0, y: 0 } });
  const b = Object.assign(createCharacter({ name: "B", H: 3 }), { pos: { x: 2, y: 2 } });
  const tsA = createTurnState(a);

  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: null, turnState: tsA }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: a, turnState: null }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: b, turnState: tsA, combatants: [a, b] }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: Number.NaN, y: 0 } }, { actor: a, turnState: tsA, combatants: [a] }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 }, facing: "northwest" }, { actor: a, turnState: tsA, combatants: [a] }).ok, false);
});

test("ATTACK rejeitado por alvo ausente ou invalido nao consome Acao Maior", () => {
  const atk = createCharacter({ name: "Atacante", F: 3, H: 3 });
  const ts = createTurnState(atk);
  assert.equal(ts.hasMajorAction, true);

  const r1 = dispatchAction({ type: "ATTACK", target: null }, { actor: atk, turnState: ts, rng: seq([4, 2]) });
  assert.equal(r1.ok, false);
  assert.equal(ts.hasMajorAction, true);

  const stunnedAtk = Object.assign(createCharacter({ name: "Atordoado", F: 3, H: 3 }), { conditions: ["stunned"] });
  const target = createCharacter({ name: "Alvo", H: 1, A: 1, R: 5 });
  const tsStunned = Object.assign(createTurnState(stunnedAtk), { phase: "ACTION_PHASE", canAct: true, hasMajorAction: true });

  const r2 = dispatchAction({ type: "ATTACK", target }, { actor: stunnedAtk, turnState: tsStunned, rng: seq([4, 2]) });
  assert.equal(r2.ok, false);
  assert.equal(tsStunned.hasMajorAction, true);
});

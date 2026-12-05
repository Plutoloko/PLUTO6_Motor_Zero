const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { executePhysicalAttack } = require("../src/rules/combat");
const { castAttackSpell } = require("../src/rules/magic");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");
const { findMonsterById, spawnMonsterFromCatalog } = require("../src/data/dataLoader");

const seq = v => { let i = 0; return () => v[i++]; };

test("createCharacter preserva team e impede AoO de aliado", () => {
  const a = Object.assign(createCharacter({ name: "A", team: "herois" }), { pos: { x: 0, y: 0 } });
  const al = Object.assign(createCharacter({ name: "B", team: "herois" }), { pos: { x: 1, y: 0 } });
  assert.equal(a.team, "herois");
  const r = dispatchAction(
    { type: "MOVE", to: { x: -1, y: 0 } },
    { actor: a, turnState: createTurnState(a), combatants: [a, al] }
  );
  assert.equal(r.opportunityAttackers.length, 0);
});

test("findMonsterById devolve clone seguro sem mutar o catalogo", () => {
  const m = findMonsterById("goblin_batedor");
  const originalF = m.stats.F;
  m.stats.F = 99;
  const spawned = spawnMonsterFromCatalog("goblin_batedor");
  assert.equal(spawned.stats.F, originalF);
});

test("Ocupacao respeita tamanho 2x2 e bloqueia entrada no corpo do Ogre", () => {
  const ogre = spawnMonsterFromCatalog("ogre_chefe", { pos: { x: 4, y: 4 } });
  const hero = Object.assign(createCharacter({ name: "Heroi" }), { pos: { x: 6, y: 5 } });
  const r = dispatchAction(
    { type: "MOVE", to: { x: 5, y: 5 } },
    { actor: hero, turnState: createTurnState(hero), combatants: [hero, ogre] }
  );
  assert.equal(r.ok, false);
});

test("Erro automatico, esquiva bem-sucedida e magia sempre emitem events", () => {
  const a = createCharacter({ name: "A", F: 1, H: 1 });
  const d = createCharacter({ name: "D", H: 6, R: 5 });
  const miss = executePhysicalAttack(a, d, { rng: seq([1]) });
  const dodge = executePhysicalAttack(a, d, { reaction: "dodge", rng: seq([2, 5]) });
  const spell = castAttackSpell(createCharacter({ name: "M", H: 5, R: 3 }), d, { name: "Raio", cost: 1 }, { rng: seq([5, 2]) });

  assert.ok(Array.isArray(miss.events) && miss.events.length > 0);
  assert.ok(Array.isArray(dodge.events) && dodge.events.length > 0);
  assert.ok(Array.isArray(spell.events) && spell.events.length > 0);
});

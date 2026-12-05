const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { addCondition, hasCondition } = require("../src/rules/conditions");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");
const { spawnMonsterFromCatalog } = require("../src/data/dataLoader");

function setup(H, condition) {
  const actor = Object.assign(createCharacter({ name: "Heroi", H }), { pos: { x: 0, y: 0 } });
  addCondition(actor, condition);
  return { actor, turnState: createTurnState(actor) };
}

test("Caido nao anda, levanta pagando metade e depois anda", () => {
  const { actor, turnState } = setup(3, "prone");
  const ctx = { actor, turnState };
  const walk = { type: "MOVE", to: { x: 1, y: 0 } };
  assert.equal(dispatchAction(walk, ctx).ok, false);
  assert.equal(dispatchAction({ type: "STAND_UP" }, ctx).ok, true);
  assert.equal(hasCondition(actor, "prone"), false);
  assert.equal(turnState.movementRemaining, 3);
  assert.equal(dispatchAction(walk, ctx).ok, true);
});

test("Lento corta o movimento uma unica vez e ainda permite saltar", () => {
  const { actor, turnState } = setup(3, "slowed");
  assert.equal(turnState.movementRemaining, 3);
  assert.equal(dispatchAction({ type: "JUMP" }, { actor, turnState, rng: () => 6 }).ok, true);
});

test("Quem falha no salto fica Caido e nao continua andando", () => {
  const actor = Object.assign(createCharacter({ name: "Heroi", H: 3 }), { pos: { x: 0, y: 0 } });
  const turnState = createTurnState(actor);
  dispatchAction({ type: "JUMP" }, { actor, turnState, rng: () => 1 });
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor, turnState }).ok, false);
});

test("Monstros do catalogo nascem com ids distintos", () => {
  assert.notEqual(spawnMonsterFromCatalog("goblin_batedor").id, spawnMonsterFromCatalog("goblin_batedor").id);
});

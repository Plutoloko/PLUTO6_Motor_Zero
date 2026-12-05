const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { createTurnState, dispatchAction, ACTION_TYPES } = require("../src/engine/turnEngine");
const { executePhysicalAttack } = require("../src/rules/combat");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Acoes principais emitem eventos estruturados para o tabuleiro Top-Down 2D", () => {
  const hero = createCharacter({ id: "hero_1", name: "Guerreiro", F: 3, H: 3, R: 2, A: 2, PdF: 1 });
  hero.pos = { x: 1, y: 1 };
  hero.facing = "s";

  const enemy = createCharacter({ id: "mob_1", name: "Goblin", F: 1, H: 1, R: 1, A: 1, PdF: 1 });
  enemy.pos = { x: 2, y: 2 };

  const turnState = createTurnState(hero);
  const moveRes = dispatchAction(
    { type: ACTION_TYPES.MOVE, to: { x: 2, y: 1 } },
    { actor: hero, turnState, combatants: [hero, enemy] }
  );

  assert.equal(moveRes.ok, true);
  assert.equal(Array.isArray(moveRes.events), true);
  assert.equal(moveRes.events[0].type, "CharacterMoved");
  assert.equal(moveRes.events[0].facing, "e");

  const atkRes = executePhysicalAttack(hero, enemy, {
    attackType: "melee",
    rng: seq([5, 1])
  });

  assert.equal(atkRes.hit, true);
  assert.equal(Array.isArray(atkRes.events), true);
  assert.equal(atkRes.events[0].type, "AttackResolved");
  assert.equal(atkRes.events[1].type, "DamageApplied");
});

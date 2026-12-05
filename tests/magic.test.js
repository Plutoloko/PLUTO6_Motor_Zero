const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../character");
const { addCondition, hasCondition } = require("../conditions");
const { applyBossTemplate } = require("../progression");
const {
  validateSpellCast,
  castSupportSpell,
  castAttackSpell,
  castContestSpell
} = require("../magic");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Validacao bloqueia Silenciado e custos acima do limite Hx5", () => {
  const mage = createCharacter({ name: "Mago", H: 2, R: 4 });
  const heavySpell = { name: "Meteoro", cost: 12 };
  assert.equal(validateSpellCast(mage, heavySpell).ok, false);

  addCondition(mage, "silenced");
  const lightSpell = { name: "Luz", cost: 1 };
  assert.equal(validateSpellCast(mage, lightSpell).ok, false);
});

test("Concentracao unica (5e): nova magia encerra a anterior", () => {
  const mage = createCharacter({ name: "Mago", H: 3, R: 3 });
  const domo = { name: "Domo de Benthos", cost: 4, concentration: true };
  const pulso = { name: "Pulso Bioluminescente", cost: 2, concentration: true };

  castSupportSpell(mage, mage, domo);
  assert.equal(mage.activeConcentration, "Domo de Benthos");

  castSupportSpell(mage, mage, pulso);
  assert.equal(mage.activeConcentration, "Pulso Bioluminescente");
});

test("Magia Ofensiva: Instabilidade reduz dano a metade antes da Matriz", () => {
  const mage = createCharacter({ name: "Mago", H: 4, R: 3 });
  const enemy = createCharacter({ name: "Troll", H: 1, R: 3, A: 1, weak: ["fire"] });
  const fireball = { name: "Bola de Fogo", cost: 3, diceCount: 2, element: "fire" };

  const res = castAttackSpell(mage, enemy, fireball, { rng: seq([1, 5, 2]) });
  assert.equal(res.ok, true);
  assert.equal(res.damage, 6);
});

test("Disputa Magica aplica +2 Anti-Stun-Lock de Chefe contra Paralisado", () => {
  const mage = createCharacter({ name: "Mago", H: 3, R: 3 });
  const boss = createCharacter({ name: "Chefe", H: 2, R: 3, A: 2 });
  applyBossTemplate(boss);

  const paralyze = { name: "Paralisia", cost: 3, resistAttr: "R", appliesCondition: "paralyzed" };
  const res = castContestSpell(mage, boss, paralyze, { rng: seq([4, 3]) });

  assert.equal(res.success, false);
  assert.equal(hasCondition(boss, "paralyzed"), false);
});

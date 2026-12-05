const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { addCondition, hasCondition } = require("../src/rules/conditions");
const { applyBossTemplate } = require("../src/rules/progression");
const {
  validateSpellCast,
  castSupportSpell,
  castAttackSpell,
  castAreaSpell,
  castContestSpell
} = require("../src/rules/magic");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Validacao bloqueia Silenciado, Hx5 e exige Concentracao quando Agarrado (4B)", () => {
  const mage = createCharacter({ name: "Mago", H: 2, R: 2 });
  assert.equal(validateSpellCast(mage, { name: "Meteoro", cost: 12 }).ok, false);

  addCondition(mage, "grappled");
  // R(2) + dado(2) = 4 < 5 -> falha na concentracao somatica
  assert.equal(validateSpellCast(mage, { name: "Luz", cost: 1 }, { rng: seq([2]) }).ok, false);
  // R(2) + dado(3) = 5 >= 5 -> consegue conjurar agarrado
  assert.equal(validateSpellCast(mage, { name: "Luz", cost: 1 }, { rng: seq([3]) }).ok, true);

  addCondition(mage, "silenced");
  assert.equal(validateSpellCast(mage, { name: "Luz", cost: 1 }).ok, false);
});

test("Concentracao unica (5e): nova magia encerra a anterior", () => {
  const mage = createCharacter({ name: "Mago", H: 3, R: 3 });
  castSupportSpell(mage, mage, { name: "Domo de Benthos", cost: 4, concentration: true });
  assert.equal(mage.activeConcentration, "Domo de Benthos");

  castSupportSpell(mage, mage, { name: "Pulso Bioluminescente", cost: 2, concentration: true });
  assert.equal(mage.activeConcentration, "Pulso Bioluminescente");
});

test("Magia Ofensiva: Dado Selvagem so explode no 6 (sem Instabilidade no 1) e aplica Fraqueza 2x", () => {
  const mage = createCharacter({ name: "Mago", H: 4, R: 3 });
  const enemy = createCharacter({
    name: "Troll", H: 1, R: 3, A: 1,
    elemental: { immune: [], resist: [], weak: ["fire"] }
  });
  const fireball = { name: "Bola de Fogo", cost: 3, diceCount: 2, element: "fire" };

  // Selvagem tira 1 (normal, sem Instabilidade) + 2o dado 5 -> FA = 4 + 6 = 10
  // FD = H(1) + A(1) + dado(2) = 4 -> Dano base 6 -> Fraqueza Fogo (2x) = 12
  const res = castAttackSpell(mage, enemy, fireball, { rng: seq([1, 5, 2]) });
  assert.equal(res.ok, true);
  assert.equal(res.damage, 12);
});

test("Magia de Area (3B): passar no teste de H reduz dano pela metade", () => {
  const mage = createCharacter({ name: "Mago", H: 3, R: 3 });
  const rogue = createCharacter({ name: "Ladino", H: 4, R: 2 });
  const blast = { name: "Explosao", cost: 3, diceCount: 1, resistAttr: "H", element: "fire" };

  // Poder = H(3) + dado(4) = 7 | Ladino = H(4) + dado(4) = 8 >= 7 (Passou -> metade = 3)
  const res = castAreaSpell(mage, rogue, blast, { rng: seq([4, 4]) });
  assert.equal(res.saved, true);
  assert.equal(res.damage, 3);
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

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { executePhysicalAttack } = require("../src/rules/combat");
const { validateSpellCast } = require("../src/rules/magic");

const seq = v => { let i = 0; return () => v[i++]; };

test("Atacante atordoado ou com 0 PV nao ataca nem conjura", () => {
  const stunned = Object.assign(createCharacter({ name: "S", F: 5, H: 5 }), { conditions: ["stunned"] });
  const target = createCharacter({ name: "D", R: 5 });
  const r1 = executePhysicalAttack(stunned, target, { rng: seq([6, 1]) });
  assert.equal(r1.damage, 0);
  assert.equal(r1.hit, false);

  const zeroHp = createCharacter({ name: "Z", F: 5, H: 5, R: 3 });
  zeroHp.hp = 0;
  const r2 = executePhysicalAttack(zeroHp, target, { rng: seq([6, 1]) });
  assert.equal(r2.damage, 0);
  assert.equal(validateSpellCast(zeroHp, { name: "Bola", cost: 1 }).ok, false);
});

test("Lacaio a 0 PV cai sem Teste de Morte mesmo se o proximo dado fosse 1", () => {
  const strong = createCharacter({ name: "Heroi", F: 7, H: 7 });
  const minion = Object.assign(createCharacter({ name: "Goblin", R: 1, H: 0, A: 0 }), { isMinion: true });
  const res = executePhysicalAttack(strong, minion, { rng: seq([4, 2, 1]) });
  assert.equal(res.deathTest.status, "defeated_minion");
  assert.equal(minion.hp, 0);
  assert.ok(minion.conditions.includes("unconscious"));
});

test("Teste de Morte grava unconscious/dying_next_round e mantem pior resultado", () => {
  const strong = createCharacter({ name: "Heroi", F: 7, H: 7 });

  const d1 = createCharacter({ name: "Alvo1", R: 1, H: 0, A: 0 });
  executePhysicalAttack(strong, d1, { rng: seq([4, 2, 3]) });
  assert.ok(d1.conditions.includes("unconscious"));

  const d2 = createCharacter({ name: "Alvo2", R: 1, H: 0, A: 0 });
  executePhysicalAttack(strong, d2, { rng: seq([4, 2, 6]) });
  assert.ok(d2.conditions.includes("dying_next_round"));

  // Novo dano a 0 PV nao pode melhorar dying_next_round para 1 PV
  const rFollow = executePhysicalAttack(strong, d2, { rng: seq([4, 2, 1]) });
  assert.equal(rFollow.deathTest.status, "dying_next_round");
  assert.equal(d2.hp, 0);
});

test("Sofrer dano enquanto concentra dispara teste de concentracao e derruba em falha", () => {
  const atk = createCharacter({ name: "Orc", F: 5, H: 4 });
  const mage = createCharacter({ name: "Mago", R: 1, H: 1, A: 0 });
  mage.activeConcentration = "Paralisia";
  // Atk rola 4, Def rola 1, Conc rola 1 (R1 + 1 = 2 < meta 5 -> perde)
  executePhysicalAttack(atk, mage, { rng: seq([4, 1, 1]) });
  assert.equal(mage.activeConcentration, null);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { rollWildD6 } = require("../src/rules/dice");
const { executePhysicalAttack, checkConcentration } = require("../src/rules/combat");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Dado Selvagem (4A): apenas 1 dado explode no 6; demais são comuns", () => {
  // 1º dado: 6 -> explode -> 4; 2º dado comum: 6 (não explode)
  const r = rollWildD6(2, seq([6, 4, 6]));
  assert.equal(r.explosions, 1);
  assert.deepEqual(r.wildRolls, [6, 4]);
  assert.deepEqual(r.normalRolls, [6]);
  assert.equal(r.total, 16);
});

test("Ataque físico com 1 natural (2A): erro automático", () => {
  const atk = createCharacter({ name: "A", F: 5, H: 5, R: 2, A: 1 });
  const def = createCharacter({ name: "D", F: 1, H: 1, R: 2, A: 0 });
  const res = executePhysicalAttack(atk, def, { rng: seq([1]) });
  assert.equal(res.hit, false);
  assert.equal(res.damage, 0);
});

test("Esquiva (1B e 3B): empate favorece atacante; 6 dobra H", () => {
  const atk = createCharacter({ name: "A", F: 2, H: 2, R: 2, A: 1 });
  const def = createCharacter({ name: "D", F: 1, H: 2, R: 2, A: 1, dodgeBonus: 1 });

  // Empate: FA = 2+2+3 = 7 | Esquiva = 2+1+4 = 7 -> falha (empate é do atacante) -> Dano = 7 - A(1) = 6
  const tieRes = executePhysicalAttack(atk, def, { reaction: "dodge", rng: seq([3, 4]) });
  assert.equal(tieRes.hit, true);
  assert.equal(tieRes.damage, 6);

  // Crítico na Esquiva: FA = 2+2+5 = 9 | Esquiva = H*2(4) + 1 + 6 = 11 > 9 -> esquivou!
  const critDodge = executePhysicalAttack(atk, def, { reaction: "dodge", rng: seq([5, 6]) });
  assert.equal(critDodge.hit, false);
  assert.equal(critDodge.damage, 0);
});

test("Regra de Morte (5A): 1 volta com 1 PV + disoriented", () => {
  const boss = createCharacter({ name: "Boss", F: 5, H: 2, R: 5, A: 3, isBoss: true });
  const hero = createCharacter({ name: "Herói", F: 2, H: 1, R: 1, A: 1 }); // 5 PV
  // FA = 2+5+4 = 11 | FD = 1+1+2 = 4 | Dano = 7 -> zera PV -> Teste de Morte rola 1
  const res = executePhysicalAttack(boss, hero, { reaction: "defend", rng: seq([4, 2, 1]) });
  assert.equal(res.deathTest.status, "revived_disoriented");
  assert.equal(hero.hp, 1);
  assert.ok(hero.conditions.includes("disoriented"));
});

test("Concentração (6A): metade do dano arredondada para baixo (mín. 5)", () => {
  const mage = createCharacter({ name: "Mago", F: 1, H: 3, R: 2, A: 1 });
  // Dano 11 -> floor(11/2) = 5; R(2) + Dado(3) = 5 -> manteve
  const res = checkConcentration(mage, 11, seq([3]));
  assert.equal(res.target, 5);
  assert.equal(res.kept, true);
});

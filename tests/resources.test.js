const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { spendMp, shortRest, shouldTriggerFury, testFury, processStartOfTurn } = require("../src/rules/resources");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Descontos de PM acumulam com piso mínimo de 1 PM", () => {
  const mage = createCharacter({ name: "Mago", R: 2 });
  const res = spendMp(mage, 3, 5);
  assert.equal(res.ok, true);
  assert.equal(res.spent, 1);
  assert.equal(mage.mp, 9);
});

test("Descanso Curto (6A): R=0 recupera mín. 1 PV/PM; 0 PV não recupera PM", () => {
  const zeroR = createCharacter({ name: "Frágil", R: 0 });
  zeroR.maxHp = Math.max(1, zeroR.maxHp);
  zeroR.maxMp = Math.max(1, zeroR.maxMp);
  zeroR.hp = 0;
  zeroR.mp = 0;

  const r1 = shortRest(zeroR);
  assert.equal(r1.hpRecovered, 1);
  assert.equal(r1.mpRecovered, 0);

  const r2 = shortRest(zeroR);
  assert.equal(r2.mpRecovered, 1);
});

test("Fúria (Regra 5): dispara com >= 50% PV em 1 golpe ou <= 1/3 PV no início do turno", () => {
  const barb = createCharacter({ name: "Bárbaro", R: 3 });
  assert.equal(shouldTriggerFury(barb, { singleHitDamage: 7 }), false);
  assert.equal(shouldTriggerFury(barb, { singleHitDamage: 8 }), true);

  barb.hp = 5;
  assert.equal(shouldTriggerFury(barb, { isStartOfTurn: true }), true);
  const f = testFury(barb, seq([1]));
  assert.equal(f.resisted, false);
  assert.ok(barb.conditions.includes("furious"));
});

test("Regeneração (4A) salva do estado crítico e Poder Oculto (1A) aplica Preço Biológico", () => {
  const hero = createCharacter({ name: "Herói", R: 2, conditions: ["dying_next_round"] });
  hero.hp = 0;
  const res = processStartOfTurn(hero, { hasRegeneration: true });
  assert.equal(res.savedFromDeath, true);
  assert.equal(hero.hp, 1);
  assert.ok(!hero.conditions.includes("dying_next_round"));

  hero.hp = 10;
  const hpRes = processStartOfTurn(hero, { hiddenPowerTurns: 3 });
  assert.equal(hpRes.hiddenPowerDamage, 4);
  assert.equal(hero.hp, 6);
});

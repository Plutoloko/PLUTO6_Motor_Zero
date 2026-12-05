const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const {
  applyBossTemplate,
  shouldRollDeathTest,
  getBossControlBonus,
  equipMagicItem,
  spendPe
} = require("../src/rules/progression");

test("Chefe (3A, 2B, 1B): +50% PV, +2 só contra perda de turno, rola Teste de Morte", () => {
  const boss = createCharacter({ name: "Chefe", R: 5 }); // 25 PV base
  applyBossTemplate(boss);
  assert.equal(boss.maxHp, 38); // ceil(25 * 1.5)
  assert.equal(getBossControlBonus(boss, "paralyzed"), 2);
  assert.equal(getBossControlBonus(boss, "slowed"), 0);
  assert.equal(shouldRollDeathTest(boss), true);

  const minion = createCharacter({ name: "Lacaio", R: 1 });
  minion.isMinion = true;
  assert.equal(shouldRollDeathTest(minion), false);
});

test("Itens Mágicos (4A): máx. 3 slots válidos e teto +2", () => {
  const hero = createCharacter({ name: "Herói", R: 2 });
  assert.equal(equipMagicItem(hero, { slot: "weapon", name: "Espada +2", bonus: 2 }).ok, true);
  assert.equal(equipMagicItem(hero, { slot: "armor", name: "Cota +3", bonus: 3 }).ok, false);
  assert.equal(equipMagicItem(hero, { slot: "boots", name: "Botas +1", bonus: 1 }).ok, false);
});

test("Progressão PE (5B): teto 7 Ningen e bloqueio de remoção de Desvantagem por PE", () => {
  const hero = createCharacter({ name: "Herói", F: 5, R: 2 });
  hero.pe = 50;

  const up6 = spendPe(hero, { type: "high_attr", attr: "F" });
  assert.equal(up6.ok, true);
  assert.equal(hero.stats.F, 6);

  const up7 = spendPe(hero, { type: "high_attr", attr: "F" });
  assert.equal(up7.ok, true);
  assert.equal(hero.stats.F, 7);

  const up8 = spendPe(hero, { type: "high_attr", attr: "F" });
  assert.equal(up8.ok, false);

  const flaw = spendPe(hero, { type: "remove_flaw" });
  assert.equal(flaw.ok, false);
});

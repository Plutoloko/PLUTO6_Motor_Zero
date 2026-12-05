const test = require("node:test");
const assert = require("node:assert/strict");
const spells = require("../data/spells.json");
const monsters = require("../data/monsters.json");
const { createCharacter } = require("../character");
const { applyBossTemplate } = require("../progression");
const { castAttackSpell } = require("../magic");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Catalogos JSON carregam magias e monstros validos para o motor", () => {
  assert.equal(spells.length >= 3, true);
  assert.equal(monsters.length >= 2, true);

  const mage = createCharacter({ id: "mago_1", name: "Mago", H: 4, R: 3 });
  const bossData = monsters.find(m => m.id === "ogre_chefe");
  const boss = createCharacter({
    id: bossData.id,
    name: bossData.name,
    ...bossData.stats,
    elemental: bossData.elemental
  });
  applyBossTemplate(boss);

  const fireball = spells.find(s => s.id === "bola_de_fogo");
  // FA = H(4) + 1 + 5 = 10 | FD = H(2) + A(3) + 2 = 7 | Base = 3 -> Resistencia fogo (0.5x -> floor = 1 ou arredondado conforme combat.js)
  const res = castAttackSpell(mage, boss, fireball, { rng: seq([1, 5, 2]) });
  assert.equal(res.ok, true);
  assert.equal(typeof res.damage, "number");
  assert.equal(res.damage >= 0, true);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const { getSpells, findSpellById, spawnMonsterFromCatalog } = require("../src/data/dataLoader");
const { castAttackSpell } = require("../src/rules/magic");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Carrega magias individuais em YAML com cache em memoria e protege o molde original", () => {
  const all = getSpells();
  assert.equal(all.length >= 3, true);

  const spellCopy = findSpellById("paralisia");
  assert.equal(spellCopy.name, "Paralisia");
  assert.equal(spellCopy.concentration, true);

  // Mutar a copia em combate nao altera o molde em cache
  spellCopy.cost = 99;
  assert.equal(findSpellById("paralisia").cost, 2);
});

test("Instancia monstro/chefe do catalogo com id, tamanho e facing octagonal no grid 2D", () => {
  const mage = spawnMonsterFromCatalog("goblin_batedor", { id: "mago_1", pos: { x: 0, y: 0 } });
  mage.stats.H = 4;

  const boss = spawnMonsterFromCatalog("ogre_chefe", {
    id: "boss_arena_1",
    pos: { x: 4, y: 4 },
    facing: "nw"
  });

  assert.equal(boss.id, "boss_arena_1");
  assert.equal(boss.isBoss, true);
  assert.equal(boss.size, 2);
  assert.deepEqual(boss.pos, { x: 4, y: 4 });
  assert.equal(boss.facing, "nw");

  const fireball = findSpellById("bola_de_fogo");
  const res = castAttackSpell(mage, boss, fireball, { rng: seq([1, 5, 2]) });
  assert.equal(res.ok, true);
});

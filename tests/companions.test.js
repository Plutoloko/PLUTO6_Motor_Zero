const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { createTurnState } = require("../src/engine/turnEngine");
const { summonCreature, commandCompanion, fuseCharacters, splitFusion } = require("../src/rules/companions");

test("Invocacao ocupa concentracao unica, herda time/ownerId e suporta lacaio", () => {
  const mage = createCharacter({ name: "Mago", H: 4, R: 3, team: "herois" });
  const r1 = summonCreature(mage, { name: "Lobo", F: 2, H: 2, R: 1, A: 1 }, { pos: { x: 1, y: 0 }, isMinion: true });
  assert.equal(r1.ok, true);
  assert.equal(r1.summon.ownerId, mage.id);
  assert.equal(r1.summon.team, "herois");
  assert.equal(r1.summon.isMinion, true);
  assert.equal(mage.activeConcentration, "Invocacao: Lobo");

  const r2 = summonCreature(mage, { name: "Golem", F: 4, H: 1, R: 3, A: 3 }, { pos: { x: 2, y: 0 } });
  assert.equal(r2.replacedConcentration, "Invocacao: Lobo");
  assert.equal(mage.activeConcentration, "Invocacao: Golem");
});

test("Comandar invocacao/aliado exige Acao Menor do dono", () => {
  const owner = createCharacter({ name: "Domador", H: 3, team: "herois" });
  const ts = createTurnState(owner);
  const { summon } = summonCreature(owner, { name: "Falcao", F: 1, H: 3, R: 1, A: 1 });

  assert.equal(summon.canActMajorThisTurn, false);
  const cmd1 = commandCompanion(owner, ts, summon);
  assert.equal(cmd1.ok, true);
  assert.equal(ts.hasMinorAction, false);
  assert.equal(summon.canActMajorThisTurn, true);

  // Sem Acao Menor sobrando, nao pode comandar de novo no mesmo turno
  const cmd2 = commandCompanion(owner, ts, summon);
  assert.equal(cmd2.ok, false);
});

test("Fusao usa Maior + bonus (teto 8), exige adjacencia e aplica ressaca ou queda dupla ao desfazer", () => {
  const a = Object.assign(createCharacter({ name: "A", F: 7, H: 2, R: 3, A: 2, team: "herois" }), { pos: { x: 0, y: 0 } });
  const b = Object.assign(createCharacter({ name: "B", F: 2, H: 5, R: 2, A: 4, team: "herois" }), { pos: { x: 3, y: 0 } });

  // Longe demais
  assert.equal(fuseCharacters(a, b).ok, false);

  // Adjacentes
  b.pos = { x: 1, y: 0 };
  const res = fuseCharacters(a, b, { bonus: 2, duration: 3 });
  assert.equal(res.ok, true);
  assert.equal(res.fused.stats.F, 8); // teto 8 (7 + 2 limitado a 8)
  assert.equal(res.fused.stats.H, 7); // max(2, 5) + 2
  assert.equal(res.fused.hp, a.hp + b.hp);

  // Desfaz por tempo -> ressaca (disoriented)
  const splitOk = splitFusion(res.fused);
  assert.equal(splitOk.ok, true);
  assert.ok(a.conditions.includes("disoriented"));
  assert.ok(b.conditions.includes("disoriented"));

  // Desfaz por derrota -> ambos caem a 0 PV
  const res2 = fuseCharacters(a, b, { bonus: 1 });
  res2.fused.hp = 0;
  splitFusion(res2.fused, { defeated: true });
  assert.equal(a.hp, 0);
  assert.equal(b.hp, 0);
});

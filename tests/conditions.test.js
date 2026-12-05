const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const {
  CONDITIONS,
  hasCondition,
  addCondition,
  getConditionModifiers,
  getEffectiveMovement,
  canActInTurn,
  canUseReactions,
  canCastSpells,
  applyStartOfTurnConditions,
  handleDamageOrPushConditions
} = require("../src/rules/conditions");

test("Catálogo possui exatamente as 15 condições oficiais do Manual Básico", () => {
  assert.equal(Object.keys(CONDITIONS).length, 15);
});

test("Cego e Desorientado aplicam penalidades corretas sem alterar atributos base", () => {
  const hero = createCharacter({ name: "Arqueiro", H: 3, R: 2 });
  addCondition(hero, "blinded");
  addCondition(hero, "disoriented");

  const mods = getConditionModifiers(hero);
  assert.equal(mods.meleeHMod, -1);
  assert.equal(mods.rangedHMod, -3);
  assert.equal(mods.dodgeHMod, -3);
  assert.equal(mods.allTestsMod, -2);
  assert.equal(hero.stats.H, 3);
});

test("Lento corta movimento pela metade (mín. 1) e Agarrado zera movimento", () => {
  const hero = createCharacter({ name: "Ladino", H: 3, R: 2 });
  addCondition(hero, "slowed");
  assert.equal(getEffectiveMovement(hero, 5), 2);
  assert.equal(getEffectiveMovement(hero, 1), 1);

  addCondition(hero, "grappled");
  assert.equal(getEffectiveMovement(hero, 5), 0);
});

test("Paralisado bloqueia turno/reações, deixa Indefeso e encerra ao sofrer dano/empurrão", () => {
  const hero = createCharacter({ name: "Guerreiro", R: 2 });
  addCondition(hero, "paralyzed");

  assert.equal(canActInTurn(hero), false);
  assert.equal(canUseReactions(hero), false);
  assert.equal(getConditionModifiers(hero).isHelpless, true);

  const res = handleDamageOrPushConditions(hero);
  assert.deepEqual(res.removed, ["paralyzed"]);
  assert.equal(canActInTurn(hero), true);
});

test("Envenenado causa 2 de dano no início do turno e Silenciado bloqueia magias", () => {
  const mage = createCharacter({ name: "Mago", R: 2 }); // 10 PV
  addCondition(mage, "poisoned");
  addCondition(mage, "silenced");

  const res = applyStartOfTurnConditions(mage);
  assert.equal(res.totalDamage, 2);
  assert.equal(mage.hp, 8);
  assert.equal(canCastSpells(mage), false);
});

test("Inconsciente aplica Caído automaticamente e encerra Concentração", () => {
  const mage = createCharacter({ name: "Mago", R: 2 });
  mage.activeConcentration = "Domo de Benthos";

  addCondition(mage, "unconscious");
  assert.equal(hasCondition(mage, "prone"), true);
  assert.equal(mage.activeConcentration, null);
});

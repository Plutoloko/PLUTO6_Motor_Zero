// conditions.js — Catálogo e regras das 15 Condições Oficiais (PLUTO 6 v3.1.1)

const POISON_START_DAMAGE = 2;
const SLOW_MOVEMENT_MULTIPLIER = 0.5;
const MIN_MOVEMENT_HOUSES = 1;

// Tabela oficial das 15 condições (Manual Básico, Parte 7)
const CONDITIONS = {
  blinded:      { id: "blinded",      name: "Cego",         resistAttr: "R", meleeHMod: -1, rangedHMod: -3, dodgeHMod: -3 },
  deafened:     { id: "deafened",     name: "Surdo",        resistAttr: "R", hearingMod: -2 },
  disoriented:  { id: "disoriented",  name: "Desorientado", resistAttr: "H", allTestsMod: -2 },
  slowed:       { id: "slowed",       name: "Lento",        resistAttr: "H", moveMultiplier: SLOW_MOVEMENT_MULTIPLIER },
  prone:        { id: "prone",        name: "Caído",        resistAttr: "H", meleeFdMod: -2, cannotWalk: true },
  grappled:     { id: "grappled",     name: "Agarrado",     resistAttr: "F", moveZero: true },
  immobilized:  { id: "immobilized",  name: "Imobilizado",  resistAttr: "H", moveZero: true, dodgeHMod: -2 },
  stunned:      { id: "stunned",      name: "Atordoado",    resistAttr: "R", losesTurn: true, noReactions: true, fdMod: -2 },
  paralyzed:    { id: "paralyzed",    name: "Paralisado",   resistAttr: "R", losesTurn: true, noReactions: true, helpless: true, endsOnDamageOrPush: true },
  poisoned:     { id: "poisoned",     name: "Envenenado",   resistAttr: "R", startTurnDamage: POISON_START_DAMAGE, allTestsMod: -1 },
  silenced:     { id: "silenced",     name: "Silenciado",   resistAttr: "R", blocksSpells: true },
  frightened:   { id: "frightened",   name: "Amedrontado",  resistAttr: "R", allTestsMod: -1, cannotApproachSource: true },
  charmed:      { id: "charmed",      name: "Encantado",    resistAttr: "R", cannotTargetSource: true },
  dominated:    { id: "dominated",    name: "Dominado",     resistAttr: "R", controlledBySource: true },
  unconscious:  { id: "unconscious",  name: "Inconsciente", resistAttr: "R", losesTurn: true, noReactions: true, helpless: true, breaksConcentration: true, forcesProne: true }
};

function hasCondition(character, conditionId) {
  return character.conditions.includes(conditionId);
}

// Adiciona condição válida; Inconsciente também aplica Caído e quebra Concentração
function addCondition(character, conditionId) {
  const rule = CONDITIONS[conditionId];
  if (!rule) return { ok: false, reason: `Condição desconhecida: ${conditionId}` };

  if (!hasCondition(character, conditionId)) {
    character.conditions.push(conditionId);
  }
  if (rule.forcesProne && !hasCondition(character, "prone")) {
    character.conditions.push("prone");
  }
  if (rule.breaksConcentration) {
    character.activeConcentration = null;
  }
  return { ok: true, added: conditionId };
}

function removeCondition(character, conditionId) {
  character.conditions = character.conditions.filter(c => c !== conditionId);
  return { ok: true, removed: conditionId };
}

// Soma todos os modificadores numéricos ativos no personagem na hora do cálculo
function getConditionModifiers(character) {
  const mods = {
    meleeHMod: 0,
    rangedHMod: 0,
    dodgeHMod: 0,
    allTestsMod: 0,
    fdMod: 0,
    meleeFdMod: 0,
    isHelpless: false
  };

  for (const id of character.conditions) {
    const rule = CONDITIONS[id];
    if (!rule) continue;
    mods.meleeHMod += rule.meleeHMod || 0;
    mods.rangedHMod += rule.rangedHMod || 0;
    mods.dodgeHMod += rule.dodgeHMod || 0;
    mods.allTestsMod += rule.allTestsMod || 0;
    mods.fdMod += rule.fdMod || 0;
    mods.meleeFdMod += rule.meleeFdMod || 0;
    if (rule.helpless) mods.isHelpless = true;
  }

  return mods;
}

// Calcula movimento efetivo considerando Agarrado/Imobilizado (0) e Lento (metade, mín. 1)
function getEffectiveMovement(character, baseMovement) {
  for (const id of character.conditions) {
    const rule = CONDITIONS[id];
    if (rule && (rule.moveZero || rule.cannotWalk)) return 0;
  }
  if (hasCondition(character, "slowed")) {
    return Math.max(MIN_MOVEMENT_HOUSES, Math.floor(baseMovement * SLOW_MOVEMENT_MULTIPLIER));
  }
  return baseMovement;
}

// Orçamento de movimento do turno: Caído não zera (levantar-se é pago com ele)
function getMovementBudget(character, baseMovement) {
  const conditions = character.conditions.filter(id => id !== "prone");
  return getEffectiveMovement({ ...character, conditions }, baseMovement);
}

function canActInTurn(character) {
  return !character.conditions.some(id => CONDITIONS[id] && CONDITIONS[id].losesTurn);
}

function canUseReactions(character) {
  return !character.conditions.some(id => CONDITIONS[id] && CONDITIONS[id].noReactions);
}

function canCastSpells(character) {
  return !character.conditions.some(id => CONDITIONS[id] && CONDITIONS[id].blocksSpells);
}

// Aplica dano contínuo no início do turno (ex.: Envenenado = 2 PV)
function applyStartOfTurnConditions(character) {
  const logs = [];
  let totalDamage = 0;

  if (hasCondition(character, "poisoned")) {
    totalDamage += POISON_START_DAMAGE;
    character.hp = Math.max(0, character.hp - POISON_START_DAMAGE);
    logs.push(`[ENVENENADO] ${character.name} sofreu ${POISON_START_DAMAGE} de dano (PV: ${character.hp}/${character.maxHp}).`);
  }

  return { totalDamage, logs };
}

// Regra da Paralisia: encerra automaticamente se o alvo sofrer dano ou Empurrão
function handleDamageOrPushConditions(character) {
  if (!hasCondition(character, "paralyzed")) return { removed: [] };
  removeCondition(character, "paralyzed");
  return { removed: ["paralyzed"] };
}

module.exports = {
  CONDITIONS,
  hasCondition,
  addCondition,
  removeCondition,
  getConditionModifiers,
  getEffectiveMovement,
  getMovementBudget,
  canActInTurn,
  canUseReactions,
  canCastSpells,
  applyStartOfTurnConditions,
  handleDamageOrPushConditions
};

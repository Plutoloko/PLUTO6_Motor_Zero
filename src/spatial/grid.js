// grid.js — Motor espacial ISOgrid 2.0: Chebyshev, Flanco, AoO, Salto e Levantar (PLUTO 6 v3.1.1)

const { rollD6 } = require("../rules/dice");
const { LEAP_2C_TARGET } = require("../data/config");
const {
  hasCondition,
  addCondition,
  removeCondition,
  canActInTurn,
  canUseReactions,
  getEffectiveMovement
} = require("../rules/conditions");

const ADJACENT_DISTANCE = 1;
const NORMAL_STEP_COST = 1;
const DIFFICULT_TERRAIN_EXTRA_COST = 1;
const FLANK_BONUS = 1;
const JUMP_DISTANCE = 2;
const JUMP_MOVEMENT_COST = 2;
const JUMP_FAIL_DISTANCE = 1;
const MIN_STAND_UP_COST = 1;

// Distancia Chebyshev: diagonais custam 1 casa
function getDistance(posA, posB) {
  const dx = Math.abs(posA.x - posB.x);
  const dy = Math.abs(posA.y - posB.y);
  return Math.max(dx, dy);
}

function isAdjacent(posA, posB) {
  return getDistance(posA, posB) === ADJACENT_DISTANCE;
}

// Custo de 1 passo considerando Terreno Dificil (+1 casa extra)
function getStepCost(isDifficultTerrain = false) {
  return isDifficultTerrain
    ? NORMAL_STEP_COST + DIFFICULT_TERRAIN_EXTRA_COST
    : NORMAL_STEP_COST;
}

// Verifica se dois combatentes estao em lados opostos ao alvo (inclui diagonais opostas)
function areOppositeAroundTarget(posA, posB, targetPos) {
  const dxA = posA.x - targetPos.x;
  const dyA = posA.y - targetPos.y;
  const dxB = posB.x - targetPos.x;
  const dyB = posB.y - targetPos.y;
  return dxA === -dxB && dyA === -dyB;
}

// Flanqueamento (+1 FA e +1 Disputas): corpo a corpo com aliado ativo no lado oposto
function checkFlanking(attacker, target, allies, { isMelee = true } = {}) {
  if (!isMelee || !attacker.pos || !target.pos || !isAdjacent(attacker.pos, target.pos)) {
    return { isFlanking: false, bonus: 0 };
  }

  const hasOppositeAlly = allies.some(ally => {
    if (!ally || !ally.pos || ally === attacker || ally.hp <= 0 || !canActInTurn(ally)) {
      return false;
    }
    return isAdjacent(ally.pos, target.pos) &&
      areOppositeAroundTarget(attacker.pos, ally.pos, target.pos);
  });

  return { isFlanking: hasOppositeAlly, bonus: hasOppositeAlly ? FLANK_BONUS : 0 };
}

// Ataque de Oportunidade (AoO): circular adjacente NAO provoca; sair de 1c provoca
function getOpportunityAttackers(mover, fromPos, toPos, enemies, options = {}) {
  const { isDisengaging = false, isTeleport = false, isFlying = false, isForced = false } = options;
  if (isDisengaging || isTeleport || isFlying || isForced) return [];

  return enemies.filter(enemy => {
    if (!enemy || !enemy.pos || enemy.hp <= 0 || !canUseReactions(enemy)) return false;
    const wasAdjacent = getDistance(fromPos, enemy.pos) <= ADJACENT_DISTANCE;
    const staysAdjacent = getDistance(toPos, enemy.pos) <= ADJACENT_DISTANCE;
    return wasAdjacent && !staysAdjacent;
  });
}

// Valida se personagem consegue levantar de Caido
function canStandUp(character, maxMovement, remainingMovement) {
  if (!hasCondition(character, "prone")) {
    return { ok: false, reason: `${character.name} nao esta Caido.` };
  }
  const cost = Math.max(MIN_STAND_UP_COST, Math.ceil(maxMovement / 2));
  if (remainingMovement < cost) {
    return { ok: false, cost, reason: `Movimento insuficiente (precisa de ${cost}c).` };
  }
  return { ok: true, cost };
}

// Executa Levantar-se de Caido gastando ceil(MovMax / 2) de movimento
function standUpFromProne(character, maxMovement, remainingMovement) {
  const check = canStandUp(character, maxMovement, remainingMovement);
  if (!check.ok) return { ...check, remainingMovement };

  removeCondition(character, "prone");
  return {
    ok: true,
    cost: check.cost,
    remainingMovement: remainingMovement - check.cost
  };
}

// Salto Mundano (2c, F ou H + 1d6 >= 5): falha percorre 1c, gasta 2c e fica Caido
function attemptMundaneJump(character, remainingMovement, { attr = "H", rng } = {}) {
  const cannotMove = getEffectiveMovement(character, 1) === 0;
  if (cannotMove || remainingMovement < JUMP_MOVEMENT_COST) {
    return { ok: false, reason: `Movimento insuficiente para saltar (precisa de ${JUMP_MOVEMENT_COST}c).` };
  }

  const roll = rollD6(rng);
  const total = character.stats[attr] + roll.total;
  const success = total >= LEAP_2C_TARGET;

  if (!success) {
    addCondition(character, "prone");
  }

  return {
    ok: true,
    success,
    total,
    movedHouses: success ? JUMP_DISTANCE : JUMP_FAIL_DISTANCE,
    movementSpent: JUMP_MOVEMENT_COST,
    remainingMovement: remainingMovement - JUMP_MOVEMENT_COST
  };
}

module.exports = {
  ADJACENT_DISTANCE,
  FLANK_BONUS,
  JUMP_DISTANCE,
  LEAP_2C_TARGET,
  JUMP_TARGET_NUMBER: LEAP_2C_TARGET,
  getDistance,
  isAdjacent,
  getStepCost,
  checkFlanking,
  getOpportunityAttackers,
  canStandUp,
  standUpFromProne,
  attemptMundaneJump
};

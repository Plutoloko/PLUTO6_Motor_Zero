// turnEngine.js — Iniciativa, maquina de estados do turno e acoes como objetos (PLUTO 6 v3.1.1)

const { evaluateSurfaceOnEnter, igniteAndPropagate } = require("../spatial/surfaces");
const { getTileAt, getCoverBonusForTile, getElevationDelta, clampFlightAltitude, getFlightStepCost, isWithinMeleeReach } = require("../spatial/grid");
const { rollD6 } = require("../rules/dice");
const { executePhysicalAttack } = require("../rules/combat");
const { castAttackSpell, castAreaSpell, castContestSpell, castSupportSpell } = require("../rules/magic");
const { DISENGAGE_MINOR_ADVANTAGES, SMALL_AGILE_RACES } = require("../data/config");
const { createEvent, attachEvents } = require("./actionEvents");
const { canActInTurn, getEffectiveMovement, getMovementBudget } = require("../rules/conditions");
const {
  getDistance,
  getStepCost,
  checkFlanking,
  getOpportunityAttackers,
  standUpFromProne,
  attemptMundaneJump
} = require("../spatial/grid");

const TURN_PHASES = {
  TURN_START: "TURN_START",
  ACTION_PHASE: "ACTION_PHASE",
  TURN_END: "TURN_END"
};

const ACTION_TYPES = {
  MOVE: "MOVE",
  STAND_UP: "STAND_UP",
  JUMP: "JUMP",
  GUARD: "GUARD",
  ATTACK: "ATTACK",
  CAST_SPELL: "CAST_SPELL",
  DISENGAGE: "DISENGAGE",
  PLANT_FEET: "PLANT_FEET",
  END_TURN: "END_TURN"
};

const BASE_MOVEMENT = 3;
const { GUARD_FD_BONUS } = require("../data/config");

// Resolve direcao octagonal (8 direcoes) em Top-Down 2D: n, ne, e, se, s, sw, w, nw
function resolveTopDownFacing(fromPos, toPos, currentFacing = "s") {
  const stepX = Math.sign(toPos.x - fromPos.x);
  const stepY = Math.sign(toPos.y - fromPos.y);
  if (stepX === 0 && stepY === 0) return currentFacing;

  if (stepY < 0 && stepX === 0) return "n";
  if (stepY < 0 && stepX > 0) return "ne";
  if (stepY === 0 && stepX > 0) return "e";
  if (stepY > 0 && stepX > 0) return "se";
  if (stepY > 0 && stepX === 0) return "s";
  if (stepY > 0 && stepX < 0) return "sw";
  if (stepY === 0 && stepX < 0) return "w";
  return "nw";
}

// Calcula movimento total do personagem no turno (base + H, ajustado por condicoes)
function getTurnMovement(character) {
  const rawMove = BASE_MOVEMENT + (character.stats?.H || 0);
  return getMovementBudget(character, rawMove);
}

// Ordena combatentes por iniciativa (H + 1d6, desempate por H e id)
function rollInitiative(combatants, rng) {
  const entries = combatants.map(char => {
    const roll = rollD6(rng);
    const total = (char.stats?.H || 0) + roll.total;
    return { actorId: char.id, name: char.name, total, h: char.stats?.H || 0, roll: roll.total };
  });

  entries.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.h !== a.h) return b.h - a.h;
    return String(a.actorId).localeCompare(String(b.actorId));
  });

  return entries;
}

// Cria estado inicial do turno de um combatente
function createTurnState(actor) {
  actor.isGuarding = false;
  const allowed = actor.hp > 0 && canActInTurn(actor);
  const movementMax = allowed ? getTurnMovement(actor) : 0;

  return {
    actorId: actor.id,
    phase: allowed ? TURN_PHASES.ACTION_PHASE : TURN_PHASES.TURN_END,
    canAct: allowed,
    hasMajorAction: allowed,
    hasMinorAction: allowed,
    hasReaction: allowed,
    guardBonus: 0,
    hasGuarded: false,
    plantedFeet: false,
    isDisengaging: false,
    hasMoved: false,
    dodgesMax: actor.stats?.H || 0,
    dodgesUsed: 0,
    movementMax,
    movementRemaining: movementMax
  };
}

// Avanca fase quando nao ha mais recursos principais
function syncTurnPhase(turnState) {
  if (turnState.phase === TURN_PHASES.TURN_END) return;
  if (!turnState.hasMajorAction && !turnState.hasMinorAction && turnState.movementRemaining <= 0) {
    turnState.phase = TURN_PHASES.TURN_END;
  }
}

function getFootprintSize(unit) {
  if (!unit || unit.size === undefined || unit.size === null) return 1;
  if (typeof unit.size === "number") return Math.max(1, unit.size);
  const match = String(unit.size).match(/^(\d+)/);
  return match ? Math.max(1, Number(match[1])) : 1;
}

function footprintsOverlap(posA, sizeA, posB, sizeB) {
  return posA.x < posB.x + sizeB &&
    posA.x + sizeA > posB.x &&
    posA.y < posB.y + sizeB &&
    posA.y + sizeA > posB.y;
}

// Valida comando de movimento no tabuleiro octagonal Top-Down 2D
function validateMoveAction(actor, turnState, action, combatants = []) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.canAct) {
    return { ok: false, reason: "Personagem nao pode agir nesta fase." };
  }
  if (turnState.hasGuarded || turnState.plantedFeet) {
    return { ok: false, reason: "Personagem em Guarda ou com Pes Plantados nao pode mover-se." };
  }
  if (getEffectiveMovement(actor, 1) === 0) {
    return { ok: false, reason: "Condicao impede andar (levante-se ou solte-se)." };
  }
  const VALID_FACINGS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
  if (!actor.pos || !action.to) {
    return { ok: false, reason: "Posicao de origem ou destino ausente." };
  }
  if (!Number.isFinite(action.to.x) || !Number.isFinite(action.to.y)) {
    return { ok: false, reason: "Coordenadas de destino invalidas." };
  }
  if (action.facing !== undefined && action.facing !== null && !VALID_FACINGS.includes(action.facing)) {
    return { ok: false, reason: `Direcao facing invalida: ${action.facing}` };
  }

  const stepDist = getDistance(actor.pos, action.to);
  if (stepDist !== 1) {
    return { ok: false, reason: `Movimento exige passo adjacente de 1 casa (distancia ${stepDist}).` };
  }

  const actorSize = getFootprintSize(actor);
  const occupied = combatants.some(
    c => c && c.id !== actor.id && c.hp > 0 && c.pos &&
      footprintsOverlap(action.to, actorSize, c.pos, getFootprintSize(c))
  );
  if (occupied) {
    return { ok: false, reason: "Casa de destino ocupada por outra criatura." };
  }

  const stepCost = getStepCost(Boolean(action.difficultTerrain));
  if (turnState.movementRemaining < stepCost) {
    return { ok: false, reason: `Movimento insuficiente (custo ${stepCost}c).` };
  }

  const enemies = combatants.filter(c => {
    if (!c || c.id === actor.id) return false;
    if (actor.team && c.team) return c.team !== actor.team;
    return true;
  });

  const opportunityAttackers = getOpportunityAttackers(
    actor,
    actor.pos,
    action.to,
    enemies,
    { ...({ ...(action.moveOptions || {}), isDisengaging: Boolean(turnState.isDisengaging) }), isDisengaging: Boolean(turnState.isDisengaging) }
  );

  return { ok: true, stepCost, opportunityAttackers };
}

// Executa comando MOVE atualizando posicao e direcao octagonal no tabuleiro
function executeMoveAction(actor, turnState, action, combatants = []) {
  const check = validateMoveAction(actor, turnState, action, combatants);
  if (!check.ok) return { ok: false, reason: check.reason, turnState };

  const activeMap = action.map || turnState.map || null;
  const fromPos = { ...actor.pos };
  const flightExtraCost = getFlightStepCost({
    isDifficultTerrain: false,
    takingOff: Boolean(action.takingOff),
    landing: Boolean(action.landing)
  }) - 1;
  const totalMoveCost = check.stepCost + Math.max(0, flightExtraCost);
  if (totalMoveCost > turnState.movementRemaining) {
    return { ok: false, reason: "Movimento insuficiente para deslocamento espacial.", turnState };
  }

  actor.pos = { ...action.to };
  if (action.altitude !== undefined || actor.altitude !== undefined) {
    const rawAlt = action.altitude !== undefined ? action.altitude : actor.altitude;
    actor.altitude = action.landing ? 0 : clampFlightAltitude(rawAlt);
  }
  actor.facing = action.facing || resolveTopDownFacing(fromPos, actor.pos, actor.facing);
  turnState.movementRemaining -= totalMoveCost;
  turnState.hasMoved = true;
  syncTurnPhase(turnState);

  const destTile = getTileAt(activeMap, actor.pos);
  const elevationDelta = activeMap ? getElevationDelta(activeMap, fromPos, actor.pos) : 0;
  const oppIds = check.opportunityAttackers.map(e => e.id);
  const moveEvents = [
    createEvent("CharacterMoved", {
      actorId: actor.id,
      from: fromPos,
      to: { ...actor.pos },
      facing: actor.facing,
      cost: totalMoveCost,
      elevation: destTile.elevation,
      elevationDelta,
      submerged: destTile.submerged,
      terrain: destTile.terrain,
      cover: destTile.cover,
      surface: destTile.surface,
      altitude: actor.altitude || 0
    })
  ];
  if (oppIds.length > 0) {
    moveEvents.push(createEvent("OpportunityAttackTriggered", {
      actorId: actor.id,
      from: fromPos,
      to: { ...actor.pos },
      attackers: oppIds
    }));
  }
  const surfEvents = evaluateSurfaceOnEnter(actor, activeMap, actor.pos, { altitude: actor.altitude || 0 });
  for (const ev of surfEvents) {
    moveEvents.push(createEvent(ev.type, ev));
  }
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.MOVE,
    fromPos,
    toPos: { ...actor.pos },
    facing: actor.facing,
    spentMovement: check.stepCost,
    opportunityAttackers: oppIds,
    turnState
  }, moveEvents);
}

// Executa comando STAND_UP
function executeStandUpAction(actor, turnState) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.canAct) {
    return { ok: false, reason: "Personagem nao pode levantar agora.", turnState };
  }

  const res = standUpFromProne(actor, turnState.movementMax, turnState.movementRemaining);
  if (!res.ok) return { ok: false, reason: res.reason, turnState };

  turnState.movementRemaining = res.remainingMovement;
  syncTurnPhase(turnState);
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.STAND_UP,
    cost: res.cost,
    turnState
  }, [createEvent("CharacterStoodUp", { actorId: actor.id, cost: res.cost })]);
}

// Executa comando JUMP
function resolveJumpFacing(stepX, stepY, fallback) {
  const map = {
    "0:-1": "n",
    "1:-1": "ne",
    "1:0": "e",
    "1:1": "se",
    "0:1": "s",
    "-1:1": "sw",
    "-1:0": "w",
    "-1:-1": "nw"
  };
  return map[`${stepX}:${stepY}`] || fallback || "s";
}

function executeJumpAction(actor, turnState, action = {}, rng, combatants = []) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.canAct) {
    return { ok: false, reason: "Personagem nao pode saltar agora.", turnState };
  }
  if (turnState.hasGuarded || turnState.plantedFeet) {
    return { ok: false, reason: "Personagem em Guarda ou com Pes Plantados nao pode saltar.", turnState };
  }

  const hasTargetPos = Boolean(action && action.to);
  if (hasTargetPos && (!Number.isFinite(action.to.x) || !Number.isFinite(action.to.y))) {
    return { ok: false, reason: "Coordenadas de destino invalidas.", turnState };
  }

  const res = attemptMundaneJump(actor, turnState.movementRemaining, {
    attr: (action && action.attr) || "H",
    rng
  });
  if (!res.ok) return { ok: false, reason: res.reason, turnState };

  let fromPos = actor.pos ? { ...actor.pos } : null;
  let finalPos = fromPos;
  let oaAttackers = [];

  if (actor.pos && hasTargetPos) {
    const dx = action.to.x - fromPos.x;
    const dy = action.to.y - fromPos.y;
    const dist = getDistance(fromPos, action.to);
    if (dist < 1 || dist > 2) {
      return { ok: false, reason: `Salto invalido: distancia ${dist} (deve ser 1 ou 2).`, turnState };
    }

    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const movedCells = res.success ? 2 : 1;
    finalPos = {
      x: fromPos.x + stepX * movedCells,
      y: fromPos.y + stepY * movedCells
    };

    const occupied = combatants.some(c =>
      c &&
      c.id !== actor.id &&
      c.hp > 0 &&
      c.pos &&
      c.pos.x === finalPos.x &&
      c.pos.y === finalPos.y
    );
    if (occupied) {
      return { ok: false, reason: "Casa de destino do salto ocupada.", turnState };
    }

    actor.pos = finalPos;
    actor.facing = (action && action.facing) || resolveJumpFacing(stepX, stepY, actor.facing);

    const enemies = combatants.filter(c => {
      if (!c || c.id === actor.id) return false;
      if (actor.team && c.team) return c.team !== actor.team;
      return true;
    });
    const isFlying = Boolean(actor.isFlying || (Array.isArray(actor.advantages) && actor.advantages.includes("Voo")));
    oaAttackers = getOpportunityAttackers(actor, fromPos, finalPos, enemies, { isFlying });
  }

  turnState.movementRemaining = res.remainingMovement;
  turnState.hasMoved = true;
  syncTurnPhase(turnState);

  const events = [createEvent("CharacterJumped", {
    actorId: actor.id,
    jump: res,
    from: fromPos,
    to: finalPos ? { ...finalPos } : null
  })];
  if (oaAttackers.length > 0 && fromPos && finalPos) {
    events.push(createEvent("OpportunityAttackTriggered", {
      actorId: actor.id,
      from: fromPos,
      to: { ...finalPos },
      attackers: oaAttackers.map(e => e.id)
    }));
  }

  return attachEvents({
    ok: true,
    type: ACTION_TYPES.JUMP,
    jump: res,
    opportunityAttackers: oaAttackers.map(e => e.id),
    turnState
  }, events);
}
// Executa comando GUARD (Acao Menor, exige 0 casas andadas)
function executeGuardAction(actor, turnState) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.hasMinorAction) {
    return { ok: false, reason: "Acao Menor indisponivel para Guarda.", turnState };
  }
  if (turnState.hasMoved) {
    return { ok: false, reason: "Guarda exige 0 casas andadas no turno.", turnState };
  }

  turnState.hasMinorAction = false;
  turnState.guardBonus = GUARD_FD_BONUS;
  turnState.hasGuarded = true;
  actor.isGuarding = true;
  syncTurnPhase(turnState);
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.GUARD,
    guardBonus: GUARD_FD_BONUS,
    turnState
  }, [createEvent("CharacterGuarded", { actorId: actor ? actor.id : null, guardBonus: GUARD_FD_BONUS })]);
}

// Executa comando PLANT_FEET (Plantar os Pes: Acao Menor, 0 casas andadas)
function executePlantFeetAction(actor, turnState) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.hasMinorAction) {
    return { ok: false, reason: "Acao Menor indisponivel para Plantar os Pes.", turnState };
  }
  if (turnState.hasMoved) {
    return { ok: false, reason: "Plantar os Pes exige 0 casas andadas no turno.", turnState };
  }

  turnState.hasMinorAction = false;
  turnState.plantedFeet = true;
  syncTurnPhase(turnState);
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.PLANT_FEET,
    turnState
  }, [createEvent("CharacterPlantedFeet", { actorId: actor ? actor.id : null })]);
}

// Executa comando DISENGAGE (Acao Maior, ou Menor com vantagem especifica)
function executeDisengageAction(actor, turnState) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.canAct) {
    return { ok: false, reason: "Personagem nao pode Desengajar agora.", turnState };
  }
  const hasMinorAdv =
    (Array.isArray(actor.advantages) && actor.advantages.some(a => DISENGAGE_MINOR_ADVANTAGES.includes(a))) ||
    (actor.race && SMALL_AGILE_RACES.includes(actor.race));
  if (hasMinorAdv && turnState.hasMinorAction) {
    turnState.hasMinorAction = false;
  } else if (turnState.hasMajorAction) {
    turnState.hasMajorAction = false;
  } else {
    return { ok: false, reason: "Acao indisponivel para Desengajar.", turnState };
  }

  turnState.isDisengaging = true;
  syncTurnPhase(turnState);
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.DISENGAGE,
    turnState
  }, [createEvent("CharacterDisengaged", { actorId: actor ? actor.id : null })]);
}

// Executa comando ATTACK (Acao Maior) com controle de Reacao e limite de Esquivas
function executeAttackAction(actor, turnState, action, rng, combatants = []) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.hasMajorAction) {
    return { ok: false, reason: "Acao Maior indisponivel para Atacar.", turnState };
  }
  if (!action.target) {
    return { ok: false, reason: "Alvo ausente para ataque.", turnState };
  }
  const blockedByCondition = Array.isArray(actor.conditions) && (actor.conditions.includes("stunned") || actor.conditions.includes("paralyzed") || actor.conditions.includes("unconscious"));
  if (actor.hp <= 0 || blockedByCondition || (typeof canActInTurn === "function" && !canActInTurn(actor))) {
    return { ok: false, reason: `${actor.name} nao pode atacar (0 PV ou condicao impeditiva).`, turnState };
  }

  let reaction = action.reaction || "defend";
  const defState = action.defenderTurnState || null;
  let consumedDodge = false;
  if (reaction === "dodge" && defState) {
    if (!defState.hasReaction || defState.dodgesUsed >= defState.dodgesMax) {
      reaction = "defend";
    } else {
      defState.dodgesUsed += 1;
      defState.hasReaction = false;
      consumedDodge = true;
    }
  }

  const attackType = action.attackType || "melee";
  const activeMap = action.map || turnState.map || null;
  const actorAlt = actor.altitude || 0;
  const targetAlt = action.target.altitude || 0;
  if (attackType === "melee" && (actorAlt > 0 || targetAlt > 0)) {
    const maxVerticalDiff = Number.isFinite(action.maxVerticalDiff) ? action.maxVerticalDiff : 1;
    const inVerticalMelee = isWithinMeleeReach(actor.pos, action.target.pos, {
      altA: actorAlt,
      altB: targetAlt,
      maxVerticalDiff
    });
    if (!inVerticalMelee) {
      return { ok: false, reason: "Alvo fora do alcance vertical para ataque corpo a corpo.", turnState };
    }
  }

  let resolvedCoverBonus = action.coverBonus || 0;
  if (action.coverBonus === undefined && activeMap && action.target && action.target.pos) {
    const defTile = getTileAt(activeMap, action.target.pos);
    const coverInfo = getCoverBonusForTile(defTile, attackType === "ranged" ? "ranged_defense" : "melee_defense");
    resolvedCoverBonus = coverInfo.bonus;
  }

  const allies = combatants.filter(c => c && c.id !== actor.id && c.id !== action.target.id && (!actor.team || !c.team || c.team === actor.team));
  const flank = checkFlanking(actor, action.target, allies, { isMelee: attackType === "melee" });

  const result = executePhysicalAttack(actor, action.target, {
    flankBonus: flank.bonus,
    attackType,
    reaction,
    isGuarding: Boolean(action.isGuarding || (defState && defState.hasGuarded)),
    coverBonus: resolvedCoverBonus,
    element: action.element || "physical",
    flatReduction: action.flatReduction || 0,
    rng
  });

  if (result && result.ok === false) {
    if (consumedDodge && defState) {
      defState.dodgesUsed -= 1;
      defState.hasReaction = true;
    }
    return { ok: false, reason: result.reason || "Ataque invalido.", result, turnState };
  }

  turnState.hasMajorAction = false;
  syncTurnPhase(turnState);

  const events = [
    createEvent("AttackExecuted", {
      actorId: actor.id,
      targetId: action.target.id,
      attackType,
      reaction,
      flankBonus: flank.bonus,
      hit: Boolean(result && result.hit),
      damage: result ? result.damage : 0
    })
  ];
  if (result && Array.isArray(result.events)) {
    events.push(...result.events);
  }
  const atkMap = action.map || turnState.map || null;
  const atkPos = action.pos || (action.target && action.target.pos) || null;
  if (action.element === "fire" && atkMap && atkPos) {
    const ignEvents = igniteAndPropagate(atkMap, atkPos, { element: "fire" });
    for (const ev of ignEvents) {
      events.push(createEvent(ev.type, ev));
    }
  }
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.ATTACK,
    reactionUsed: reaction,
    result,
    turnState
  }, events);
}

// Executa comando CAST_SPELL (Acao Maior)
function executeCastSpellAction(actor, turnState, action, rng) {
  if (turnState.phase !== TURN_PHASES.ACTION_PHASE || !turnState.hasMajorAction) {
    return { ok: false, reason: "Acao Maior indisponivel para Conjurar.", turnState };
  }
  if (!action.spell) {
    return { ok: false, reason: "Magia ausente para conjuracao.", turnState };
  }

  const mode = action.mode || action.spell.mode || "attack";
  if (mode !== "support" && !action.target) {
    return { ok: false, reason: "Alvo ausente para magia.", turnState };
  }
  const opts = { discounts: action.discounts || 0, coverBonus: action.coverBonus || 0, rng };
  let result;
  if (mode === "support") result = castSupportSpell(actor, action.target || actor, action.spell, opts);
  else if (mode === "area") result = castAreaSpell(actor, action.target, action.spell, opts);
  else if (mode === "contest") result = castContestSpell(actor, action.target, action.spell, opts);
  else result = castAttackSpell(actor, action.target, action.spell, opts);

  if (!result.ok) {
    return { ok: false, reason: result.reason, result, turnState };
  }

  turnState.hasMajorAction = false;
  syncTurnPhase(turnState);
  const spellEvents = [];
  const spellMap = action.map || turnState.map || null;
  const spellPos = action.pos || (action.target && action.target.pos) || null;
  const spellElement = action.element || (action.spell && action.spell.element) || null;
  if (spellElement === "fire" && spellMap && spellPos) {
    const ignEvents = igniteAndPropagate(spellMap, spellPos, { element: "fire" });
    for (const ev of ignEvents) {
      spellEvents.push(createEvent(ev.type, ev));
    }
  }
  return attachEvents({
    ok: true,
    type: ACTION_TYPES.CAST_SPELL,
    result,
    turnState
  }, [createEvent("SpellCast", { actorId: actor.id, spell: action.spell.name, targetId: action.target?.id || actor.id })]);
}

// Despacha acoes como objetos ({ type, actorId, ... })
function dispatchAction(action, { actor, turnState, combatants = [], rng } = {}) {
  if (!action || !action.type) {
    return { ok: false, reason: "Acao invalida: tipo ausente.", turnState };
  }
  if (!actor || !turnState) {
    return { ok: false, reason: "Ator ou estado de turno ausente.", turnState };
  }
  if (turnState.actorId && turnState.actorId !== actor.id) {
    return { ok: false, reason: "Acao nao pertence ao ator do turno atual.", turnState };
  }
  if (action.actorId && action.actorId !== actor.id) {
    return { ok: false, reason: "Acao nao pertence ao ator do turno atual.", turnState };
  }

  switch (action.type) {
    case ACTION_TYPES.MOVE:
      return executeMoveAction(actor, turnState, action, combatants);
    case ACTION_TYPES.STAND_UP:
      return executeStandUpAction(actor, turnState);
    case ACTION_TYPES.JUMP:
      return executeJumpAction(actor, turnState, action, rng, combatants);
    case ACTION_TYPES.GUARD:
      return executeGuardAction(actor, turnState);
    case ACTION_TYPES.PLANT_FEET:
      return executePlantFeetAction(actor, turnState);
    case ACTION_TYPES.DISENGAGE:
      return executeDisengageAction(actor, turnState);
    case ACTION_TYPES.ATTACK:
      return executeAttackAction(actor, turnState, action, rng, combatants);
    case ACTION_TYPES.CAST_SPELL:
      return executeCastSpellAction(actor, turnState, action, rng);
    case ACTION_TYPES.END_TURN:
      turnState.phase = TURN_PHASES.TURN_END;
      return attachEvents({
    ok: true,
    type: ACTION_TYPES.END_TURN,
    turnState
  }, [createEvent("TurnEnded", { actorId: actor ? actor.id : null })]);
    default:
      return { ok: false, reason: `Tipo de acao desconhecido: ${action.type}`, turnState };
  }
}

module.exports = {
  TURN_PHASES,
  ACTION_TYPES,
  BASE_MOVEMENT,
  GUARD_FD_BONUS,
  GUARD_DEFENSE_BONUS: GUARD_FD_BONUS,
  resolveTopDownFacing,
  getTurnMovement,
  rollInitiative,
  createTurnState,
  validateMoveAction,
  dispatchAction
};

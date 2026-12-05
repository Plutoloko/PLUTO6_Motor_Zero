// combat.js — Motor puro de combate físico, Esquiva, Matriz e Morte (PLUTO 6 v3.1.1)

const { GUARD_FD_BONUS, CONCENTRATION_MIN_TARGET } = require("../data/config");
const { createCharacter } = require("./character");
const { rollD6, formatRoll } = require("./dice");
const { createEvent, attachEvents } = require("../engine/actionEvents");
const { getConditionModifiers, canActInTurn, canUseReactions, handleDamageOrPushConditions, addCondition } = require("./conditions");
const { shouldRollDeathTest } = require("./progression");

function rollPhysicalAttack(attacker, attackType = "melee", rng) {
  const attrName = attackType === "ranged" ? "PdF" : "F";
  const baseAttr = attacker.stats[attrName];
  const roll = rollD6(rng);
  const effectiveAttr = roll.isCrit ? baseAttr * 2 : baseAttr;
  const fa = attacker.stats.H + effectiveAttr + roll.total;

  return { attrName, baseAttr, effectiveAttr, roll, fa, isAutoMiss: roll.isFumble };
}

function rollDefense(defender, isGuarding = false, coverBonus = 0, rng) {
  const roll = rollD6(rng);
  const effectiveA = roll.isCrit ? defender.stats.A * 2 : defender.stats.A;
  const guardBonus = isGuarding ? GUARD_FD_BONUS : 0;
  const fd = defender.stats.H + effectiveA + guardBonus + coverBonus + roll.total;

  return { effectiveA, guardBonus, coverBonus, roll, fd };
}

function resolveDodge(fa, defender, coverBonus = 0, rng) {
  const defRoll = rollD6(rng);
  const effectiveH = defRoll.isCrit ? defender.stats.H * 2 : defender.stats.H;
  const dodgeTotal = effectiveH + defender.dodgeBonus + coverBonus + defRoll.total;

  return { defRoll, effectiveH, coverBonus, dodgeTotal, dodged: dodgeTotal > fa };
}

function getElementMultiplier(defender, element) {
  if (!defender || !defender.elemental || !element) {
    return { mult: 1, label: "1x (Normal)" };
  }
  if (Array.isArray(defender.elemental.immune) && defender.elemental.immune.includes(element)) {
    return { mult: 0, label: "0x (IMUNE)" };
  }
  if (Array.isArray(defender.elemental.weak) && defender.elemental.weak.includes(element)) {
    return { mult: 2, label: "2x (FRAQUEZA)" };
  }
  if (Array.isArray(defender.elemental.resist) && defender.elemental.resist.includes(element)) {
    return { mult: 0.5, label: "1/2x (RESISTÊNCIA)" };
  }
  return { mult: 1, label: "1x (Normal)" };
}

function calculateFinalDamage(rawDamage, defender, element = "physical", flatReduction = 0) {
  if (rawDamage <= 0) return { finalDamage: 0, multLabel: "N/A" };
  const { mult, label } = getElementMultiplier(defender, element);
  if (mult === 0) return { finalDamage: 0, multLabel: label };

  const afterMatrix = Math.floor(rawDamage * mult);
  const finalDamage = Math.max(1, afterMatrix - flatReduction);
  return { finalDamage, multLabel: label };
}

function checkConcentration(caster, damageTaken, rng) {
  const target = Math.max(CONCENTRATION_MIN_TARGET, Math.floor(damageTaken / 2));
  const roll = rollD6(rng);
  const total = caster.stats.R + roll.total;
  const kept = total >= target;
  const log = `[CONCENTRAÇÃO] ${formatRoll(roll)} -> R(${caster.stats.R}) + Dado(${roll.total}) = ${total} vs Meta(${target}) -> ${kept ? "MANTEVE" : "PERDEU"}`;
  return { kept, total, target, roll, log };
}

function resolveDeathTest(defender, rng) {
  const logs = [`[TESTE DE MORTE] ${defender.name} chegou a 0 PV!`];

  if (!shouldRollDeathTest(defender)) {
    addCondition(defender, "unconscious");
    logs.push(`-> LACAIO DERROTADO! ${defender.name} cai sem Teste de Morte.`);
    return { status: "defeated_minion", roll: null, logs };
  }

  if (defender.conditions.includes("dying_next_round")) {
    logs.push(`-> ESTADO CR?TICO MANTIDO! ${defender.name} j? est? em risco de morte na pr?xima rodada.`);
    return { status: "dying_next_round", roll: null, logs };
  }

  const deathRoll = rollD6(rng);
  logs[0] = `[TESTE DE MORTE] ${defender.name} chegou a 0 PV! ${formatRoll(deathRoll)}`;

  if (deathRoll.isFumble) {
    defender.hp = 1;
    if (!defender.conditions.includes("disoriented")) defender.conditions.push("disoriented");
    logs.push(`-> SOBREVIVEU POR UM FIO! ${defender.name} retorna com 1 PV (condi??o: disoriented).`);
    return { status: "revived_disoriented", roll: deathRoll, logs };
  }

  if (deathRoll.isCrit) {
    if (!defender.conditions.includes("dying_next_round")) defender.conditions.push("dying_next_round");
    logs.push(`-> ESTADO CR?TICO! ${defender.name} morre na pr?xima rodada se n?o for curado!`);
    return { status: "dying_next_round", roll: deathRoll, logs };
  }

  addCondition(defender, "unconscious");
  logs.push(`-> ${defender.name} caiu inconsciente / derrotado (0 PV)!`);
  return { status: "unconscious", roll: deathRoll, logs };
}

function executePhysicalAttack(
  attacker,
  defender,
  { attackType = "melee", reaction = "defend", isGuarding = false, coverBonus = 0, element = "physical", flatReduction = 0, flankBonus = 0, rng, verbose = false } = {}
) {
  const logs = [];
  if (attacker.hp <= 0 || !canActInTurn(attacker)) {
    const reason = `${attacker.name} nao pode atacar (0 PV ou condicao impeditiva).`;
    logs.push(reason);
    return attachEvents({ ok: false, hit: false, damage: 0, deathTest: null, reason, logs }, []);
  }
  logs.push(`--- ${attacker.name} ataca ${defender.name} (${attackType.toUpperCase()} | Elem: ${element} | Reação: ${reaction.toUpperCase()}) ---`);

  const atk = rollPhysicalAttack(attacker, attackType, rng);
  const atkMods = getConditionModifiers(attacker);
  const atkCondMod = (attackType === "melee" ? atkMods.meleeHMod : atkMods.rangedHMod) + atkMods.allTestsMod;
  const weaponBonus = attacker.magicItems?.weapon?.bonus || 0;
  atk.fa = Math.max(0, atk.fa + atkCondMod + weaponBonus + flankBonus);
  logs.push(`[ATAQUE] ${formatRoll(atk.roll)}`);

  if (atk.isAutoMiss) {
    logs.push("-> FALHA CRITICA! O ataque errou automaticamente (0 de dano).");
    if (verbose) console.log(logs.join("\n"));
    return attachEvents({ hit: false, damage: 0, deathTest: null, logs }, [
      createEvent("AttackResolved", {
        attackerId: attacker.id,
        defenderId: defender.id,
        attackType,
        fa: 0,
        hit: false,
        damage: 0,
        element,
        multLabel: "AUTO_MISS"
      })
    ]);
  }

  logs.push(`-> FA = H(${attacker.stats.H}) + ${atk.attrName}(${atk.effectiveAttr}) + Dado(${atk.roll.total}) = ${atk.fa}`);

  let rawDamage = 0;

  const defMods = getConditionModifiers(defender);
  const armorBonus = defender.magicItems?.armor?.bonus || 0;
  if (reaction === "dodge" && canUseReactions(defender) && !defMods.isHelpless) {
    const dodge = resolveDodge(atk.fa, defender, coverBonus + defMods.dodgeHMod + defMods.allTestsMod, rng);
    logs.push(`[ESQUIVA] ${formatRoll(dodge.defRoll)}`);
    logs.push(`-> Esquiva = H(${dodge.effectiveH}) + Bônus(${defender.dodgeBonus}) + Cob(${dodge.coverBonus}) + Dado(${dodge.defRoll.total}) = ${dodge.dodgeTotal} vs FA(${atk.fa})`);

    if (dodge.dodged) {
      logs.push("-> ESQUIVOU! Nenhum dano sofrido.");
      if (verbose) console.log(logs.join("\n"));
      return attachEvents({ hit: false, damage: 0, deathTest: null, logs }, [
        createEvent("AttackResolved", {
          attackerId: attacker.id,
          defenderId: defender.id,
          attackType,
          fa: atk.fa,
          hit: false,
          damage: 0,
          element,
          multLabel: "DODGED"
        })
      ]);
    }
    rawDamage = Math.max(0, atk.fa - (defender.stats.A + armorBonus));
    logs.push(`-> FALHOU NA ESQUIVA! Sem FD — desconta apenas Armadura A(${defender.stats.A}) -> Base: ${rawDamage}`);
  } else if (defMods.isHelpless) {
    rawDamage = Math.max(0, atk.fa - defender.stats.A);
    logs.push(`-> INDEFESO! Sem FD ? desconta apenas Armadura A(${defender.stats.A}) -> Base: ${rawDamage}`);
  } else {
    const def = rollDefense(defender, isGuarding, coverBonus, rng);
    const defCondMod = defMods.fdMod + (attackType === "melee" ? defMods.meleeFdMod : 0) + defMods.allTestsMod;
    const effectiveFd = Math.max(0, def.fd + defCondMod + armorBonus);
    logs.push(`[DEFESA] ${formatRoll(def.roll)}`);
    logs.push(`-> FD = H(${defender.stats.H}) + A(${def.effectiveA}) + Guarda(${def.guardBonus}) + Cob(${def.coverBonus}) + Dado(${def.roll.total}) = ${effectiveFd}`);
    rawDamage = Math.max(0, atk.fa - effectiveFd);
  }

  const { finalDamage, multLabel } = calculateFinalDamage(rawDamage, defender, element, flatReduction);
  defender.hp = Math.max(0, defender.hp - finalDamage);

  logs.push(`-> Matriz: ${multLabel} | Redução fixa: -${flatReduction} | Dano final: ${finalDamage}`);
  logs.push(`-> PV restante de ${defender.name}: ${defender.hp}/${defender.maxHp}`);

  if (finalDamage > 0) {
    handleDamageOrPushConditions(defender);
    if (defender.activeConcentration) {
      const conc = checkConcentration(defender, finalDamage, rng);
      logs.push(conc.log);
      if (!conc.kept) defender.activeConcentration = null;
    }
  }

  let deathTest = null;
  if (finalDamage > 0 && defender.hp === 0) {
    deathTest = resolveDeathTest(defender, rng);
    logs.push(...deathTest.logs);
  }

  if (verbose) console.log(logs.join("\n"));
  const atkEvents = [
    createEvent("AttackResolved", {
      attackerId: attacker.id,
      defenderId: defender.id,
      attackType,
      fa: atk.fa,
      hit: finalDamage > 0,
      damage: finalDamage,
      element,
      multLabel
    })
  ];
  if (finalDamage > 0) {
    atkEvents.push(createEvent("DamageApplied", {
      targetId: defender.id,
      sourceId: attacker.id,
      damage: finalDamage,
      element,
      multLabel
    }));
  }
  if (deathTest) {
    atkEvents.push(createEvent("DeathTestResolved", {
      targetId: defender.id,
      status: deathTest.status
    }));
  }
  return attachEvents({ hit: finalDamage > 0, damage: finalDamage, deathTest, logs }, atkEvents);
}

if (require.main === module) {
  const hero = createCharacter({ name: "Guerreiro", F: 3, H: 2, R: 1, A: 2, dodgeBonus: 1 });
  const boss = createCharacter({ name: "Ogre Chefe", F: 5, H: 2, R: 5, A: 3, isBoss: true });
  executePhysicalAttack(hero, boss, { reaction: "defend", isGuarding: true, verbose: true });
  executePhysicalAttack(boss, hero, { reaction: "dodge", verbose: true });
}

module.exports = {
  rollPhysicalAttack, rollDefense, resolveDodge,
  calculateFinalDamage, checkConcentration, resolveDeathTest, executePhysicalAttack
};

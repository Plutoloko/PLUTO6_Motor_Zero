// magic.js — Motor de Magia: Limite Hx5, Dado Selvagem (so critico), Area 3B e Somatico 4B (PLUTO 6 v3.1.1)

const { rollD6, rollWildD6, formatRoll } = require("./dice");
const { createEvent, attachEvents } = require("../engine/actionEvents");
const { spendMp } = require("./resources");
const { hasCondition, canCastSpells, canActInTurn, handleDamageOrPushConditions, getConditionModifiers, addCondition } = require("./conditions");
const { rollDefense, calculateFinalDamage, resolveDeathTest, checkConcentration } = require("./combat");
const { getBossControlBonus } = require("./progression");

const COMPLEXITY_MULTIPLIER = 5;
const SOMATIC_CONCENTRATION_TARGET = 5;
const HALF_DAMAGE_MULTIPLIER = 0.5;
const DEFAULT_SPELL_DICE = 1;

// Verifica se Agarrado ou Imobilizado exige Teste de Concentracao (Regra 4B)
function checkSomaticConcentration(caster, rng) {
  const isRestrained = hasCondition(caster, "grappled") || hasCondition(caster, "immobilized");
  if (!isRestrained) return { ok: true };

  const roll = rollD6(rng);
  const total = caster.stats.R + roll.total;
  const passed = total >= SOMATIC_CONCENTRATION_TARGET;
  return {
    ok: passed,
    reason: passed ? null : `Falhou na Concentracao somatica (${total} < ${SOMATIC_CONCENTRATION_TARGET}).`
  };
}

// Valida se o conjurador pode lancar a magia (Silenciado, Somatico 4B, Hx5 e PM)
function validateSpellCast(caster, spell, { discounts = 0, ignoreComplexityLimit = false, rng } = {}) {
  if (caster.hp <= 0) {
    return { ok: false, reason: `${caster.name} esta com 0 PV e nao pode conjurar.` };
  }
  if (!spell || typeof spell.cost !== "number" || !Number.isFinite(spell.cost) || spell.cost < 0) {
    return { ok: false, reason: `Custo de magia invalido: ${spell ? spell.cost : undefined}.` };
  }
  if (!canActInTurn(caster)) {
    return { ok: false, reason: `${caster.name} nao pode agir para conjurar.` };
  }
  if (!canCastSpells(caster)) {
    return { ok: false, reason: `${caster.name} esta Silenciado e nao pode conjurar.` };
  }

  const maxComplexity = caster.stats.H * COMPLEXITY_MULTIPLIER;
  if (!ignoreComplexityLimit && spell.cost > maxComplexity) {
    return { ok: false, reason: `Custo (${spell.cost} PM) excede o limite Hx5 (${maxComplexity} PM).` };
  }

  const mpCheck = spendMp(caster, spell.cost, discounts);
  if (!mpCheck.ok) {
    return { ok: false, reason: `PM insuficiente (precisa de ${mpCheck.required}, tem ${mpCheck.remaining}).` };
  }

  const somatic = checkSomaticConcentration(caster, rng);
  if (!somatic.ok) {
    return { ok: false, spentMp: mpCheck.spent, reason: somatic.reason };
  }

  return { ok: true, spentMp: mpCheck.spent };
}

// Regra de Concentracao 5e: mantem apenas 1 ativa por vez
function applyConcentration(caster, spell, { allowDualConcentration = false } = {}) {
  if (!spell.concentration) return { replaced: null };

  const previous = caster.activeConcentration || null;
  if (!allowDualConcentration) {
    caster.activeConcentration = spell.name;
    return { replaced: previous };
  }
  return { replaced: null };
}

// Buffs e Curas em aliados voluntarios: sucesso automatico (Dado Selvagem so explode no 6)
function castSupportSpell(caster, target, spell, { discounts = 0, rng } = {}) {
  const check = validateSpellCast(caster, spell, { discounts, rng });
  if (!check.ok) return { ok: false, reason: check.reason, logs: [check.reason] };

  const logs = [`[MAGIA SUPORTE] ${caster.name} conjurou ${spell.name} (${check.spentMp} PM).`];
  const conc = applyConcentration(caster, spell);
  if (conc.replaced) logs.push(`-> Concentracao anterior encerrada: ${conc.replaced}.`);

  let healed = 0;
  if (spell.healDice > 0) {
    const roll = rollWildD6(spell.healDice, rng);
    healed = roll.total;
    target.hp = Math.min(target.maxHp, target.hp + healed);
    logs.push(`-> ${formatRoll(roll)} | Curado: +${healed} PV (${target.hp}/${target.maxHp}).`);
  }

  return attachEvents({ ok: true, spentMp: check.spentMp, healed, logs }, [createEvent("SpellCast", { actorId: caster.id, targetId: target.id, spell: spell.name, mode: "support", healed })]);
}

// Magia Ofensiva (FA vs FD): suporta FA fixa (diceCount: 0) e Dado Selvagem (so explode no 6)
function castAttackSpell(caster, target, spell, { discounts = 0, coverBonus = 0, rng } = {}) {
  const check = validateSpellCast(caster, spell, { discounts, rng });
  if (!check.ok) return { ok: false, reason: check.reason, logs: [check.reason] };

  const logs = [`[MAGIA ATAQUE] ${caster.name} lancou ${spell.name} em ${target.name} (${check.spentMp} PM).`];
  const diceCount = spell.diceCount !== undefined ? spell.diceCount : DEFAULT_SPELL_DICE;
  const roll = diceCount > 0 ? rollWildD6(diceCount, rng) : { total: 0, rolls: [] };

  const casterMods = getConditionModifiers(caster);
  const targetMods = getConditionModifiers(target);
  const armorBonus = target.magicItems?.armor?.bonus || 0;
  const isGuarding = Boolean(target.isGuarding);
  const fa = Math.max(0, caster.stats.H + roll.total + (spell.faBonus || 0) + casterMods.rangedHMod + casterMods.allTestsMod);
  let effectiveFd;
  if (targetMods.isHelpless) {
    effectiveFd = target.stats.A + armorBonus;
  } else {
    const def = rollDefense(target, isGuarding, coverBonus, rng);
    effectiveFd = Math.max(0, def.fd + targetMods.fdMod + targetMods.allTestsMod + armorBonus);
  }
  const baseDamage = Math.max(0, fa - effectiveFd);
  const { finalDamage, multLabel } = calculateFinalDamage(baseDamage, target, spell.element || "physical");

  target.hp = Math.max(0, target.hp - finalDamage);
  if (finalDamage > 0) {
    handleDamageOrPushConditions(target);
    if (target.activeConcentration) {
      const conc = checkConcentration(target, finalDamage, rng);
      if (!conc.kept) target.activeConcentration = null;
    }
  }
  logs.push(`-> FA ${fa} vs FD ${effectiveFd} | Matriz: ${multLabel} | Dano: ${finalDamage}`);

  let deathTest = null;
  if (finalDamage > 0 && target.hp === 0) {
    deathTest = resolveDeathTest(target, rng);
    logs.push(...deathTest.logs);
  }

  return attachEvents({ ok: true, spentMp: check.spentMp, damage: finalDamage, deathTest, roll, logs }, [createEvent("SpellCast", { actorId: caster.id, targetId: target.id, spell: spell.name, mode: "attack", damage: finalDamage })]);
}

// Magia de Area (Regra 3B): alvo testa H ou R; se passar sofre metade do dano
function castAreaSpell(caster, target, spell, { discounts = 0, rng } = {}) {
  const check = validateSpellCast(caster, spell, { discounts, rng });
  if (!check.ok) return { ok: false, reason: check.reason, logs: [check.reason] };

  const diceCount = spell.diceCount !== undefined ? spell.diceCount : DEFAULT_SPELL_DICE;
  const spellRoll = diceCount > 0 ? rollWildD6(diceCount, rng) : { total: 0 };
  const saveRoll = rollD6(rng);

  const resistAttr = spell.resistAttr || "H";
  const areaCasterMods = getConditionModifiers(caster);
  const areaTargetMods = getConditionModifiers(target);
  const spellPower = Math.max(0, caster.stats.H + spellRoll.total + (spell.faBonus || 0) + areaCasterMods.allTestsMod);
  const saveTotal = Math.max(0, target.stats[resistAttr] + saveRoll.total + areaTargetMods.allTestsMod);
  const saved = saveTotal >= spellPower;

  const rawDamage = saved ? Math.floor(spellPower * HALF_DAMAGE_MULTIPLIER) : spellPower;
  const { finalDamage, multLabel } = calculateFinalDamage(rawDamage, target, spell.element || "physical");
  target.hp = Math.max(0, target.hp - finalDamage);
  if (finalDamage > 0) {
    handleDamageOrPushConditions(target);
    if (target.activeConcentration) {
      const conc = checkConcentration(target, finalDamage, rng);
      if (!conc.kept) target.activeConcentration = null;
    }
  }

  const logs = [`[MAGIA AREA] ${spell.name}: Poder ${spellPower} vs ${resistAttr}(${saveTotal}) -> ${saved ? "1/2 DANO" : "CHEIO"} | ${multLabel} | Dano: ${finalDamage}`];
  let deathTest = null;
  if (finalDamage > 0 && target.hp === 0) {
    deathTest = resolveDeathTest(target, rng);
    logs.push(...deathTest.logs);
  }
  return attachEvents({ ok: true, spentMp: check.spentMp, saved, damage: finalDamage, deathTest, logs }, [createEvent("SpellCast", { actorId: caster.id, targetId: target.id, spell: spell.name, mode: "area", damage: finalDamage, saved })]);
}

// Disputa Magica (H + 1d6! vs R/H + 1d6 + Bonus Anti-Stun-Lock de Chefe)
function castContestSpell(caster, target, spell, { discounts = 0, rng } = {}) {
  const check = validateSpellCast(caster, spell, { discounts, rng });
  if (!check.ok) return { ok: false, reason: check.reason, logs: [check.reason] };

  const logs = [`[DISPUTA MAGICA] ${caster.name} lancou ${spell.name} em ${target.name} (${check.spentMp} PM).`];

  const casterRoll = rollWildD6(DEFAULT_SPELL_DICE, rng);
  const targetRoll = rollD6(rng);
  const resistAttr = spell.resistAttr || "R";
  const bossBonus = getBossControlBonus(target, spell.appliesCondition);

  const contestCasterMods = getConditionModifiers(caster);
  const contestTargetMods = getConditionModifiers(target);
  const casterTotal = Math.max(0, caster.stats.H + casterRoll.total + contestCasterMods.allTestsMod);
  const targetTotal = Math.max(0, target.stats[resistAttr] + targetRoll.total + bossBonus + contestTargetMods.allTestsMod);
  const success = casterTotal >= targetTotal;

  if (success) {
    const conc = applyConcentration(caster, spell);
    if (conc.replaced) logs.push(`-> Concentracao anterior encerrada: ${conc.replaced}.`);
    if (spell.appliesCondition) {
      addCondition(target, spell.appliesCondition);
    }
  }

  logs.push(`-> Conjurador: ${casterTotal} vs Alvo (${resistAttr}+${bossBonus}): ${targetTotal} -> ${success ? "SUCESSO" : "RESISTIU"}`);
  return attachEvents({ ok: true, spentMp: check.spentMp, success, casterTotal, targetTotal, logs }, [createEvent("SpellCast", { actorId: caster.id, targetId: target.id, spell: spell.name, mode: "contest", success })]);
}

module.exports = {
  COMPLEXITY_MULTIPLIER,
  SOMATIC_CONCENTRATION_TARGET,
  validateSpellCast,
  applyConcentration,
  castSupportSpell,
  castAttackSpell,
  castAreaSpell,
  castContestSpell
};

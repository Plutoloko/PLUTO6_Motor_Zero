// combat.js — Combate Físico, FA vs Esquiva, Matriz Elemental e Regra de Morte (PLUTO 6 v3.1.1 — Bloco 2)

const { createCharacter } = require("./character");
const { rollD6, formatRoll } = require("./dice");

function rollPhysicalAttack(attacker, attackType = "melee") {
  const attrName = attackType === "ranged" ? "PdF" : "F";
  const baseAttr = attacker.stats[attrName];
  const roll = rollD6();

  const effectiveAttr = roll.isCrit ? baseAttr * 2 : baseAttr;
  const fa = attacker.stats.H + effectiveAttr + roll.total;

  return { attrName, baseAttr, effectiveAttr, roll, fa, isAutoMiss: roll.isFumble };
}

function rollDefense(defender, isGuarding = false, coverBonus = 0) {
  const roll = rollD6();
  const effectiveA = roll.isCrit ? defender.stats.A * 2 : defender.stats.A;
  const guardBonus = isGuarding ? 2 : 0;
  const fd = defender.stats.H + effectiveA + guardBonus + coverBonus + roll.total;

  return { effectiveA, guardBonus, coverBonus, roll, fd };
}

function resolveDodge(fa, defender, coverBonus = 0) {
  const defRoll = rollD6();
  // Regra 3B: Crítico (6) na Esquiva dobra H
  const effectiveH = defRoll.isCrit ? defender.stats.H * 2 : defender.stats.H;
  const dodgeTotal = effectiveH + defender.dodgeBonus + coverBonus + defRoll.total;

  // Regra 1B: Empate favorece o atacante (Esquiva > FA)
  return { defRoll, effectiveH, coverBonus, dodgeTotal, dodged: dodgeTotal > fa };
}

function getElementMultiplier(defender, element) {
  if (!element || element === "physical") return { mult: 1, label: "1x (Normal)" };
  if (defender.elemental.immune.includes(element)) return { mult: 0, label: "0x (IMUNE)" };
  if (defender.elemental.weak.includes(element)) return { mult: 2, label: "2x (FRAQUEZA)" };
  if (defender.elemental.resist.includes(element)) return { mult: 0.5, label: "1/2x (RESISTÊNCIA)" };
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

function checkConcentration(caster, damageTaken) {
  // Regra 6A: meta = max(5, floor(dano / 2))
  const target = Math.max(5, Math.floor(damageTaken / 2));
  const roll = rollD6();
  const total = caster.stats.R + roll.total;
  const kept = total >= target;
  console.log(`[CONCENTRAÇÃO] ${formatRoll(roll)} -> R(${caster.stats.R}) + Dado(${roll.total}) = ${total} vs Meta(${target}) -> ${kept ? "MANTEVE" : "PERDEU"}`);
  return kept;
}

function resolveDeathTest(defender) {
  const deathRoll = rollD6();
  console.log(`[TESTE DE MORTE] ${defender.name} chegou a 0 PV! ${formatRoll(deathRoll)}`);

  if (deathRoll.isFumble) {
    defender.hp = 1;
    if (!defender.conditions.includes("disoriented")) defender.conditions.push("disoriented");
    console.log(`-> SOBREVIVEU POR UM FIO! ${defender.name} retorna com 1 PV (condição: disoriented).`);
    return "revived_disoriented";
  }

  if (deathRoll.isCrit) {
    console.log(`-> ESTADO CRÍTICO! ${defender.name} morre na próxima rodada se não for curado!`);
    return "dying_next_round";
  }

  console.log(`-> ${defender.name} caiu inconsciente / derrotado (0 PV)!`);
  return "unconscious";
}

function executePhysicalAttack(
  attacker,
  defender,
  { attackType = "melee", reaction = "defend", isGuarding = false, coverBonus = 0, element = "physical", flatReduction = 0 } = {}
) {
  console.log(`\n--- ${attacker.name} ataca ${defender.name} (${attackType.toUpperCase()} | Elem: ${element} | Reação: ${reaction.toUpperCase()}) ---`);

  const atk = rollPhysicalAttack(attacker, attackType);
  console.log(`[ATAQUE] ${formatRoll(atk.roll)}`);

  if (atk.isAutoMiss) {
    console.log("-> FALHA CRÍTICA! O ataque errou automaticamente (0 de dano).");
    return { hit: false, damage: 0 };
  }

  console.log(`-> FA = H(${attacker.stats.H}) + ${atk.attrName}(${atk.effectiveAttr}) + Dado(${atk.roll.total}) = ${atk.fa}`);

  let rawDamage = 0;

  if (reaction === "dodge") {
    const dodge = resolveDodge(atk.fa, defender, coverBonus);
    console.log(`[ESQUIVA] ${formatRoll(dodge.defRoll)}`);
    console.log(`-> Esquiva = H(${dodge.effectiveH}) + Bônus(${defender.dodgeBonus}) + Cob(${dodge.coverBonus}) + Dado(${dodge.defRoll.total}) = ${dodge.dodgeTotal} vs FA(${atk.fa})`);

    if (dodge.dodged) {
      console.log("-> ESQUIVOU! Nenhum dano sofrido.");
      return { hit: false, damage: 0 };
    }
    rawDamage = Math.max(0, atk.fa - defender.stats.A);
    console.log(`-> FALHOU NA ESQUIVA! Sem FD — desconta apenas Armadura A(${defender.stats.A}) -> Base: ${rawDamage}`);
  } else {
    const def = rollDefense(defender, isGuarding, coverBonus);
    console.log(`[DEFESA] ${formatRoll(def.roll)}`);
    console.log(`-> FD = H(${defender.stats.H}) + A(${def.effectiveA}) + Guarda(${def.guardBonus}) + Cob(${def.coverBonus}) + Dado(${def.roll.total}) = ${def.fd}`);
    rawDamage = Math.max(0, atk.fa - def.fd);
  }

  const { finalDamage, multLabel } = calculateFinalDamage(rawDamage, defender, element, flatReduction);
  defender.hp = Math.max(0, defender.hp - finalDamage);

  console.log(`-> Matriz: ${multLabel} | Redução fixa: -${flatReduction} | Dano final: ${finalDamage}`);
  console.log(`-> PV restante de ${defender.name}: ${defender.hp}/${defender.maxHp}`);

  if (defender.hp === 0) {
    resolveDeathTest(defender);
  }

  return { hit: finalDamage > 0, damage: finalDamage };
}

if (require.main === module) {
  const hero = createCharacter({
    name: "Guerreiro", F: 3, H: 2, R: 1, A: 2, dodgeBonus: 1,
    elemental: { immune: [], resist: ["fire"], weak: ["water"] }
  });
  const boss = createCharacter({
    name: "Ogre Chefe", F: 5, H: 2, R: 5, A: 3, isBoss: true,
    elemental: { immune: [], resist: [], weak: ["fire"] }
  });

  executePhysicalAttack(hero, boss, { element: "fire", reaction: "defend", isGuarding: true });
  executePhysicalAttack(boss, hero, { element: "water", reaction: "dodge" });
}

module.exports = {
  rollPhysicalAttack, rollDefense, resolveDodge,
  calculateFinalDamage, checkConcentration, resolveDeathTest, executePhysicalAttack
};

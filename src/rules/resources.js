// resources.js — Recursos, PM, Descanso, Fúria, Regeneração e Poder Oculto (PLUTO 6 v3.1.1 — Bloco 3)

const { rollD6, formatRoll } = require("./dice");

function spendMp(char, baseCost, discounts = 0) {
  if (baseCost <= 0) return { ok: true, spent: 0, remaining: char.mp };
  const finalCost = Math.max(1, baseCost - discounts);
  if (char.mp < finalCost) {
    return { ok: false, spent: 0, required: finalCost, remaining: char.mp };
  }
  char.mp -= finalCost;
  return { ok: true, spent: finalCost, remaining: char.mp };
}

function shortRest(char) {
  const amount = Math.max(1, char.stats.R);
  const canRecoverMp = char.hp > 0;
  const hpBefore = char.hp;
  const mpBefore = char.mp;

  char.hp = Math.min(char.maxHp, char.hp + amount);
  if (canRecoverMp) {
    char.mp = Math.min(char.maxMp, char.mp + amount);
  }

  return {
    hpRecovered: char.hp - hpBefore,
    mpRecovered: char.mp - mpBefore,
    hp: char.hp,
    mp: char.mp
  };
}

function longRest(char) {
  char.hp = char.maxHp;
  char.mp = char.maxMp;
  return { hp: char.hp, mp: char.mp };
}

function shouldTriggerFury(char, { singleHitDamage = 0, isStartOfTurn = false } = {}) {
  const massiveHit = singleHitDamage >= Math.ceil(char.maxHp * 0.5);
  const thirdLife = isStartOfTurn && char.hp > 0 && char.hp <= Math.floor(char.maxHp / 3);
  return massiveHit || thirdLife;
}

function testFury(char, rng) {
  const roll = rollD6(rng);
  const total = char.stats.R + roll.total;
  const resisted = total >= 5;
  if (!resisted && !char.conditions.includes("furious")) {
    char.conditions.push("furious");
  }
  return {
    resisted,
    total,
    roll,
    log: `[FÚRIA] ${formatRoll(roll)} -> R(${char.stats.R}) + Dado(${roll.total}) = ${total} vs 5 -> ${resisted ? "RESISTIU" : "ENTROU EM FÚRIA"}`
  };
}

function processStartOfTurn(char, { hasRegeneration = false, massiveDamage = false, hiddenPowerTurns = 0, rng } = {}) {
  const massiveDamageThreshold = Math.max(1, (char.stats?.R || 0) * 10);
  const isMassive = Boolean(massiveDamage || char.massiveDamage || (typeof char.lastSingleHitDamage === "number" && char.lastSingleHitDamage >= massiveDamageThreshold));
  const logs = [];
  let savedFromDeath = false;

  if (hasRegeneration && char.hp < char.maxHp) {
    const wasDying = char.conditions.includes("dying_next_round");
    if (wasDying && isMassive) {
      logs.push(`[REGENERACAO] ${char.name} sofreu dano massivo (>= ${massiveDamageThreshold}) e nao pode ser salvo do estado critico pela Regeneracao.`);
    } else {
      char.hp = Math.min(char.maxHp, char.hp + 1);
      if (wasDying) {
        char.conditions = char.conditions.filter(c => c !== "dying_next_round");
        savedFromDeath = true;
        logs.push(`[REGENERACAO] ${char.name} recuperou +1 PV e cancelou o estado critico!`);
      } else {
        logs.push(`[REGENERACAO] ${char.name} recuperou +1 PV (${char.hp}/${char.maxHp}).`);
      }
    }
  }
  let hiddenPowerDamage = 0;
  if (hiddenPowerTurns > 0) {
    hiddenPowerDamage = 3 + Math.floor((hiddenPowerTurns - 1) / 2);
    char.hp = Math.max(0, char.hp - hiddenPowerDamage);
    logs.push(`[PODER OCULTO] Preço Biológico: -${hiddenPowerDamage} PV puro (isento de Concentração). PV: ${char.hp}/${char.maxHp}`);
  }

  let furyCheck = null;
  if (char.conditions.includes("has_fury_flaw") && shouldTriggerFury(char, { isStartOfTurn: true })) {
    furyCheck = testFury(char, rng);
    logs.push(furyCheck.log);
  }

  return { savedFromDeath, hiddenPowerDamage, furyCheck, logs };
}

module.exports = {
  spendMp, shortRest, longRest,
  shouldTriggerFury, testFury, processStartOfTurn
};

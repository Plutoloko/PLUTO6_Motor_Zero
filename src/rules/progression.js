// progression.js — Chefes, Itens Mágicos e Progressão PE (PLUTO 6 v3.1.1 — Bloco 4)

const {
  BOSS_HP_MULTIPLIER,
  BOSS_CONTROL_BONUS,
  BOSS_CONTROL_CONDITIONS,
  MAGIC_ITEM_SLOTS,
  MAGIC_ITEM_MAX_BONUS,
  PE_COST_PP,
  PE_COST_ATTR_HIGH,
  PE_COST_EXTRA_SPELL,
  NINGEN_ATTR_CAP
} = require("../data/config");

// Regra 3A: +50% PV padrão para Chefes (sobrescrevível)
function applyBossTemplate(char, hpOverride = null) {
  char.isBoss = true;
  char.maxHp = hpOverride !== null ? hpOverride : Math.ceil(char.maxHp * BOSS_HP_MULTIPLIER);
  char.hp = char.maxHp;
  return char;
}

// Regra 1B: Lacaios caem direto; Chefes e Heróis rolam Teste de Morte
function shouldRollDeathTest(char) {
  return !char.isMinion;
}

// Regra 2B: +2 Anti-Stun-Lock apenas contra condições de perda de turno/ação
function getBossControlBonus(char, condition) {
  if (!char.isBoss) return 0;
  return BOSS_CONTROL_CONDITIONS.includes(condition) ? BOSS_CONTROL_BONUS : 0;
}

// Regra 4A: máx. 3 slots (weapon, armor, accessory), teto +2 por slot (bônus direto)
function equipMagicItem(char, { slot, name, bonus = 0 }) {
  if (!MAGIC_ITEM_SLOTS.includes(slot)) {
    return { ok: false, reason: "Slot inválido. Use: weapon, armor ou accessory." };
  }
  if (bonus < 0 || bonus > MAGIC_ITEM_MAX_BONUS) {
    return { ok: false, reason: `Bônus fora do limite (0 a +${MAGIC_ITEM_MAX_BONUS}).` };
  }
  if (!char.magicItems) char.magicItems = {};
  char.magicItems[slot] = { name, bonus };
  return { ok: true, equipped: char.magicItems[slot] };
}

// Regra 5B: 10 PE = +1 PP | 20 PE = atributo 6..7 (teto 7 Ningen) | 2 PE = magia extra
function spendPe(char, { type, attr = null }) {
  char.pe = char.pe || 0;

  if (type === "pp") {
    if (char.pe < PE_COST_PP) return { ok: false, reason: "PE insuficiente (requer 10 PE)." };
    char.pe -= PE_COST_PP;
    char.pp = (char.pp || 0) + 1;
    return { ok: true, spent: PE_COST_PP, remainingPe: char.pe };
  }

  if (type === "high_attr") {
    if (!attr || !(attr in char.stats)) return { ok: false, reason: "Atributo inválido." };
    if (char.stats[attr] < 5) return { ok: false, reason: "Use +1 PP (10 PE) para atributos até 5." };
    if (char.stats[attr] >= NINGEN_ATTR_CAP) {
      return { ok: false, reason: `Teto Ningen atingido (${NINGEN_ATTR_CAP}).` };
    }
    if (char.pe < PE_COST_ATTR_HIGH) return { ok: false, reason: "PE insuficiente (requer 20 PE)." };
    char.pe -= PE_COST_ATTR_HIGH;
    char.stats[attr] += 1;
    return { ok: true, spent: PE_COST_ATTR_HIGH, newValue: char.stats[attr], remainingPe: char.pe };
  }

  if (type === "spell") {
    if (char.pe < PE_COST_EXTRA_SPELL) return { ok: false, reason: "PE insuficiente (requer 2 PE)." };
    char.pe -= PE_COST_EXTRA_SPELL;
    return { ok: true, spent: PE_COST_EXTRA_SPELL, remainingPe: char.pe };
  }

  if (type === "remove_flaw") {
    return { ok: false, reason: "Desvantagens não podem ser removidas com PE (apenas por narrativa)." };
  }

  return { ok: false, reason: "Tipo de gasto de PE desconhecido." };
}

module.exports = {
  applyBossTemplate,
  shouldRollDeathTest,
  getBossControlBonus,
  equipMagicItem,
  spendPe
};

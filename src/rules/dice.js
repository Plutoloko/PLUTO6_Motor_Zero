// dice.js — Motor 100% d6 com suporte a RNG injetável (PLUTO 6 v3.1.1)

const { DICE_SIDES } = require("../data/config");

function defaultD6() {
  return Math.floor(Math.random() * DICE_SIDES) + 1;
}

function rollD6(rng = defaultD6) {
  const value = rng();
  return {
    type: "1d6",
    rolls: [value],
    total: value,
    isCrit: value === 6,
    isFumble: value === 1
  };
}

// Regra 4A: apenas 1 dado é Selvagem (explode no 6, Instabilidade no 1)
function rollWildD6(count = 1, rng = defaultD6) {
  const wildRolls = [];
  const normalRolls = [];
  let explosions = 0;

  let wildCurrent = rng();
  wildRolls.push(wildCurrent);
  const isCrit = wildCurrent === 6;
  const isUnstable = wildCurrent === 1;

  while (wildCurrent === 6) {
    explosions++;
    wildCurrent = rng();
    wildRolls.push(wildCurrent);
  }

  for (let i = 1; i < count; i++) {
    normalRolls.push(rng());
  }

  const allRolls = [...wildRolls, ...normalRolls];
  const total = allRolls.reduce((sum, n) => sum + n, 0);

  return {
    type: `${count}d6!`,
    wildRolls,
    normalRolls,
    rolls: allRolls,
    total,
    explosions,
    isCrit,
    isUnstable,
    isFumble: isUnstable
  };
}

function formatRoll(result) {
  const tags = [];
  if (result.isCrit) tags.push("CRÍTICO");
  if (result.explosions > 0) tags.push(`EXPLOSÃO x${result.explosions}`);
  if (result.isUnstable) tags.push("INSTABILIDADE (½ potência)");
  else if (result.isFumble) tags.push("FALHA CRÍTICA");

  const tagText = tags.length > 0 ? ` (${tags.join(" + ")})` : "";
  if (result.wildRolls) {
    const extra = result.normalRolls.length > 0 ? ` + Comuns: [${result.normalRolls.join(", ")}]` : "";
    return `Rolou ${result.type}: Selvagem[${result.wildRolls.join(", ")}]${extra} -> Total ${result.total}${tagText}`;
  }
  return `Rolou ${result.type}: [${result.rolls.join(", ")}] -> Total ${result.total}${tagText}`;
}

module.exports = { rollD6, rollWildD6, formatRoll };

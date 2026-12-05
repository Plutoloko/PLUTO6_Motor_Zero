// dice.js — Motor 100% d6 (PLUTO 6 v3.1.1 — Bloco 2 fechado)

function randomD6() {
  return Math.floor(Math.random() * 6) + 1;
}

// 1d6 padrão (ataque físico, defesa, esquiva, testes)
function rollD6() {
  const value = randomD6();
  return {
    type: "1d6",
    rolls: [value],
    total: value,
    isCrit: value === 6,
    isFumble: value === 1
  };
}

// Xd6! Dado Selvagem (Regra 4A: apenas 1 dado é Selvagem; demais são 1d6 comuns)
function rollWildD6(count = 1) {
  const wildRolls = [];
  const normalRolls = [];
  let explosions = 0;

  // 1º dado: Dado Selvagem
  let wildCurrent = randomD6();
  wildRolls.push(wildCurrent);
  const isCrit = wildCurrent === 6;
  const isUnstable = wildCurrent === 1;

  while (wildCurrent === 6) {
    explosions++;
    wildCurrent = randomD6();
    wildRolls.push(wildCurrent);
  }

  // Demais dados: 1d6 comuns
  for (let i = 1; i < count; i++) {
    normalRolls.push(randomD6());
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

if (require.main === module) {
  console.log("=== TESTE DE DADOS (PLUTO 6 v3.1.1 — Bloco 2) ===");
  console.log(`Comum:      ${formatRoll(rollD6())}`);
  console.log(`Magia 1d6!: ${formatRoll(rollWildD6(1))}`);
  console.log(`Magia 3d6!: ${formatRoll(rollWildD6(3))}`);
}

module.exports = { rollD6, rollWildD6, formatRoll };

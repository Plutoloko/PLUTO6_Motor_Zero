// character.js — Molde oficial de personagem (PLUTO 6 v3.1.1)

let charIdCounter = 0;

function createCharacter({
  id = null,
  name,
  F = 1,
  H = 1,
  R = 1,
  A = 1,
  PdF = 0,
  team = null,
  size = 1,
  race = null,
  isBoss = false,
  dodgeBonus = 0,
  bonusHp = 0,
  bonusMp = 0,
  elemental = { immune: [], resist: [], weak: [] },
  conditions = []
}) {
  const maxHp = Math.max(1, R * 5) + bonusHp;
  const maxMp = Math.max(1, R * 5) + bonusMp;

  const resolvedId = id || `char_${++charIdCounter}`;
  return {
    id: resolvedId,
    name,
    stats: { F, H, R, A, PdF },
    hp: maxHp,
    maxHp,
    mp: maxMp,
    maxMp,
    team,
    size,
    race,
    isBoss,
    dodgeBonus,
    elemental,
    conditions
  };
}

// Teste rápido no terminal
if (require.main === module) {
  const hero = createCharacter({
    name: "Guerreiro",
    F: 3, H: 2, R: 3, A: 2, PdF: 0,
    dodgeBonus: 1,
    elemental: { immune: [], resist: ["fire"], weak: ["water"] }
  });

  const boss = createCharacter({
    name: "Ogre Chefe",
    F: 4, H: 2, R: 5, A: 3, PdF: 0,
    isBoss: true
  });

  console.log("=== TESTE DE FICHAS (PLUTO 6 v3.1.1) ===");
  console.log(hero);
  console.log(boss);
}

module.exports = { createCharacter };


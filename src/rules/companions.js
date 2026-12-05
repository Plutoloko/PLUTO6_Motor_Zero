// companions.js — Invocacoes, Aliados e Fusoes (PLUTO 6 v3.1.1 — Lote H)

const { createCharacter } = require("./character");
const { addCondition } = require("./conditions");
const { getDistance } = require("../spatial/grid");
const { NINGEN_ATTR_CAP } = require("../data/config");

const FUSION_ATTR_CAP = NINGEN_ATTR_CAP + 1;

// Invocacao: ocupa Concentracao unica do conjurador e herda time/ownerId
function summonCreature(caster, template, { pos = { x: 0, y: 0 }, isMinion = false, spellName = null } = {}) {
  if (!caster || caster.hp <= 0) {
    return { ok: false, reason: "Conjurador incapaz de invocar." };
  }

  const previousConcentration = caster.activeConcentration || null;
  const label = spellName || `Invocacao: ${template.name}`;
  caster.activeConcentration = label;

  const summon = Object.assign(
    createCharacter({
      name: template.name,
      F: template.F ?? 1,
      H: template.H ?? 1,
      R: template.R ?? 1,
      A: template.A ?? 1,
      PdF: template.PdF ?? 0,
      team: caster.team ?? null,
      size: template.size ?? 1
    }),
    {
      pos: { ...pos },
      ownerId: caster.id,
      isSummon: true,
      isMinion: Boolean(isMinion),
      canActMajorThisTurn: false
    }
  );

  return { ok: true, summon, replacedConcentration: previousConcentration };
}

// Comando de Invocacao/Aliado: gasta Acao Menor do dono para liberar Acao Maior do companheiro
function commandCompanion(owner, ownerTurnState, companion) {
  if (!owner || !ownerTurnState || !companion) {
    return { ok: false, reason: "Parametros invalidos para comandar companheiro." };
  }
  if (companion.ownerId !== owner.id) {
    return { ok: false, reason: "Companheiro nao pertence a este personagem." };
  }
  if (companion.hp <= 0) {
    return { ok: false, reason: "Companheiro esta com 0 PV." };
  }
  if (!ownerTurnState.hasMinorAction) {
    return { ok: false, reason: "Acao Menor indisponivel para comandar companheiro." };
  }

  ownerTurnState.hasMinorAction = false;
  companion.canActMajorThisTurn = true;
  return { ok: true, companionId: companion.id };
}

// Fusao: exige adjacencia (<= 1c), usa Maior Atributo + bonus (teto 8) e combina PV/PM
function fuseCharacters(charA, charB, { name = null, bonus = 1, duration = 3 } = {}) {
  if (!charA || !charB || charA.hp <= 0 || charB.hp <= 0) {
    return { ok: false, reason: "Ambos os personagens precisam estar ativos (> 0 PV) para fundir." };
  }
  if (charA.pos && charB.pos && getDistance(charA.pos, charB.pos) > 1) {
    return { ok: false, reason: "Personagens precisam estar adjacentes no grid para fundir." };
  }

  const mergeStat = key => Math.min(FUSION_ATTR_CAP, Math.max(charA.stats[key], charB.stats[key]) + bonus);

  const fused = Object.assign(
    createCharacter({
      name: name || `${charA.name}+${charB.name}`,
      F: mergeStat("F"),
      H: mergeStat("H"),
      R: mergeStat("R"),
      A: mergeStat("A"),
      PdF: mergeStat("PdF"),
      team: charA.team ?? charB.team ?? null,
      size: Math.max(charA.size || 1, charB.size || 1)
    }),
    {
      pos: charA.pos ? { ...charA.pos } : { x: 0, y: 0 },
      isFusion: true,
      fusionRoundsRemaining: duration,
      fusedFrom: [charA, charB]
    }
  );

  fused.maxHp = charA.maxHp + charB.maxHp;
  fused.hp = charA.hp + charB.hp;
  fused.maxMp = charA.maxMp + charB.maxMp;
  fused.mp = charA.mp + charB.mp;

  return { ok: true, fused };
}

// Desfaz a fusao: se derrotada, ambos caem a 0 PV; se acabar por tempo, ambos sofrem ressaca (disoriented)
function splitFusion(fusedChar, { defeated = false } = {}) {
  if (!fusedChar || !fusedChar.isFusion || !Array.isArray(fusedChar.fusedFrom)) {
    return { ok: false, reason: "Personagem nao e uma fusao ativa." };
  }

  const [charA, charB] = fusedChar.fusedFrom;
  if (defeated || fusedChar.hp <= 0) {
    charA.hp = 0;
    charB.hp = 0;
    addCondition(charA, "unconscious");
    addCondition(charB, "unconscious");
  } else {
    addCondition(charA, "disoriented");
    addCondition(charB, "disoriented");
  }

  fusedChar.fusionRoundsRemaining = 0;
  return { ok: true, members: [charA, charB], defeated: Boolean(defeated || fusedChar.hp <= 0) };
}

module.exports = {
  FUSION_ATTR_CAP,
  summonCreature,
  commandCompanion,
  fuseCharacters,
  splitFusion
};

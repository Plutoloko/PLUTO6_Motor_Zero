// dataLoader.js — Carrega e valida catalogos YAML/JSON com cache O(1) em memoria (PLUTO 6 Top-Down 2D)

const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");
const monstersCatalog = require("../../data/monsters.json");
const { createCharacter } = require("../rules/character");
const { applyBossTemplate } = require("../rules/progression");

const DEFAULT_FACING = "s";
const DEFAULT_SIZE = 1;
const DEFAULT_REACH = 1;
const SPELLS_DIR = path.join(__dirname, "..", "..", "data", "spells");

// Cache em memoria: consulta O(1) durante o combate sem tocar no disco
let spellsCache = null;
let spawnCount = 0;

function validateSpellEntry(spell, sourceFile = "unknown") {
  if (!spell || typeof spell !== "object") {
    throw new Error(`Entrada de magia invalida em ${sourceFile}.`);
  }
  if (!spell.id || !spell.name) {
    throw new Error(`Magia em ${sourceFile} precisa ter 'id' e 'name'.`);
  }
  if (typeof spell.cost !== "number" || spell.cost < 0) {
    throw new Error(`Magia '${spell.id}' precisa de 'cost' numerico >= 0.`);
  }
  return true;
}

function validateMonsterEntry(monster) {
  if (!monster || typeof monster !== "object") {
    throw new Error("Entrada de monstro invalida.");
  }
  if (!monster.id || !monster.name || !monster.stats) {
    throw new Error("Monstro precisa ter 'id', 'name' e 'stats'.");
  }
  const size = monster.size ?? DEFAULT_SIZE;
  if (typeof size !== "number" || size < 1) {
    throw new Error(`Monstro '${monster.id}' precisa de 'size' >= 1 casa.`);
  }
  return true;
}

// Le todos os .yml de data/spells uma unica vez e popula o Map em memoria
function loadSpellsCache(forceReload = false) {
  if (spellsCache && !forceReload) return spellsCache;

  const map = new Map();
  if (fs.existsSync(SPELLS_DIR)) {
    const files = fs.readdirSync(SPELLS_DIR).filter(f => f.endsWith(".yml") || f.endsWith(".yaml"));
    for (const file of files) {
      const fullPath = path.join(SPELLS_DIR, file);
      const raw = fs.readFileSync(fullPath, "utf8");
      const parsed = yaml.load(raw);
      validateSpellEntry(parsed, file);
      if (map.has(parsed.id)) {
        throw new Error(`ID de magia duplicado encontrado: '${parsed.id}' em ${file}`);
      }
      map.set(parsed.id, Object.freeze({ ...parsed }));
    }
  }

  spellsCache = map;
  return spellsCache;
}

function getSpells() {
  return Array.from(loadSpellsCache().values()).map(s => ({ ...s }));
}

// Retorna copia limpa da magia direto da RAM (nunca altera o molde original)
function findSpellById(spellId) {
  const entry = loadSpellsCache().get(spellId);
  return entry ? { ...entry } : null;
}

function getMonsters() {
  monstersCatalog.forEach(validateMonsterEntry);
  return monstersCatalog;
}

function findMonsterById(monsterId) {
  const found = getMonsters().find(m => m.id === monsterId);
  return found ? JSON.parse(JSON.stringify(found)) : null;
}

// Instancia combatente do bestiario com id garantido e atributos espaciais Top-Down 2D
function spawnMonsterFromCatalog(monsterId, { id = null, pos = { x: 0, y: 0 }, facing = DEFAULT_FACING } = {}) {
  const entry = findMonsterById(monsterId);
  if (!entry) {
    throw new Error(`Monstro nao encontrado no catalogo: ${monsterId}`);
  }

  const resolvedId = id || `${entry.id}_${++spawnCount}`;
  const unit = Object.assign(
    createCharacter({
      id: resolvedId,
      name: entry.name,
      ...entry.stats,
      elemental: {
        immune: Array.isArray(entry.elemental?.immune) ? [...entry.elemental.immune] : [],
        resist: Array.isArray(entry.elemental?.resist) ? [...entry.elemental.resist] : [],
        weak: Array.isArray(entry.elemental?.weak) ? [...entry.elemental.weak] : []
      }
    }),
    {
      id: resolvedId,
      size: entry.size ?? DEFAULT_SIZE,
      reach: entry.reach ?? DEFAULT_REACH,
      pos: { ...pos },
      facing
    }
  );

  if (entry.isBoss) {
    applyBossTemplate(unit);
  }

  return unit;
}

module.exports = {
  DEFAULT_FACING,
  DEFAULT_SIZE,
  DEFAULT_REACH,
  validateSpellEntry,
  validateMonsterEntry,
  loadSpellsCache,
  getSpells,
  findSpellById,
  getMonsters,
  findMonsterById,
  spawnMonsterFromCatalog
};

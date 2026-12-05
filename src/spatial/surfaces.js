const { getTileAt, normalizeTile } = require("./grid");
const { addCondition } = require("../rules/conditions");

const SURFACE_TYPES = Object.freeze({
  FLAMMABLE: "flammable",
  SLIPPERY: "slippery",
  HAZARD: "hazard"
});

function getNeighbors8(pos) {
  const dirs = [
    [-1, -1], [0, -1], [1, -1],
    [-1,  0],          [1,  0],
    [-1,  1], [0,  1], [1,  1]
  ];
  return dirs.map(([dx, dy]) => ({ x: pos.x + dx, y: pos.y + dy }));
}

function getRawCell(map, pos) {
  if (!map || !pos) return null;
  if (Array.isArray(map.tiles) && Array.isArray(map.tiles[pos.y])) {
    return map.tiles[pos.y][pos.x] || null;
  }
  if (map.cells && typeof map.cells === "object") {
    return map.cells[pos.x + "," + pos.y] || null;
  }
  return null;
}

function setRawCellSurface(map, pos, nextSurface) {
  if (!map || !pos) return;
  if (Array.isArray(map.tiles) && Array.isArray(map.tiles[pos.y]) && map.tiles[pos.y][pos.x]) {
    map.tiles[pos.y][pos.x].surface = nextSurface;
    return;
  }
  if (map.cells && typeof map.cells === "object") {
    const key = pos.x + "," + pos.y;
    map.cells[key] = Object.assign({}, map.cells[key] || {}, { surface: nextSurface });
  }
}

function resolveSurfaceName(surface) {
  if (!surface) return null;
  if (typeof surface === "string") return surface;
  return surface.type || surface.kind || null;
}

function igniteAndPropagate(map, originPos, options = {}) {
  const maxSpread = Number.isFinite(options.maxSpread) ? options.maxSpread : 4;
  const element = options.element || "fire";
  const events = [];
  if (!map || !originPos) return events;

  const visited = new Set();
  const queue = [{ pos: { x: originPos.x, y: originPos.y }, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift();
    const key = current.pos.x + "," + current.pos.y;
    if (visited.has(key)) continue;
    visited.add(key);

    const tile = getTileAt(map, current.pos);
    const surfName = resolveSurfaceName(tile.surface);
    const isFlammable = surfName === SURFACE_TYPES.FLAMMABLE ||
      (typeof tile.surface === "object" && tile.surface && tile.surface.flammable === true);

    if (!isFlammable) continue;

    const nextSurface = typeof tile.surface === "object" && tile.surface !== null
      ? Object.assign({}, tile.surface, { type: SURFACE_TYPES.HAZARD, burning: true, flammable: false })
      : SURFACE_TYPES.HAZARD;

    setRawCellSurface(map, current.pos, nextSurface);

    events.push({
      type: current.depth === 0 ? "SurfaceIgnited" : "SurfacePropagated",
      pos: { x: current.pos.x, y: current.pos.y },
      fromSurface: SURFACE_TYPES.FLAMMABLE,
      toSurface: SURFACE_TYPES.HAZARD,
      element,
      depth: current.depth
    });

    if (current.depth < maxSpread) {
      for (const nPos of getNeighbors8(current.pos)) {
        const nKey = nPos.x + "," + nPos.y;
        if (!visited.has(nKey)) {
          queue.push({ pos: nPos, depth: current.depth + 1 });
        }
      }
    }
  }

  return events;
}

function evaluateSurfaceOnEnter(actor, map, pos, options = {}) {
  const altitude = options.altitude || 0;
  const events = [];
  if (!actor || !map || !pos) return events;
  if (altitude > 0) return events;

  const tile = normalizeTile(getTileAt(map, pos));
  const surfName = resolveSurfaceName(tile.surface);
  if (!surfName) return events;

  if (surfName === SURFACE_TYPES.SLIPPERY) {
    addCondition(actor, "prone");
    events.push({
      type: "SurfaceTriggered",
      actorId: actor.id,
      pos: { x: pos.x, y: pos.y },
      surface: SURFACE_TYPES.SLIPPERY,
      appliedCondition: "prone"
    });
  } else if (surfName === SURFACE_TYPES.HAZARD) {
    const dmg = typeof tile.surface === "object" && Number.isFinite(tile.surface.damage)
      ? tile.surface.damage
      : 2;
    if (typeof actor.hp === "number") {
      actor.hp = Math.max(0, actor.hp - dmg);
    }
    events.push({
      type: "SurfaceHazardTriggered",
      actorId: actor.id,
      pos: { x: pos.x, y: pos.y },
      surface: SURFACE_TYPES.HAZARD,
      damage: dmg,
      remainingHp: actor.hp
    });
  }

  return events;
}

module.exports = {
  SURFACE_TYPES,
  resolveSurfaceName,
  igniteAndPropagate,
  evaluateSurfaceOnEnter,
  getRawCell
};

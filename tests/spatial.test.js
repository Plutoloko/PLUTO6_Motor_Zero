const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MAX_FLIGHT_ALTITUDE,
  FLIGHT_TAKEOFF_COST,
  FLIGHT_LANDING_COST,
  normalizeTile,
  getTileAt,
  getCoverBonusForTile,
  getElevationAt,
  getElevationDelta,
  clampFlightAltitude,
  getFlightStepCost,
  isWithinMeleeReach
} = require("../src/spatial/grid");

test("Cover em quadrado ocupado aplica bonus em Esquiva e Furtividade e bloqueia LoS em total", () => {
  const map = {
    cells: {
      "1,1": { cover: "half" },
      "2,1": { cover: "threeQuarters" },
      "3,1": { cover: "total" },
      "4,1": {}
    }
  };

  const halfEvasion = getCoverBonusForTile(getTileAt(map, { x: 1, y: 1 }), "evasion");
  const halfStealth = getCoverBonusForTile(getTileAt(map, { x: 1, y: 1 }), "stealth");
  assert.equal(halfEvasion.bonus, 1);
  assert.equal(halfStealth.bonus, 1);
  assert.equal(halfEvasion.blocksLineOfSight, false);

  const heavyEvasion = getCoverBonusForTile(getTileAt(map, { x: 2, y: 1 }), "evasion");
  assert.equal(heavyEvasion.bonus, 2);

  const totalCover = getCoverBonusForTile(getTileAt(map, { x: 3, y: 1 }), "evasion");
  assert.equal(totalCover.bonus, 0);
  assert.equal(totalCover.blocksLineOfSight, true);

  const noneCover = getCoverBonusForTile(getTileAt(map, { x: 4, y: 1 }), "evasion");
  assert.equal(noneCover.bonus, 0);
  assert.equal(noneCover.blocksLineOfSight, false);
});

test("Elevation calcula cota e variacao entre celulas no grid", () => {
  const map = {
    tiles: [
      [{ elevation: 0 }, { elevation: 2 }],
      [{ elevation: 5 }, { elevation: -1 }]
    ]
  };

  assert.equal(getElevationAt(map, { x: 0, y: 0 }), 0);
  assert.equal(getElevationAt(map, { x: 1, y: 0 }), 2);
  assert.equal(getElevationDelta(map, { x: 0, y: 0 }, { x: 1, y: 0 }), 2);
  assert.equal(getElevationDelta(map, { x: 0, y: 1 }, { x: 1, y: 1 }), -6);
});

test("Voo respeita teto de 10 quadrados, custos de decolagem/pouso e alcance vertical em melee", () => {
  assert.equal(MAX_FLIGHT_ALTITUDE, 10);
  assert.equal(FLIGHT_TAKEOFF_COST, 1);
  assert.equal(FLIGHT_LANDING_COST, 1);
  assert.equal(clampFlightAltitude(15), 10);
  assert.equal(clampFlightAltitude(-3), 0);
  assert.equal(clampFlightAltitude(6), 6);

  assert.equal(getFlightStepCost({ isDifficultTerrain: false, takingOff: true, landing: false }), 2);
  assert.equal(getFlightStepCost({ isDifficultTerrain: true, takingOff: true, landing: true }), 4);

  assert.equal(isWithinMeleeReach({ x: 2, y: 2 }, { x: 3, y: 2 }, { altA: 2, altB: 2 }), true);
  assert.equal(isWithinMeleeReach({ x: 2, y: 2 }, { x: 3, y: 2 }, { altA: 0, altB: 5 }), false);
  assert.equal(isWithinMeleeReach({ x: 2, y: 2 }, { x: 5, y: 2 }, { altA: 0, altB: 0 }), false);
});

test("Submerso e terreno sao normalizados corretamente por tile", () => {
  const waterTile = normalizeTile({ terrain: "water" });
  const submergedTile = normalizeTile({ submerged: true, difficultTerrain: true });
  const dryTile = normalizeTile(null);

  assert.equal(waterTile.submerged, true);
  assert.equal(waterTile.terrain, "water");
  assert.equal(submergedTile.submerged, true);
  assert.equal(submergedTile.difficultTerrain, true);
  assert.equal(dryTile.submerged, false);
  assert.equal(dryTile.difficultTerrain, false);
});

test("dispatchAction aplica Cover do quadrado ocupado e respeita teto/alcance de voo", () => {
  const { createCharacter } = require("../src/rules/character");
  const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");

  const map = {
    cells: {
      "2,2": { cover: "threeQuarters", elevation: 2, terrain: "normal" },
      "1,1": { cover: "half", elevation: 0, submerged: true, terrain: "submerged" }
    }
  };

  const attacker = createCharacter({ id: "atk", name: "Atirador", F: 2, H: 3, R: 2, A: 2, PdF: 4, team: "A" });
  attacker.pos = { x: 0, y: 2 };
  const defender = createCharacter({ id: "def", name: "Alvo", F: 2, H: 2, R: 2, A: 2, dodgeBonus: 0, team: "B" });
  defender.pos = { x: 2, y: 2 };

  const turnState = createTurnState(attacker);
  turnState.map = map;
  const defState = createTurnState(defender);
  defState.map = map;

  const atkRes = dispatchAction({
    type: "ATTACK",
    target: defender,
    attackType: "ranged",
    reaction: "dodge",
    defenderTurnState: defState,
    map
  }, {
    actor: attacker,
    turnState,
    combatants: [attacker, defender],
    rng: () => 4
  });

  assert.equal(atkRes.ok, true);
  assert.equal(atkRes.result.hit, true);
  assert.equal(atkRes.result.logs.some(l => l.includes("Cob(2)")), true);

  const flyer = createCharacter({ id: "fly", name: "Aereo", F: 3, H: 4, R: 2, A: 2, team: "A" });
  flyer.pos = { x: 0, y: 0 };
  const highTarget = createCharacter({ id: "high", name: "Alto", F: 2, H: 2, R: 2, A: 2, team: "B" });
  highTarget.pos = { x: 1, y: 1 };
  highTarget.altitude = 5;

  const flyTurn = createTurnState(flyer);
  flyTurn.map = map;
  const moveRes = dispatchAction({
    type: "MOVE",
    to: { x: 1, y: 1 },
    altitude: 15,
    takingOff: true,
    map
  }, {
    actor: flyer,
    turnState: flyTurn,
    combatants: [flyer, highTarget]
  });

  assert.equal(moveRes.ok, true);
  assert.equal(flyer.altitude, 10);
  assert.equal(moveRes.events[0].submerged, false);
  assert.equal(moveRes.events[0].altitude, 10);
  assert.equal(moveRes.events[0].cost, 2);

  flyer.altitude = 0;
  const meleeBlocked = dispatchAction({
    type: "ATTACK",
    target: highTarget,
    attackType: "melee",
    map
  }, {
    actor: flyer,
    turnState: flyTurn,
    combatants: [flyer, highTarget],
    rng: () => 4
  });

  assert.equal(meleeBlocked.ok, false);
});

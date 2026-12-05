const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { hasCondition } = require("../src/rules/conditions");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");
const {
  SURFACE_TYPES,
  igniteAndPropagate,
  evaluateSurfaceOnEnter
} = require("../src/spatial/surfaces");

test("Superficie flammable propaga em cadeia para celulas adjacentes", () => {
  const map = {
    cells: {
      "1,1": { surface: SURFACE_TYPES.FLAMMABLE },
      "2,1": { surface: SURFACE_TYPES.FLAMMABLE },
      "3,1": { surface: SURFACE_TYPES.FLAMMABLE },
      "4,1": { surface: "normal" }
    }
  };

  const evs = igniteAndPropagate(map, { x: 1, y: 1 }, { element: "fire" });
  assert.equal(evs.length, 3);
  assert.equal(evs[0].type, "SurfaceIgnited");
  assert.equal(evs[1].type, "SurfacePropagated");
  assert.equal(evs[2].type, "SurfacePropagated");
  assert.equal(map.cells["1,1"].surface, SURFACE_TYPES.HAZARD);
  assert.equal(map.cells["2,1"].surface, SURFACE_TYPES.HAZARD);
  assert.equal(map.cells["3,1"].surface, SURFACE_TYPES.HAZARD);
});

test("Superficie slippery aplica prone e hazard aplica dano quando nao esta voando", () => {
  const map = {
    cells: {
      "0,0": { surface: SURFACE_TYPES.SLIPPERY },
      "1,0": { surface: { type: SURFACE_TYPES.HAZARD, damage: 3 } }
    }
  };

  const char = createCharacter({ id: "c1", name: "Teste", F: 2, H: 2, R: 2, A: 2, hp: 10, team: "A" });
  const slipEvs = evaluateSurfaceOnEnter(char, map, { x: 0, y: 0 }, { altitude: 0 });
  assert.equal(slipEvs.length, 1);
  assert.equal(slipEvs[0].type, "SurfaceTriggered");
  assert.equal(hasCondition(char, "prone"), true);

  const hazEvs = evaluateSurfaceOnEnter(char, map, { x: 1, y: 0 }, { altitude: 0 });
  assert.equal(hazEvs.length, 1);
  assert.equal(hazEvs[0].type, "SurfaceHazardTriggered");
  assert.equal(char.hp, 7);

  const flyEvs = evaluateSurfaceOnEnter(char, map, { x: 1, y: 0 }, { altitude: 3 });
  assert.equal(flyEvs.length, 0);
  assert.equal(char.hp, 7);
});

test("dispatchAction propaga eventos de superficie em MOVE e ataque de fogo", () => {
  const map = {
    cells: {
      "1,0": { surface: SURFACE_TYPES.SLIPPERY },
      "2,0": { surface: SURFACE_TYPES.FLAMMABLE },
      "3,0": { surface: SURFACE_TYPES.FLAMMABLE }
    }
  };

  const mover = createCharacter({ id: "m1", name: "Corredor", F: 2, H: 3, R: 2, A: 2, hp: 10, team: "A" });
  mover.pos = { x: 0, y: 0 };
  const dummyTarget = createCharacter({ id: "t1", name: "Alvo", F: 1, H: 1, R: 1, A: 1, hp: 10, team: "B" });
  dummyTarget.pos = { x: 2, y: 0 };

  const turnState = createTurnState(mover);
  turnState.map = map;

  const moveRes = dispatchAction({
    type: "MOVE",
    to: { x: 1, y: 0 },
    map
  }, { actor: mover, turnState, combatants: [mover, dummyTarget] });

  assert.equal(moveRes.ok, true);
  assert.equal(hasCondition(mover, "prone"), true);
  assert.equal(moveRes.events.some(e => e.type === "SurfaceTriggered"), true);

  const atkRes = dispatchAction({
    type: "ATTACK",
    target: dummyTarget,
    attackType: "ranged",
    element: "fire",
    map
  }, { actor: mover, turnState, combatants: [mover, dummyTarget], rng: () => 5 });

  assert.equal(atkRes.ok, true);
  assert.equal(atkRes.events.some(e => e.type === "SurfaceIgnited"), true);
  assert.equal(atkRes.events.some(e => e.type === "SurfacePropagated"), true);
});

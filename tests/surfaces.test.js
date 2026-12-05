const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { hasCondition } = require("../src/rules/conditions");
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

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../character");
const { addCondition, hasCondition } = require("../conditions");
const {
  getDistance,
  getStepCost,
  checkFlanking,
  getOpportunityAttackers,
  standUpFromProne,
  attemptMundaneJump
} = require("../grid");

function seq(values) {
  let i = 0;
  return () => values[i++];
}

test("Distancia Chebyshev trata diagonal como 1 casa e Terreno Dificil custa +1", () => {
  assert.equal(getDistance({ x: 0, y: 0 }, { x: 1, y: 1 }), 1);
  assert.equal(getDistance({ x: 0, y: 0 }, { x: 3, y: 2 }), 3);
  assert.equal(getStepCost(false), 1);
  assert.equal(getStepCost(true), 2);
});

test("Flanqueamento (+1) funciona em diagonais opostas no melee e nao ativa a distancia", () => {
  const hero = Object.assign(createCharacter({ name: "Guerreiro", F: 3 }), { pos: { x: 0, y: 0 } });
  const ally = Object.assign(createCharacter({ name: "Ladino", H: 3 }), { pos: { x: 2, y: 2 } });
  const enemy = Object.assign(createCharacter({ name: "Orc", R: 2 }), { pos: { x: 1, y: 1 } });

  const meleeFlank = checkFlanking(hero, enemy, [hero, ally], { isMelee: true });
  assert.equal(meleeFlank.isFlanking, true);
  assert.equal(meleeFlank.bonus, 1);

  const rangedFlank = checkFlanking(hero, enemy, [hero, ally], { isMelee: false });
  assert.equal(rangedFlank.isFlanking, false);
});

test("AoO: circular adjacente NAO provoca; sair de 1c provoca (salvo Desengajar)", () => {
  const mover = createCharacter({ name: "Ladino", H: 3 });
  const enemy = Object.assign(createCharacter({ name: "Orc", R: 2 }), { pos: { x: 1, y: 1 } });

  // Circula mantendo-se adjacente (0,0 -> 0,1)
  const circle = getOpportunityAttackers(mover, { x: 0, y: 0 }, { x: 0, y: 1 }, [enemy]);
  assert.equal(circle.length, 0);

  // Sai do alcance adjacente (0,1 -> 0,3)
  const leave = getOpportunityAttackers(mover, { x: 0, y: 1 }, { x: 0, y: 3 }, [enemy]);
  assert.equal(leave.length, 1);

  // Sai usando Desengajar -> 0 AoO
  const disengage = getOpportunityAttackers(mover, { x: 0, y: 1 }, { x: 0, y: 3 }, [enemy], { isDisengaging: true });
  assert.equal(disengage.length, 0);
});

test("Levantar-se de Caido custa ceil(MovMax / 2) e remove a condicao", () => {
  const hero = createCharacter({ name: "Guerreiro", H: 2 });
  addCondition(hero, "prone");

  // MovMax 5 -> metade arredondada para cima = 3 casas
  const res = standUpFromProne(hero, 5, 5);
  assert.equal(res.ok, true);
  assert.equal(res.cost, 3);
  assert.equal(res.remainingMovement, 2);
  assert.equal(hasCondition(hero, "prone"), false);
});

test("Salto Mundano (2c, >= 5): sucesso percorre 2c; falha percorre 1c, gasta 2c e cai Caido", () => {
  const hero = createCharacter({ name: "Ladino", H: 2 });

  // Sucesso: H(2) + dado(3) = 5 >= 5
  const okJump = attemptMundaneJump(hero, 4, { attr: "H", rng: seq([3]) });
  assert.equal(okJump.success, true);
  assert.equal(okJump.movedHouses, 2);
  assert.equal(hasCondition(hero, "prone"), false);

  // Falha: H(2) + dado(2) = 4 < 5
  const failJump = attemptMundaneJump(hero, 4, { attr: "H", rng: seq([2]) });
  assert.equal(failJump.success, false);
  assert.equal(failJump.movedHouses, 1);
  assert.equal(failJump.movementSpent, 2);
  assert.equal(hasCondition(hero, "prone"), true);
});

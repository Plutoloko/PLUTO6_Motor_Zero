const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { equipMagicItem } = require("../src/rules/progression");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");

const seq = v => { let i = 0; return () => v[i++]; };

test("Flanqueamento (+1 FA) e aplicado automaticamente no ATTACK via dispatchAction", () => {
  const atk = Object.assign(createCharacter({ name: "A", F: 3, H: 3 }), { team: "herois", pos: { x: 0, y: 0 } });
  const ally = Object.assign(createCharacter({ name: "B", F: 2, H: 2 }), { team: "herois", pos: { x: 2, y: 0 } });
  const def = Object.assign(createCharacter({ name: "E", H: 2, A: 2, R: 5 }), { team: "monstros", pos: { x: 1, y: 0 } });

  // Sem flanco: FA = 3+3+4 = 10; FD = 2+2+3 = 7 -> dano 3
  const rNoFlank = dispatchAction(
    { type: "ATTACK", target: def },
    { actor: atk, turnState: createTurnState(atk), combatants: [atk, def], rng: seq([4, 3]) }
  );
  assert.equal(rNoFlank.result.damage, 3);

  // Com flanco: FA = 10+1 = 11; FD = 7 -> dano 4
  const rFlank = dispatchAction(
    { type: "ATTACK", target: def },
    { actor: atk, turnState: createTurnState(atk), combatants: [atk, ally, def], rng: seq([4, 3]) }
  );
  assert.equal(rFlank.result.damage, 4);
});

test("Itens magicos equipados (weapon +2 e armor +1) alteram dano no ATTACK via dispatchAction", () => {
  const atk = createCharacter({ name: "A", F: 3, H: 3 });
  const def = createCharacter({ name: "D", H: 2, A: 2, R: 5 });
  equipMagicItem(atk, { slot: "weapon", name: "Espada +2", bonus: 2 });
  equipMagicItem(def, { slot: "armor", name: "Cota +1", bonus: 1 });

  // FA = 3+3+4+2 = 12; FD = 2+2+3+1 = 8 -> dano 4
  const r = dispatchAction(
    { type: "ATTACK", target: def },
    { actor: atk, turnState: createTurnState(atk), combatants: [atk, def], rng: seq([4, 3]) }
  );
  assert.equal(r.result.damage, 4);
});

test("Magia aplica modificadores de condicao (cego/desorientado no conjurador e paralisado no alvo)", () => {
  const spell = { name: "Raio", cost: 1, diceCount: 1 };

  const run = (casterConds, targetConds, rolls) => {
    const m = Object.assign(createCharacter({ name: "M", H: 5, R: 3 }), { conditions: [...casterConds] });
    const t = Object.assign(createCharacter({ name: "T", H: 2, A: 2, R: 5 }), { conditions: [...targetConds] });
    const res = dispatchAction(
      { type: "CAST_SPELL", target: t, spell, mode: "attack" },
      { actor: m, turnState: createTurnState(m), rng: seq(rolls) }
    );
    return res.result.damage;
  };

  const normal = run([], [], [4, 3]);                          // FA 9 vs FD 7 -> 2
  const penalized = run(["blinded", "disoriented"], [], [4, 3]); // FA reduzida -> menor que normal
  const vsParalyzed = run([], ["paralyzed"], [4]);             // Alvo indefeso (so A=2) -> FA 9 - 2 = 7

  assert.equal(normal, 2);
  assert.ok(penalized < normal);
  assert.equal(vsParalyzed, 7);
});

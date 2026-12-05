const test = require("node:test");
const assert = require("node:assert/strict");
const { createCharacter } = require("../src/rules/character");
const { processStartOfTurn } = require("../src/rules/resources");
const { castAttackSpell } = require("../src/rules/magic");
const { createTurnState, dispatchAction } = require("../src/engine/turnEngine");
const { findSpellById } = require("../src/data/dataLoader");

const seq = v => { let i = 0; return () => v[i++]; };

test("Regeneracao nao cancela estado critico em dano massivo (>= 10x R)", () => {
  const char = createCharacter({ name: "FragilR2", R: 2 }); // maxHp = 10; dano massivo >= 20
  char.hp = 1;
  char.conditions.push("dying_next_round");

  const res = processStartOfTurn(char, { hasRegeneration: true, massiveDamage: true });
  assert.equal(res.savedFromDeath, false);
  assert.ok(char.conditions.includes("dying_next_round"));
  assert.equal(char.hp, 1);
});

test("Guarda (+2 FD) aplica tambem em magia de ataque quando alvo esta em guarda", () => {
  const mage = createCharacter({ name: "Mago", H: 4, R: 3 });
  const targetNormal = createCharacter({ name: "Alvo1", H: 2, A: 2, R: 5 });
  const targetGuarding = Object.assign(createCharacter({ name: "Alvo2", H: 2, A: 2, R: 5 }), { isGuarding: true });
  const spell = { name: "Raio", cost: 1, diceCount: 1 };

  const d1 = castAttackSpell(mage, targetNormal, spell, { rng: seq([4, 3]) }).damage;
  const d2 = castAttackSpell(mage, targetGuarding, spell, { rng: seq([4, 3]) }).damage;
  assert.equal(d1 - d2, 1);
});

test("YAML real de paralisia possui appliesCondition: paralyzed", () => {
  const spell = findSpellById("paralisia");
  assert.ok(spell);
  assert.equal(spell.appliesCondition, "paralyzed");
});

test("dispatchAction rejeita ator/turnState nulos, divergencia de turno, NaN e facing invalido", () => {
  const a = Object.assign(createCharacter({ name: "A", H: 3 }), { pos: { x: 0, y: 0 } });
  const b = Object.assign(createCharacter({ name: "B", H: 3 }), { pos: { x: 2, y: 2 } });
  const tsA = createTurnState(a);

  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: null, turnState: tsA }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: a, turnState: null }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 } }, { actor: b, turnState: tsA, combatants: [a, b] }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: Number.NaN, y: 0 } }, { actor: a, turnState: tsA, combatants: [a] }).ok, false);
  assert.equal(dispatchAction({ type: "MOVE", to: { x: 1, y: 0 }, facing: "northwest" }, { actor: a, turnState: tsA, combatants: [a] }).ok, false);
});

test("ATTACK rejeitado por alvo ausente ou invalido nao consome Acao Maior", () => {
  const atk = createCharacter({ name: "Atacante", F: 3, H: 3 });
  const ts = createTurnState(atk);
  assert.equal(ts.hasMajorAction, true);

  const r1 = dispatchAction({ type: "ATTACK", target: null }, { actor: atk, turnState: ts, rng: seq([4, 2]) });
  assert.equal(r1.ok, false);
  assert.equal(ts.hasMajorAction, true);

  const stunnedAtk = Object.assign(createCharacter({ name: "Atordoado", F: 3, H: 3 }), { conditions: ["stunned"] });
  const target = createCharacter({ name: "Alvo", H: 1, A: 1, R: 5 });
  const tsStunned = Object.assign(createTurnState(stunnedAtk), { phase: "ACTION_PHASE", canAct: true, hasMajorAction: true });

  const r2 = dispatchAction({ type: "ATTACK", target }, { actor: stunnedAtk, turnState: tsStunned, rng: seq([4, 2]) });
  assert.equal(r2.ok, false);
  assert.equal(tsStunned.hasMajorAction, true);
});
test("spell.cost invalido nao corrompe mp", () => {
  const { validateSpellCast } = require("../src/rules/magic");
  const mage = createCharacter({ name: "M", H: 4, R: 3 });
  const mpBefore = mage.mp;
  const r = validateSpellCast(mage, { name: "Sem Custo" });
  assert.equal(r.ok, false);
  assert.equal(mage.mp, mpBefore);
  assert.equal(Number.isFinite(mage.mp), true);
});
test("CAST_SPELL sem target retorna ok:false sem consumir Acao Maior nem lancar excecao", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const mage = createCharacter({ name: "M", H: 4, R: 3 });
  const ts = createTurnState(mage);
  const spell = { name: "Raio", cost: 1, diceCount: 1 };
  const r = dispatchAction(
    { type: "CAST_SPELL", spell, mode: "attack" },
    { actor: mage, turnState: ts, rng: seq([4, 2]) }
  );
  assert.equal(r.ok, false);
  assert.equal(ts.hasMajorAction, true);
  assert.equal(mage.mp, mage.maxMp);
});
test("Guarda via dispatchAction propaga +2 FD em magia no fluxo real", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const caster = createCharacter({ name: "M", H: 4, R: 3 });
  const guard = createCharacter({ name: "G", H: 2, A: 2, R: 5 });

  const tsGuard = createTurnState(guard);
  const guardRes = dispatchAction({ type: "GUARD" }, { actor: guard, turnState: tsGuard });
  assert.equal(guardRes.ok, true);
  assert.equal(guard.isGuarding, true);

  const spell = { name: "Raio", cost: 1, diceCount: 1 };
  const dmgComGuarda = dispatchAction(
    { type: "CAST_SPELL", target: guard, spell, mode: "attack" },
    { actor: caster, turnState: createTurnState(caster), rng: seq([4, 3]) }
  ).result.damage;

  const noGuard = createCharacter({ name: "NG", H: 2, A: 2, R: 5 });
  const dmgSemGuarda = dispatchAction(
    { type: "CAST_SPELL", target: noGuard, spell, mode: "attack" },
    { actor: caster, turnState: createTurnState(caster), rng: seq([4, 3]) }
  ).result.damage;

  assert.equal(dmgSemGuarda - dmgComGuarda, 1);
});
test("Guarda via dispatchAction propaga +2 FD em magia no fluxo real", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const caster = createCharacter({ name: "M", H: 4, R: 3 });
  const guard = createCharacter({ name: "G", H: 2, A: 2, R: 5 });

  const tsGuard = createTurnState(guard);
  const guardRes = dispatchAction({ type: "GUARD" }, { actor: guard, turnState: tsGuard });
  assert.equal(guardRes.ok, true);
  assert.equal(guard.isGuarding, true);

  const spell = { name: "Raio", cost: 1, diceCount: 1 };
  const dmgComGuarda = dispatchAction(
    { type: "CAST_SPELL", target: guard, spell, mode: "attack" },
    { actor: caster, turnState: createTurnState(caster), rng: seq([4, 3]) }
  ).result.damage;

  const noGuard = createCharacter({ name: "NG", H: 2, A: 2, R: 5 });
  const dmgSemGuarda = dispatchAction(
    { type: "CAST_SPELL", target: noGuard, spell, mode: "attack" },
    { actor: caster, turnState: createTurnState(caster), rng: seq([4, 3]) }
  ).result.damage;

  assert.equal(dmgSemGuarda - dmgComGuarda, 1);
});
test("JUMP via dispatchAction move 2 casas no sucesso e atualiza pos/facing", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const jumper = createCharacter({ name: "Saltador", H: 4, R: 3 });
  jumper.pos = { x: 2, y: 2 };
  jumper.facing = "s";
  const ts = createTurnState(jumper);

  const res = dispatchAction(
    { type: "JUMP", to: { x: 4, y: 2 } },
    { actor: jumper, turnState: ts, rng: seq([3]), combatants: [jumper] }
  );

  assert.equal(res.ok, true);
  assert.equal(res.jump.success, true);
  assert.deepEqual(jumper.pos, { x: 4, y: 2 });
  assert.equal(jumper.facing, "e");
  assert.equal(ts.hasMoved, true);
});

test("JUMP via dispatchAction na falha move 1 casa, gasta 2c e aplica Caido (prone)", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const { hasCondition } = require("../src/rules/conditions");
  const jumper = createCharacter({ name: "Tropeco", H: 1, R: 3 });
  jumper.pos = { x: 2, y: 2 };
  jumper.facing = "n";
  const ts = createTurnState(jumper);
  const startMov = ts.movementRemaining;

  const res = dispatchAction(
    { type: "JUMP", to: { x: 2, y: 4 } },
    { actor: jumper, turnState: ts, rng: seq([1]), combatants: [jumper] }
  );

  assert.equal(res.ok, true);
  assert.equal(res.jump.success, false);
  assert.deepEqual(jumper.pos, { x: 2, y: 3 });
  assert.equal(jumper.facing, "s");
  assert.equal(startMov - ts.movementRemaining, 2);
  assert.equal(hasCondition(jumper, "prone"), true);
});

test("JUMP via dispatchAction dispara OpportunityAttackTriggered ao sair de adjacencia", () => {
  const { dispatchAction, createTurnState } = require("../src/engine/turnEngine");
  const jumper = createCharacter({ name: "Alvo", H: 4, R: 3, team: "A" });
  const enemy = createCharacter({ name: "Guarda", H: 3, R: 3, team: "B" });
  jumper.pos = { x: 2, y: 2 };
  enemy.pos = { x: 3, y: 2 };
  const ts = createTurnState(jumper);

  const res = dispatchAction(
    { type: "JUMP", to: { x: 0, y: 2 } },
    { actor: jumper, turnState: ts, rng: seq([4]), combatants: [jumper, enemy] }
  );

  assert.equal(res.ok, true);
  assert.deepEqual(jumper.pos, { x: 0, y: 2 });
  assert.ok(Array.isArray(res.opportunityAttackers));
  assert.ok(res.opportunityAttackers.includes(enemy.id));
  assert.ok(res.events.some(ev => ev.type === "OpportunityAttackTriggered"));
});
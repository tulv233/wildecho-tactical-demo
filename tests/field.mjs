import assert from 'node:assert/strict';
import test from 'node:test';
import { createField, createElementState, inheritElementState } from '../src/elements.js';
import { applyUpgrade, createProgression, drawUpgradeChoices, UPGRADE_OPTIONS } from '../src/progression.js';

const p = (x, z = 0) => ({ x, z });
const enemy = (id, x, z = 0) => ({ id, x, z });
const snapshot = field => structuredClone({
  version: field.version, cells: field.cells, turns: field.fireTurns,
  underlay: field.fireUnderlay, covers: field.covers,
});

// The hover preview must never spend duration/charges or move a unit.
function cast(field, element, a, b, units = [], options = {}) {
  const before = snapshot(field);
  const original = structuredClone(units);
  const preview = field.react(element, a, b, units, true, options);
  assert.deepEqual(snapshot(field), before);
  const result = field.react(element, a, b, units, false, options);
  assert.deepEqual(units, original);
  assert.deepEqual(result, preview);
  return result.hits;
}

test('water extinguishes fire and conducts lightning only along connected water', () => {
  const f = createField({ '0,0': 'fire', '0,1': 'vine', '3,0': 'river', '4,0': 'water', '5,1': 'water' });
  const enemies = [enemy('near', -2), enemy('far', 4), enemy('dry', 0, 3), enemy('isolated', 5, 1)];
  cast(f, '水', p(-1), p(0));
  assert.equal(f.remaining(0, 0), 0);
  assert.equal(f.get(0, 0), 'water');
  assert.equal(f.get(0, 1), 'vine');
  assert.equal(f.walk(0, 0), true);
  assert.equal(f.walk(3, 0), false);
  const chain = cast(f, '雷', p(-1), p(0), enemies);
  assert.deepEqual(chain, enemies.slice(0, 2).map(u => ({ ...u, damage: 30, stun: true })));
  const boosted = cast(f, '雷', p(-1), p(0), enemies, { chainDamage: 8, evolved: true });
  assert.deepEqual(boosted.map(h => h.damage), [50, 50]);
  cast(f, '水', p(-1), p(0), [], { evolved: true });
  assert.equal(f.get(0, 3), 'water');
  assert.equal(f.get(3, 0), 'river');
});

test('Lightning previews exclude the storm net fringe and disconnected pools', () => {
  const f=createField({'1,0':'water','2,0':'river','2,1':'water','2,3':'water'});
  const args=['雷',p(0),p(1),[enemy('bank',2,2),enemy('pool',2,3)]];
  const options={skillKey:'stormnet'};
  const before=snapshot(f);
  const plan=f.react(...args,true,options);
  assert.deepEqual(plan.conduction,[p(1),p(2),p(2,1)]);
  assert.deepEqual(plan.hits.map(h=>h.id),['bank']);
  assert.deepEqual(f.react(...args,false,options),plan);
  assert.deepEqual(snapshot(f),before);
  assert.deepEqual(f.react(...args,true,{inBounds:x=>x<2}).conduction,[p(1)]);
});

test('ice bridge is traversable, cuts conduction and does not hit units', () => {
  const f = createField({ '1,0': 'river', '2,0': 'water', '5,0': 'river' });
  const units = [enemy('guard', 0, 1)];
  assert.deepEqual(cast(f, '冰', p(0), p(1), units, { bridgeOnly: true }), []);
  assert.equal(f.get(1, 0), 'ice');
  assert.equal(f.walk(1, 0), true);
  assert.equal(f.walk(5, 0), false);
  assert.deepEqual(cast(f, '雷', p(0), p(1), [enemy('guard', 2)]), []);
  assert.deepEqual(cast(f, '冰', p(0), p(1), units), [{ ...units[0], damage: 18, stun: true }]);
  assert.deepEqual(cast(f, '冰', p(0), p(1)), []);
});

test('evolved fire extends its area, the upgrade extends duration and burnt vines stay open', () => {
  const f = createField({ '1,0': 'vine', '2,0': 'vegetation', '0,2': 'rock' });
  assert.equal(f.blocked(p(0), p(3)), true);
  cast(f, '火', p(-1), p(0));
  assert.equal(f.get(2, 0), 'vegetation');
  assert.equal(f.remaining(1, 0), 3);
  cast(f, '火', p(-1), p(0), [], { evolved: true, fireTurns: 1 });
  assert.equal(f.remaining(1, 0), 4);
  assert.equal(f.remaining(2, 0), 4);
  assert.equal(f.get(0, 2), 'rock');
  f.tick().tick().tick();
  assert.equal(f.remaining(2, 0), 1);
  f.tick();
  assert.equal(f.get(2, 0), 'vegetation');
  assert.equal(f.get(1, 0), '');
  assert.equal(f.blocked(p(0), p(3)), false);
});

test('active flames spread one brush tile per round and keep the route changed', () => {
  const f = createField({ '0,0': 'fire', '1,0': 'vegetation', '2,0': 'vegetation', '0,1': 'rock' });
  // A plain timer tick remains deterministic for callers that do not opt in.
  f.tick();
  assert.equal(f.get(1, 0), 'vegetation');
  // The live battle tick enables the advancing fire front.
  f.tick({ spread: true });
  assert.equal(f.get(1, 0), 'fire');
  assert.equal(f.get(2, 0), 'vegetation');
  f.tick({ spread: true });
  assert.equal(f.get(2, 0), 'fire');
  assert.equal(f.get(0, 1), 'rock');
});

test('wind pushes through fire for one bonus hit and spreads fire to enemies downwind', () => {
  const f = createField({ '2,0': 'fire', '5,0': 'rock' });
  const units = [enemy('target', 1), enemy('second', 4), enemy('safe', 6)];
  const hits = cast(f, '风', p(0), p(1), units);
  assert.deepEqual(hits, [
    { id: 'target', x: 3, z: 0, damage: 35, stun: false },
    { id: 'second', x: 4, z: 0, damage: 35, stun: false },
  ]);
  assert.equal(f.get(4, 0), 'fire');
  assert.equal(f.get(5, 0), 'rock');
  assert.equal(f.get(6, 0), '');
  const w = createField({ '0,0': 'fire', '3,0': 'water' });
  cast(w, '风', p(0), p(1));
  assert.equal(w.get(2, 0), 'fire');
  assert.equal(w.get(3, 0), 'water');
  assert.equal(w.get(4, 0), '');
});

test('wind checks every step against occupied cells, terrain and bounds', () => {
  const f = createField();
  const target = enemy('target', 1);
  const push = opts => cast(f, '风', p(0), p(1), [target], { push: 1, evolved: true, ...opts })[0].x;
  assert.equal(push(), 5);
  assert.equal(push({ occupied: [target, enemy('ally', 3)] }), 2);
  assert.equal(push({ inBounds: x => x <= 3 }), 3);
  for (const obstacle of ['river', 'gap', 'block', 'rock', 'vine']) {
    f.set(2, 0, obstacle);
    assert.equal(push(), 1);
  }
  f.set(2, 0, 'ice');
  assert.equal(push(), 5);
});

test('gustpull can turn a marked gap into a real fall without changing ordinary wind', () => {
  const f = createField({ '3,0': 'gap' });
  const target = enemy('target', 1);
  const ordinary = cast(f, '风', p(0), p(1), [target], { push: 1, evolved: true });
  assert.equal(ordinary[0].x, 2);
  const falling = cast(f, '风', p(0), p(1), [target], { push: 1, evolved: true, allowFall: true });
  assert.equal(falling[0].fall, true);
  assert.equal(falling[0].x, 3);
  assert.equal(f.get(3, 0), 'gap');
});

test('only the first barricade absorbs a shot and its previous surface returns when destroyed', () => {
  const f = createField({ '2,0': 'grass' });
  cast(f, '岩', p(0), p(2), [], { coverCharges: 1 });
  assert.equal(f.durability(2, 0), 2);
  assert.equal(f.blocked(p(0), p(2)), false);
  assert.equal(f.blocked(p(4), p(0)), true);
  f.set(1, 0, 'block');
  assert.equal(f.hitCover(p(0), p(4)), false);
  f.set(1, 0, '');
  assert.equal(f.hitCover(p(0), p(4)), true);
  assert.equal(f.durability(2, 0), 1);
  assert.equal(f.hitCover(p(4), p(0)), true);
  assert.equal(f.blocked(p(0), p(4)), false);
  assert.equal(f.get(2, 0), 'grass');
  assert.equal(f.hitCover(p(0), p(4)), false);
  cast(f, '岩', p(0), p(2), [], { occupied: [enemy('ally', 2)] });
  assert.equal(f.get(2, 0), 'grass');
  cast(f, '岩', p(0), p(2));
  assert.equal(f.durability(2, 0), 1);
  cast(f, '岩', p(0), p(2));
  assert.equal(f.get(2, 0), 'grass');
  f.set(2, 0, 'fire');
  cast(f, '岩', p(0), p(2));
  assert.equal(f.remaining(2, 0), 0);
  assert.equal(f.hitCover(p(0), p(4)), true);
  assert.equal(f.get(2, 0), 'grass');
});

test('inherit copies current timers and cover independently, reset clears them', () => {
  const f = createElementState({ vegetation: ['2,1'], frozen: ['3,1'] });
  f.set(2, 1, 'fire');
  f.tick();
  cast(f, '岩', p(0), p(2), [], { coverCharges: 2 });
  const next = inheritElementState(f);
  assert.equal(next.get(3, 1), 'ice');
  assert.deepEqual(next.frozen, ['3,1']);
  assert.deepEqual(next.burning, ['2,1']);
  assert.equal(next.remaining(2, 1), 2);
  next.hitCover(p(0), p(3));
  next.tick().tick();
  assert.equal(next.get(2, 1), 'vegetation');
  assert.deepEqual(next.burning, []);
  assert.deepEqual(next.vegetation, ['2,1']);
  assert.equal(f.remaining(2, 1), 2);
  assert.equal(f.durability(2, 0), 3);
  next.reset();
  assert.equal(next.durability(2, 0), 0);
  assert.equal(next.cells.size, 0);
});

test('upgrade filters exclude incompatible casts, support and chain bonuses', () => {
  assert.equal(UPGRADE_OPTIONS.length, 15);
  const wind = { type: '风', skills: [['风刃', '', 1]] };
  const water = { type: '水', skills: [['疗愈', '', 2]] };
  const ids = creature => drawUpgradeChoices(creature, 15).map(choice => choice.id);
  assert.ok(!ids(wind).includes('efficient_cast'));
  assert.ok(!ids(wind).includes('second_wind'));
  assert.ok(ids(water).includes('efficient_cast'));
  assert.ok(ids(water).includes('second_wind'));
  assert.ok(!applyUpgrade(water, 'conductive_scales').ok);
  const lightning = { type: '雷' };
  assert.ok(applyUpgrade(lightning, 'conductive_scales').ok);
  assert.equal(lightning.bonuses.chainDamage, 8);
  for (const key of ['range', 'basicPower']) applyUpgrade(wind, UPGRADE_OPTIONS.find(u => u.effects[key]));
  assert.deepEqual(wind.bonuses, { range: 1, basicPower: 8 });
});

test('simultaneous levels preserve independent choices and enforce one reward apiece', () => {
  const prog = createProgression({ rng: () => 0 });
  const fire = { id: 'emberling', type: '火', level: 2 };
  const ice = { id: 'frosthorn', type: '冰', level: 2 };
  const first = prog.gainXp(fire, 100);
  const second = prog.gainXp(ice, 100);
  assert.equal(first.evolution.to, 'emberfox');
  assert.equal(first.choices.length, 3);
  const reroll = prog.refresh(fire);
  assert.ok(reroll.choices.every(choice => !first.choices.includes(choice)));
  assert.ok(!prog.refresh(fire).ok);
  assert.ok(prog.choose(fire, reroll.choices[0].id).ok);
  assert.ok(!prog.choose(fire, reroll.choices[1].id).ok);
  assert.ok(prog.choose(ice, second.choices[1].id).ok);
  const offer = prog.offer(ice);
  prog.skip();
  assert.ok(!prog.choose(ice, offer[0].id).ok);
});

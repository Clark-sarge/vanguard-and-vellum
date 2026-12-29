const test = require('node:test');
const assert = require('node:assert/strict');
const ai = require('../js/iron-ai.js');

function province(id, ownerId, neighbors, infantry = 3) {
  return { id, ownerId, neighbors, terrain: 'plain', capital: null, construction: null,
    units: { infantry, archers: 0, heavy: 0 },
    buildings: { granary: 0, marketplace: 0, foundry: 0, watchtower: 0, fortress: 0, barracks: 0 } };
}

function board(active) {
  return { active, turn: 1, winner: null, provinces: [
    province('p1', active, ['p2']), province('p2', 'valoria', ['p1'], 2)
  ] };
}

function rules(odds, legal = () => true) {
  return {
    visible: () => true,
    preview: (s, action) => ({ ok: legal(action), odds: odds[action.to] })
  };
}

test('Karas takes a contested border without modifying the board', () => {
  const s = board('karas');
  const before = structuredClone(s);
  assert.deepEqual(ai.choose(s, rules({ p2: 0.5 }), 0), { type: 'attack', from: 'p1', to: 'p2' });
  assert.deepEqual(s, before);
  assert.equal(globalThis.VV.ironAI, ai);
});

test('Sylvara develops farms but fortifies a threatened capital first', () => {
  const s = board('sylvara');
  const engine = rules({ p2: 0.5 });
  const home = s.provinces[0];
  home.terrain = 'farm';
  assert.deepEqual(ai.choose(s, engine, 0), { type: 'build', from: 'p1', kind: 'granary' });
  home.capital = s.active;
  s.provinces[1].units.infantry = 8;
  assert.equal(ai.choose(s, engine, 0).kind, 'fortress');
});

test('Varkesh waits for favorable odds and prizes exposed capitals', () => {
  const s = board('varkesh');
  s.provinces[0].neighbors.push('p3');
  s.provinces.push(province('p3', 'karas', ['p1']));
  s.provinces[2].capital = 'karas';
  const odds = { p2: 0.5, p3: 0.3 };
  const engine = rules(odds, a => a.type === 'attack');
  assert.equal(ai.choose(s, engine, 0).type, 'end');
  odds.p2 = 0.85;
  assert.equal(ai.choose(s, engine, 0).to, 'p2');
  odds.p3 = 0.74;
  assert.equal(ai.choose(s, engine, 0).to, 'p3');
});

test('Hidden troops are neither read nor probed; recruitment respects preview', () => {
  const s = board('karas');
  Object.defineProperty(s.provinces[1], 'units', { get() { assert.fail('hidden troops'); } });
  const engine = rules({}, a => {
    assert.notEqual(a.type, 'attack');
    return a.type === 'recruit' && a.kind === 'infantry';
  });
  engine.visible = (state, id, viewer) => {
    assert.equal(viewer, state.active);
    return id !== 'p2';
  };
  assert.deepEqual(ai.choose(s, engine, 1), { type: 'recruit', kind: 'infantry', from: 'p1', count: 1 });
});

test('Reserve units move toward the front and leave a garrison', () => {
  const s = board('karas');
  s.provinces[0].neighbors.push('p3');
  s.provinces.push(province('p3', s.active, ['p1'], 4));
  const engine = rules({}, a => a.type === 'move');
  assert.deepEqual(ai.choose(s, engine, 3), {
    type: 'move', from: 'p3', to: 'p1', kind: 'infantry', count: 3
  });
});

test('Rivals stop after eight choices, on victory or without valid actions', () => {
  const s = board('karas');
  const engine = rules({ p2: 0.9 });
  assert.deepEqual(ai.choose(s, engine, 8), { type: 'end' });
  assert.deepEqual(ai.choose(s, rules({}, () => false), 1), { type: 'end' });
  s.winner = s.active;
  assert.deepEqual(ai.choose(s, engine, 0), { type: 'end' });
});

test('A large realm lacking four foundries prioritizes the economic victory', () => {
  const s = board('karas');
  for (let i = 3; i <= 17; i++) s.provinces.push(province('p' + i, s.active, []));
  const engine = rules({ p2: 0.55 });
  assert.equal(ai.choose(s, engine, 0).kind, 'foundry');
  for (const p of s.provinces.slice(2, 6)) p.buildings.foundry = 1;
  assert.equal(ai.choose(s, engine, 0).type, 'attack');
});

test('Karas trains at a stalled front, Varkesh unlocks heavy troops instead', () => {
  const engine = rules({ p2: 0.2 });
  assert.equal(ai.choose(board('karas'), engine, 0).kind, 'barracks');
  assert.equal(ai.choose(board('varkesh'), engine, 0).kind, 'foundry');
});

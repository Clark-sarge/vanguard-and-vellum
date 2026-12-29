const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/engine.js');
require('../js/level1-tools.js');
const { engine, level1 } = globalThis.VV;

test('forecast measures conquest rather than winning a roll, without mutating armies', () => {
  const state = engine.createLevel1Game({ seed: 1 });
  const source = state.provinces[1], target = state.provinces[4];
  for (const [a, d, expected] of [[2,3,0],[3,3,42],[6,3,58],[1,1,42],[2,1,100],[1,0,100]]) {
    source.garrison = a + 1;
    target.garrison = d;
    target.ownerId = d ? 'karas' : null;
    const before = structuredClone(state);
    assert.equal(level1.forecast(state, source, target), expected);
    assert.deepEqual(state, before);
  }
  target.buildings.push('fortress');
  target.garrison = 2;
  target.ownerId = 'karas';
  source.garrison = 3;
  assert.equal(level1.forecast(state, source, target), 28);
});

test('resume restores campaign data, rejects invalid or incomplete local records', () => {
  const state = engine.createLevel1Game({seed: 4});
  state.turn = 5;
  state.provinces[1].buildings.push('granary');
  state.provinces[3].ownerId = null;
  state.provinces[3].garrison = 0;
  state.factions[2].resources.food = 88;
  const load = change => level1.restore(JSON.stringify({...state, ...change}));
  assert.deepEqual(load({}), state);
  for (const bad of [{version:0},{turn:-1},{activePlayerIndex:1},{provinces:[]}]) assert.equal(load(bad), null);
  state.provinces[0].name = '<img>';
  assert.equal(load({}), null);
  assert.equal(level1.restore('{'), null);
});

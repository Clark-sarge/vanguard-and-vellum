const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/engine.js');
require('../js/ai-bot.js');

const engine = globalThis.VV.engine;
const ai = globalThis.VV.ai;

function garrisonSignature(state) {
  return state.factions.map((faction) =>
    state.provinces
      .filter((province) => province.ownerId === faction.id)
      .map((province) => province.garrison)
      .sort((a, b) => a - b)
  );
}

function expectConnectedRegion(state, factionId) {
  const owned = state.provinces.filter((province) => province.ownerId === factionId);
  const byId = new Map(state.provinces.map((province) => [province.id, province]));
  const visited = new Set([owned[0].id]);
  const queue = [owned[0].id];

  while (queue.length) {
    const current = byId.get(queue.shift());
    current.neighbors.forEach((neighborId) => {
      const neighbor = byId.get(neighborId);
      if (neighbor.ownerId === factionId && !visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push(neighborId);
      }
    });
  }

  assert.equal(visited.size, 4, factionId + ' should start with one connected four-hex region');
}

test('Level 1 starts with four factions and sixteen provinces', () => {
  const state = engine.createLevel1Game({ seed: 42 });
  assert.equal(state.version, 2);
  assert.equal(state.factions.length, 4);
  assert.equal(state.provinces.length, 16);
  assert.equal(state.factions.filter((faction) => faction.isHuman).length, 1);
  assert.equal(state.activePlayerIndex, 0);
  assert.equal(state.turn, 1);
});

test('each realm receives four adjacent hexes and equivalent economic starts', () => {
  const state = engine.createLevel1Game({ seed: 42 });

  state.factions.forEach((faction) => {
    const provinces = state.provinces.filter((province) => province.ownerId === faction.id);
    assert.equal(provinces.length, 4);
    assert.equal(provinces.filter((province) => province.isCapital).length, 1);
    assert.deepEqual(
      provinces.flatMap((province) => province.buildings).sort(),
      ['barracks', 'foundry', 'granary', 'granary']
    );
    assert.deepEqual(
      provinces.reduce(
        (totals, province) => ({
          food: totals.food + province.yield.food,
          ore: totals.ore + province.yield.ore,
          gold: totals.gold + province.yield.gold
        }),
        { food: 0, ore: 0, gold: 0 }
      ),
      { food: 14, ore: 9, gold: 13 }
    );
    expectConnectedRegion(state, faction.id);
  });
});

test('opening garrisons are balanced but randomized between campaigns', () => {
  const expected = [[3, 4, 5, 7], [3, 4, 5, 7], [3, 4, 5, 7], [3, 4, 5, 7]];
  const first = engine.createLevel1Game({ seed: 1 });
  const repeated = engine.createLevel1Game({ seed: 1 });
  const second = engine.createLevel1Game({ seed: 2 });

  assert.deepEqual(garrisonSignature(first), expected);
  assert.deepEqual(garrisonSignature(second), expected);
  assert.deepEqual(
    first.provinces.map((province) => province.garrison),
    repeated.provinces.map((province) => province.garrison),
    'a supplied seed should be reproducible for tests and replays'
  );
  assert.notDeepEqual(
    first.provinces.map((province) => province.garrison),
    second.provinces.map((province) => province.garrison),
    'different campaigns should randomize unit placement'
  );
});

test('all province borders are reciprocal', () => {
  const state = engine.createLevel1Game({ seed: 9 });
  state.provinces.forEach((province) => {
    province.neighbors.forEach((neighborId) => {
      const neighbor = engine.getProvince(state, neighborId);
      assert.ok(neighbor, province.id + ' references missing neighbor ' + neighborId);
      assert.ok(
        neighbor.neighbors.includes(province.id),
        neighborId + ' should link back to ' + province.id
      );
    });
  });
});

test('friendly troop movement preserves armies and requires an adjacent destination', () => {
  const state = engine.createLevel1Game({ seed: 7 });
  const source = engine.getProvince(state, 'p1');
  const destination = engine.getProvince(state, 'p2');
  source.garrison = 6;
  destination.garrison = 2;

  const result = engine.moveTroops(state, 'p1', 'p2', 2, 'valoria');
  assert.equal(result.ok, true);
  assert.equal(source.garrison, 4);
  assert.equal(destination.garrison, 4);
  assert.equal(source.garrison + destination.garrison, 8);

  assert.equal(engine.moveTroops(state, 'p1', 'p2', 0, 'valoria').ok, false);
  assert.equal(engine.moveTroops(state, 'p1', 'p2', 4, 'valoria').ok, false);
  assert.equal(engine.moveTroops(state, 'p1', 'p6', 1, 'valoria').ok, false);
  assert.equal(engine.moveTroops(state, 'p4', 'p5', 1, 'valoria').ok, false);
  assert.equal(engine.moveTroops(state, 'p1', 'p2', 1, 'karas').ok, false);
});

test('a conquering assault moves surviving attackers without duplicating troops', () => {
  const state = engine.createLevel1Game({ seed: 3 });
  const source = engine.getProvince(state, 'p4');
  const destination = engine.getProvince(state, 'p5');
  source.garrison = 10;
  destination.garrison = 3;
  destination.ownerId = 'karas';

  const result = engine.resolveBattle(state, 'p4', 'p5', 9, () => 0.99);
  assert.equal(result.ok, true);
  assert.equal(result.conquered, true);
  assert.equal(result.attackerLoss, 0);
  assert.equal(source.garrison, 1);
  assert.equal(destination.garrison, 9);
  assert.equal(destination.ownerId, 'valoria');
  assert.equal(source.garrison + destination.garrison, 10);
});

test('mutual destruction leaves a neutral province and never strands zero troops', () => {
  const state = engine.createLevel1Game({ seed: 4 });
  const source = engine.getProvince(state, 'p4');
  const destination = engine.getProvince(state, 'p5');
  source.garrison = 2;
  destination.garrison = 1;
  destination.ownerId = 'karas';

  const result = engine.resolveBattle(state, 'p4', 'p5', 1, () => 0);
  assert.equal(result.conquered, false);
  assert.equal(result.neutralized, true);
  assert.equal(source.garrison, 1);
  assert.equal(destination.ownerId, null);
  assert.equal(destination.garrison, 0);
});

test('battle rejects an assault from a one-battalion province', () => {
  const state = engine.createLevel1Game({ seed: 6 });
  const source = engine.getProvince(state, 'p4');
  source.garrison = 1;
  const result = engine.resolveBattle(state, 'p4', 'p5', 1);
  assert.equal(result.ok, false);
  assert.match(result.error, /leave at least 1 garrison/);
});

test('battle rejects fractional or invalid attack commitments', () => {
  const state = engine.createLevel1Game({ seed: 5 });
  assert.equal(engine.resolveBattle(state, 'p4', 'p5', 1.5).ok, false);
  assert.equal(engine.resolveBattle(state, 'p4', 'p5', 0).ok, false);
  assert.equal(engine.resolveBattle(state, 'p4', 'p5', -2).ok, false);
});

test('turn order cycles through all four realms before incrementing the year', () => {
  const state = engine.createLevel1Game({ seed: 11 });
  assert.equal(state.activePlayerIndex, 0);
  assert.equal(engine.endTurn(state).activePlayerIndex, 1);
  assert.equal(state.turn, 1);
  assert.equal(engine.endTurn(state).activePlayerIndex, 2);
  assert.equal(engine.endTurn(state).activePlayerIndex, 3);
  assert.equal(engine.endTurn(state).activePlayerIndex, 0);
  assert.equal(state.turn, 2);
});

test('built-in AI can act for any non-human realm, including the active faction', () => {
  ['karas', 'sylvara', 'varkesh'].forEach((factionId) => {
    const state = engine.createLevel1Game({ seed: 15 });
    const result = ai.playAiTurn(state, factionId);
    assert.equal(result.ok, true);
    assert.ok(result.actions.length >= 1);
    result.actions.forEach((action) => assert.equal(action.factionId, factionId));
  });

  const state = engine.createLevel1Game({ seed: 16 });
  state.activePlayerIndex = 2;
  const activeResult = ai.playAiTurn(state);
  assert.equal(activeResult.ok, true);
  activeResult.actions.forEach((action) => assert.equal(action.factionId, 'sylvara'));
});

test('victory is detected for whichever realm controls every province', () => {
  const state = engine.createLevel1Game({ seed: 12 });
  assert.equal(engine.getWinner(state), null);
  state.provinces.forEach((province) => {
    province.ownerId = 'sylvara';
  });
  assert.equal(engine.getWinner(state), 'sylvara');
});
/**
 * Vanguard & Vellum — Core Headless Game Engine
 * Pure state machine designed for both Web UI and AI Agent execution.
 */

(function (global) {
  'use strict';

  // Level 1: The Fertile Basin initial state definition
  function createLevel1Game() {
    return {
      version: 1,
      scenario: 'The Fertile Basin',
      turn: 1,
      activePlayerIndex: 0, // 0 = Player (Valoria), 1 = AI (Karas)
      factions: [
        {
          id: 'valoria',
          name: 'Valorian League',
          isHuman: true,
          color: '#0284c7',
          strokeColor: '#38bdf8',
          resources: { food: 25, ore: 10, gold: 40 }
        },
        {
          id: 'karas',
          name: 'Karas Imperium',
          isHuman: false,
          color: '#b91c1c',
          strokeColor: '#f87171',
          resources: { food: 25, ore: 10, gold: 40 }
        }
      ],
      provinces: [
        {
          id: 'p1',
          name: 'Valoria Prime',
          ownerId: 'valoria',
          garrison: 8,
          x: 120,
          y: 140,
          isCapital: true,
          buildings: ['granary'],
          yield: { food: 4, ore: 2, gold: 5 },
          neighbors: ['p2', 'p3']
        },
        {
          id: 'p2',
          name: 'Whispering Glade',
          ownerId: 'valoria',
          garrison: 4,
          x: 230,
          y: 80,
          isCapital: false,
          buildings: [],
          yield: { food: 3, ore: 1, gold: 2 },
          neighbors: ['p1', 'p4', 'p5']
        },
        {
          id: 'p3',
          name: 'Southern Farmlands',
          ownerId: 'valoria',
          garrison: 5,
          x: 180,
          y: 330,
          isCapital: false,
          buildings: ['granary'],
          yield: { food: 5, ore: 0, gold: 2 },
          neighbors: ['p1', 'p5', 'p6']
        },
        {
          id: 'p4',
          name: 'Ashmark Ridge',
          ownerId: null, // Neutral
          garrison: 3,
          x: 420,
          y: 90,
          isCapital: false,
          buildings: ['fortress'],
          yield: { food: 1, ore: 4, gold: 2 },
          neighbors: ['p2', 'p5', 'p7']
        },
        {
          id: 'p5',
          name: 'Avernus Ford',
          ownerId: null, // Neutral crossing
          garrison: 4,
          x: 400,
          y: 230,
          isCapital: false,
          buildings: [],
          yield: { food: 2, ore: 2, gold: 3 },
          neighbors: ['p2', 'p3', 'p4', 'p6', 'p7', 'p8']
        },
        {
          id: 'p6',
          name: 'Sunken Shallows',
          ownerId: null, // Neutral
          garrison: 2,
          x: 390,
          y: 380,
          isCapital: false,
          buildings: [],
          yield: { food: 3, ore: 0, gold: 1 },
          neighbors: ['p3', 'p5', 'p8']
        },
        {
          id: 'p7',
          name: 'Iron Bastion',
          ownerId: 'karas',
          garrison: 6,
          x: 620,
          y: 120,
          isCapital: false,
          buildings: ['foundry'],
          yield: { food: 2, ore: 5, gold: 3 },
          neighbors: ['p4', 'p5', 'p8']
        },
        {
          id: 'p8',
          name: 'Karas Stronghold',
          ownerId: 'karas',
          garrison: 9,
          x: 690,
          y: 290,
          isCapital: true,
          buildings: ['granary', 'barracks'],
          yield: { food: 4, ore: 3, gold: 5 },
          neighbors: ['p5', 'p6', 'p7']
        }
      ],
      logs: []
    };
  }

  // Resolve an attack between two adjacent provinces
  function resolveBattle(state, fromId, toId, attackingTroops) {
    var fromP = state.provinces.find(function (p) { return p.id === fromId; });
    var toP = state.provinces.find(function (p) { return p.id === toId; });

    if (!fromP || !toP) return { ok: false, error: 'Invalid provinces' };
    if (!fromP.neighbors.includes(toId)) return { ok: false, error: 'Provinces do not share a border' };
    if (fromP.ownerId === toP.ownerId) return { ok: false, error: 'Cannot attack your own territory' };
    if (fromP.garrison <= 1) return { ok: false, error: 'Must leave at least 1 garrison behind' };

    var commitCount = Math.min(attackingTroops || (fromP.garrison - 1), fromP.garrison - 1);
    if (commitCount < 1) return { ok: false, error: 'At least 1 attacking battalion required' };

    var attackerRoll = Math.floor(Math.random() * 6) + 1;
    var defenderRoll = Math.floor(Math.random() * 6) + 1;

    // Fortress defense modifier
    var hasFort = toP.buildings.includes('fortress');
    if (hasFort) defenderRoll += 1;

    // Numerical advantage modifier
    if (commitCount >= toP.garrison * 2) attackerRoll += 1;

    var attackerLoss = 0;
    var defenderLoss = 0;

    if (attackerRoll > defenderRoll) {
      defenderLoss = Math.min(commitCount, toP.garrison);
    } else {
      attackerLoss = Math.min(commitCount, Math.ceil(toP.garrison / 2));
      defenderLoss = Math.min(toP.garrison, 1);
    }

    fromP.garrison -= attackerLoss;
    toP.garrison -= defenderLoss;

    var conquered = false;
    if (toP.garrison <= 0) {
      conquered = true;
      toP.ownerId = fromP.ownerId;
      var survivingAttackers = commitCount - attackerLoss;
      toP.garrison = Math.max(1, survivingAttackers);
      fromP.garrison -= (toP.garrison - (commitCount - attackerLoss));
    }

    return {
      ok: true,
      attackerRoll: attackerRoll,
      defenderRoll: defenderRoll,
      attackerLoss: attackerLoss,
      defenderLoss: defenderLoss,
      conquered: conquered,
      fromProvince: fromP,
      toProvince: toP
    };
  }

  // End turn, harvest yields, evaluate victory condition
  function endTurn(state) {
    // Harvest economic resources for current active player
    var activeFaction = state.factions[state.activePlayerIndex];
    var owned = state.provinces.filter(function (p) { return p.ownerId === activeFaction.id; });

    var foodInc = 0, oreInc = 0, goldInc = 0;
    owned.forEach(function (p) {
      foodInc += (p.yield.food || 0) + (p.buildings.includes('granary') ? 2 : 0);
      oreInc += (p.yield.ore || 0) + (p.buildings.includes('foundry') ? 2 : 0);
      goldInc += (p.yield.gold || 0);
    });

    activeFaction.resources.food += foodInc;
    activeFaction.resources.ore += oreInc;
    activeFaction.resources.gold += goldInc;

    // Cycle turn / players
    state.activePlayerIndex = (state.activePlayerIndex + 1) % state.factions.length;
    if (state.activePlayerIndex === 0) {
      state.turn += 1;
    }

    // Check winner
    var pCount = {};
    state.provinces.forEach(function (p) {
      if (p.ownerId) pCount[p.ownerId] = (pCount[p.ownerId] || 0) + 1;
    });

    var winner = null;
    if (pCount.valoria === state.provinces.length) winner = 'valoria';
    if (pCount.karas === state.provinces.length) winner = 'karas';

    return {
      ok: true,
      turn: state.turn,
      activePlayerIndex: state.activePlayerIndex,
      winner: winner
    };
  }

  // Export globally
  global.VV = global.VV || {};
  global.VV.engine = {
    createLevel1Game: createLevel1Game,
    resolveBattle: resolveBattle,
    endTurn: endTurn
  };

})(typeof window !== 'undefined' ? window : globalThis);

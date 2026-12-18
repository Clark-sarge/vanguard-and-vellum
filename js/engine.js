/**
 * Vanguard & Vellum — Core Headless Game Engine
 * Pure state machine designed for both Web UI and AI Agent execution.
 */

(function (global) {
  'use strict';

  var LEVEL1_GARRISONS = [7, 5, 4, 3];

  var FACTION_DEFS = [
    {
      id: 'valoria',
      name: 'Valorian League',
      isHuman: true,
      color: '#38bdf8',
      strokeColor: '#7dd3fc',
      mapFill: '#102a45',
      resources: { food: 25, ore: 10, gold: 40 }
    },
    {
      id: 'karas',
      name: 'Karas Imperium',
      isHuman: false,
      color: '#f87171',
      strokeColor: '#e79a91',
      mapFill: '#431b20',
      resources: { food: 25, ore: 10, gold: 40 }
    },
    {
      id: 'sylvara',
      name: 'Sylvaran Compact',
      isHuman: false,
      color: '#4ade80',
      strokeColor: '#8fd3a7',
      mapFill: '#17372d',
      resources: { food: 25, ore: 10, gold: 40 }
    },
    {
      id: 'varkesh',
      name: 'Varkesh Dominion',
      isHuman: false,
      color: '#c084fc',
      strokeColor: '#c6a5dc',
      mapFill: '#38264a',
      resources: { food: 25, ore: 10, gold: 40 }
    }
  ];

  // Four 2x2 regions on an odd-r hex grid. Each region has the same
  // economic archetypes and the same garrison pool, shuffled at game start.
  var REGION_DEFS = [
    {
      factionId: 'valoria',
      slots: [
        { id: 'p1', name: 'Valoria Prime', col: 0, row: 0, x: 282, y: 100, archetype: 'capital' },
        { id: 'p2', name: 'Whispering Glade', col: 1, row: 0, x: 407, y: 100, archetype: 'foundry' },
        { id: 'p3', name: 'Silver Delve', col: 0, row: 1, x: 344, y: 208, archetype: 'barracks' },
        { id: 'p4', name: 'Western Farmlands', col: 1, row: 1, x: 469, y: 208, archetype: 'farmland' }
      ]
    },
    {
      factionId: 'karas',
      slots: [
        { id: 'p5', name: 'Karas Stronghold', col: 2, row: 0, x: 531, y: 100, archetype: 'capital' },
        { id: 'p6', name: 'Iron Bastion', col: 3, row: 0, x: 656, y: 100, archetype: 'foundry' },
        { id: 'p7', name: 'Ashmark Ridge', col: 2, row: 1, x: 593, y: 208, archetype: 'barracks' },
        { id: 'p8', name: 'Ember Fields', col: 3, row: 1, x: 719, y: 208, archetype: 'farmland' }
      ]
    },
    {
      factionId: 'sylvara',
      slots: [
        { id: 'p9', name: 'Sylvan Crown', col: 0, row: 2, x: 282, y: 316, archetype: 'capital' },
        { id: 'p10', name: 'Verdant Reach', col: 1, row: 2, x: 407, y: 316, archetype: 'foundry' },
        { id: 'p11', name: 'Thornwood', col: 0, row: 3, x: 344, y: 424, archetype: 'barracks' },
        { id: 'p12', name: 'Moonlit Farms', col: 1, row: 3, x: 469, y: 424, archetype: 'farmland' }
      ]
    },
    {
      factionId: 'varkesh',
      slots: [
        { id: 'p13', name: 'Varkesh Citadel', col: 2, row: 2, x: 531, y: 316, archetype: 'capital' },
        { id: 'p14', name: 'Obsidian Shore', col: 3, row: 2, x: 656, y: 316, archetype: 'foundry' },
        { id: 'p15', name: 'Crimson Ford', col: 2, row: 3, x: 593, y: 424, archetype: 'barracks' },
        { id: 'p16', name: 'Golden Steppe', col: 3, row: 3, x: 719, y: 424, archetype: 'farmland' }
      ]
    }
  ];

  var ARCHETYPES = {
    capital: {
      isCapital: true,
      buildings: ['granary'],
      yield: { food: 4, ore: 2, gold: 5 }
    },
    foundry: {
      isCapital: false,
      buildings: ['foundry'],
      yield: { food: 2, ore: 5, gold: 3 }
    },
    barracks: {
      isCapital: false,
      buildings: ['barracks'],
      yield: { food: 3, ore: 2, gold: 3 }
    },
    farmland: {
      isCapital: false,
      buildings: ['granary'],
      yield: { food: 5, ore: 0, gold: 2 }
    }
  };

  function createSeededRandom(seed) {
    var value = (Number(seed) >>> 0) || 1;
    return function () {
      value += 0x6D2B79F5;
      var t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(values, rng) {
    var result = values.slice();
    for (var i = result.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var temp = result[i];
      result[i] = result[j];
      result[j] = temp;
    }
    return result;
  }

  function buildAdjacency(provinces) {
    var byCell = {};
    provinces.forEach(function (province) {
      byCell[province.col + ',' + province.row] = province;
    });

    var evenRowDeltas = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
    var oddRowDeltas = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];

    provinces.forEach(function (province) {
      var deltas = province.row % 2 === 0 ? evenRowDeltas : oddRowDeltas;
      province.neighbors = [];
      deltas.forEach(function (delta) {
        var neighbor = byCell[(province.col + delta[0]) + ',' + (province.row + delta[1])];
        if (neighbor) province.neighbors.push(neighbor.id);
      });
    });
  }

  function createLevel1Game(options) {
    var settings = options || {};
    var rng = typeof settings.rng === 'function'
      ? settings.rng
      : (settings.seed !== undefined ? createSeededRandom(settings.seed) : Math.random);

    var factions = FACTION_DEFS.map(function (faction) {
      return {
        id: faction.id,
        name: faction.name,
        isHuman: faction.isHuman,
        color: faction.color,
        strokeColor: faction.strokeColor,
        mapFill: faction.mapFill,
        resources: {
          food: faction.resources.food,
          ore: faction.resources.ore,
          gold: faction.resources.gold
        }
      };
    });

    var provinces = [];
    REGION_DEFS.forEach(function (region) {
      var openingGarrisons = shuffle(LEVEL1_GARRISONS, rng);
      region.slots.forEach(function (slot, index) {
        var archetype = ARCHETYPES[slot.archetype];
        provinces.push({
          id: slot.id,
          name: slot.name,
          ownerId: region.factionId,
          garrison: openingGarrisons[index],
          x: slot.x,
          y: slot.y,
          col: slot.col,
          row: slot.row,
          isCapital: archetype.isCapital,
          buildings: archetype.buildings.slice(),
          yield: {
            food: archetype.yield.food,
            ore: archetype.yield.ore,
            gold: archetype.yield.gold
          },
          neighbors: []
        });
      });
    });

    buildAdjacency(provinces);

    return {
      version: 2,
      scenario: 'The Fertile Basin',
      turn: 1,
      activePlayerIndex: 0,
      factions: factions,
      provinces: provinces,
      logs: []
    };
  }

  function getProvince(state, provinceId) {
    return state.provinces.find(function (province) {
      return province.id === provinceId;
    });
  }

  function getFaction(state, factionId) {
    return state.factions.find(function (faction) {
      return faction.id === factionId;
    });
  }

  function getWinner(state) {
    if (!state.provinces.length) return null;
    var firstOwner = state.provinces[0].ownerId;
    if (!firstOwner) return null;
    var controlsAll = state.provinces.every(function (province) {
      return province.ownerId === firstOwner;
    });
    return controlsAll ? firstOwner : null;
  }

  // Move battalions between two adjacent provinces with the same owner.
  function moveTroops(state, fromId, toId, count, factionId) {
    var fromProvince = getProvince(state, fromId);
    var toProvince = getProvince(state, toId);

    if (!fromProvince || !toProvince) return { ok: false, error: 'Invalid provinces' };
    if (fromId === toId) return { ok: false, error: 'Choose a different destination' };
    if (!fromProvince.ownerId || fromProvince.ownerId !== toProvince.ownerId) {
      return { ok: false, error: 'Troops can only move between friendly provinces' };
    }
    if (factionId && fromProvince.ownerId !== factionId) {
      return { ok: false, error: 'You do not control those troops' };
    }
    if (!fromProvince.neighbors.includes(toId)) {
      return { ok: false, error: 'Provinces do not share a border' };
    }

    var moveCount = Number(count);
    if (!Number.isInteger(moveCount) || moveCount < 1) {
      return { ok: false, error: 'Move at least 1 battalion' };
    }
    if (moveCount >= fromProvince.garrison) {
      return { ok: false, error: 'Must leave at least 1 battalion behind' };
    }

    fromProvince.garrison -= moveCount;
    toProvince.garrison += moveCount;

    return {
      ok: true,
      count: moveCount,
      fromProvince: fromProvince,
      toProvince: toProvince
    };
  }

  // Resolve an attack between two adjacent provinces.
  function resolveBattle(state, fromId, toId, attackingTroops, rng) {
    var fromProvince = getProvince(state, fromId);
    var toProvince = getProvince(state, toId);

    if (!fromProvince || !toProvince) return { ok: false, error: 'Invalid provinces' };
    if (!fromProvince.ownerId) return { ok: false, error: 'Attacking province has no controller' };
    if (!fromProvince.neighbors.includes(toId)) {
      return { ok: false, error: 'Provinces do not share a border' };
    }
    if (fromProvince.ownerId === toProvince.ownerId) {
      return { ok: false, error: 'Cannot attack your own territory' };
    }
    if (fromProvince.garrison <= 1) {
      return { ok: false, error: 'Must leave at least 1 garrison behind' };
    }

    var requestedCount = attackingTroops === undefined
      ? fromProvince.garrison - 1
      : Number(attackingTroops);
    if (!Number.isInteger(requestedCount) || requestedCount < 1) {
      return { ok: false, error: 'At least 1 attacking battalion required' };
    }
    var commitCount = Math.min(requestedCount, fromProvince.garrison - 1);

    var random = typeof rng === 'function' ? rng : Math.random;
    var attackerRoll = Math.floor(random() * 6) + 1;
    var defenderRoll = Math.floor(random() * 6) + 1;

    if (toProvince.buildings.includes('fortress')) defenderRoll += 1;
    if (commitCount >= toProvince.garrison * 2) attackerRoll += 1;

    var attackerLoss = 0;
    var defenderLoss = 0;

    if (attackerRoll > defenderRoll) {
      defenderLoss = Math.min(commitCount, toProvince.garrison);
    } else {
      attackerLoss = Math.min(commitCount, Math.ceil(toProvince.garrison / 2));
      defenderLoss = Math.min(toProvince.garrison, 1);
    }

    var attackerId = fromProvince.ownerId;
    var defenderId = toProvince.ownerId;
    var conquered = false;
    var neutralized = false;

    fromProvince.garrison -= attackerLoss;
    toProvince.garrison -= defenderLoss;

    if (toProvince.garrison <= 0) {
      var survivingAttackers = commitCount - attackerLoss;
      if (survivingAttackers > 0) {
        conquered = true;
        fromProvince.garrison -= survivingAttackers;
        toProvince.ownerId = attackerId;
        toProvince.garrison = survivingAttackers;
      } else {
        neutralized = true;
        toProvince.ownerId = null;
        toProvince.garrison = 0;
      }
    }

    return {
      ok: true,
      attackerId: attackerId,
      defenderId: defenderId,
      attackerRoll: attackerRoll,
      defenderRoll: defenderRoll,
      attackerLoss: attackerLoss,
      defenderLoss: defenderLoss,
      committed: commitCount,
      conquered: conquered,
      neutralized: neutralized,
      winner: getWinner(state),
      fromProvince: fromProvince,
      toProvince: toProvince
    };
  }

  // End the active faction's turn, harvest yields, and advance the turn order.
  function endTurn(state) {
    var activeFaction = state.factions[state.activePlayerIndex];
    var owned = state.provinces.filter(function (province) {
      return province.ownerId === activeFaction.id;
    });

    var harvest = { food: 0, ore: 0, gold: 0 };
    owned.forEach(function (province) {
      harvest.food += (province.yield.food || 0) + (province.buildings.includes('granary') ? 2 : 0);
      harvest.ore += (province.yield.ore || 0) + (province.buildings.includes('foundry') ? 2 : 0);
      harvest.gold += province.yield.gold || 0;
    });

    activeFaction.resources.food += harvest.food;
    activeFaction.resources.ore += harvest.ore;
    activeFaction.resources.gold += harvest.gold;

    state.activePlayerIndex = (state.activePlayerIndex + 1) % state.factions.length;
    if (state.activePlayerIndex === 0) state.turn += 1;

    return {
      ok: true,
      factionId: activeFaction.id,
      harvest: harvest,
      turn: state.turn,
      activePlayerIndex: state.activePlayerIndex,
      winner: getWinner(state)
    };
  }

  global.VV = global.VV || {};
  global.VV.engine = {
    createLevel1Game: createLevel1Game,
    createSeededRandom: createSeededRandom,
    getProvince: getProvince,
    getFaction: getFaction,
    getWinner: getWinner,
    moveTroops: moveTroops,
    resolveBattle: resolveBattle,
    endTurn: endTurn
  };

})(typeof window !== 'undefined' ? window : globalThis);
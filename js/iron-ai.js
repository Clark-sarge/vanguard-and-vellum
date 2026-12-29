(function (global) {
  'use strict';

  function troops(p) {
    return p.units.infantry + p.units.archers + p.units.heavy;
  }

  function choose(s, engine, step = 0) {
    if (s.winner || step >= 8) return { type: 'end' };
    const defensive = s.active === 'sylvara';
    const opportunist = s.active === 'varkesh';
    const threshold = defensive ? 0.74 : opportunist ? 0.62 : 0.44;
    const byId = new Map(s.provinces.map(p => [p.id, p]));
    const owned = s.provinces.filter(p => p.ownerId === s.active);
    const needFoundry = owned.length >= 16 && owned.filter(p =>
      p.buildings.foundry || p.construction?.type === 'foundry').length < 4;

    // Distances strictly decrease on every reserve move, preventing shuttling.
    const front = owned.filter(p => p.neighbors.some(id => byId.get(id).ownerId !== s.active));
    const distance = new Map(front.map(p => [p.id, 0]));
    for (const p of front) {
      for (const id of p.neighbors) {
        const next = byId.get(id);
        if (next.ownerId === s.active && !distance.has(id)) {
          distance.set(id, distance.get(p.id) + 1);
          front.push(next);
        }
      }
    }

    let best = { type: 'end' };
    let score = 0;
    function offer(action, value) {
      if (value > score) {
        best = action;
        score = value;
      }
    }

    function consider(action, value) {
      if (value > score && engine.preview(s, action).ok) offer(action, value);
    }

    for (const p of owned) {
      const from = p.id;
      let danger = 0;
      for (const to of p.neighbors) {
        const target = byId.get(to);
        if (distance.get(to) < distance.get(from)) {
          const spare = troops(p) - (p.capital ? 3 : 1);
          for (const [kind, available] of Object.entries(p.units)) {
            const count = Math.min(available, spare);
            if (count > 0) consider({ type: 'move', from, to, kind, count }, 46 + count - troops(target));
          }
        }
        if (target.ownerId === s.active || !engine.visible(s, to, s.active)) continue;
        danger = Math.max(danger, troops(target) - troops(p));
        const attack = { type: 'attack', from, to };
        const result = engine.preview(s, attack);
        if (result.ok && result.odds >= threshold) {
          const prize = target.capital ? (opportunist ? 25 : 15) : 0;
          offer(attack, result.odds * 100 + prize);
        }
      }

      const border = distance.get(from) === 0;
      const need = (border ? 43 : 15) + Math.min(danger, 6) - troops(p);
      const preferred = defensive ? 'archers' : opportunist ? 'heavy' : 'infantry';
      for (const kind of ['infantry', 'archers', 'heavy']) {
        consider({ type: 'recruit', from, kind, count: 1 }, need + (kind === preferred ? 2 : 0));
      }

      if (!p.construction) {
        const economy = (defensive ? 71 : 37) - step * 12;
        const industry = opportunist && border ? 51 - step * 12 : economy;
        const builds = {
          barracks: border && s.active === 'karas' ? 47 - step * 12 : 0,
          granary: economy + (p.terrain === 'farm' ? 7 : 0),
          foundry: needFoundry && !p.buildings.foundry ? 90 : industry + (p.terrain === 'mine' ? 9 : 1),
          marketplace: economy - 1,
          fortress: danger && p.capital ? (defensive ? 95 : 48) : 0,
          watchtower: danger ? (defensive ? 80 : 35) : 0
        };
        for (const [kind, value] of Object.entries(builds)) {
          consider({ type: 'build', from, kind }, value - p.buildings[kind] * 5);
        }
      }
    }
    return best;
  }

  global.VV = global.VV || {};
  global.VV.ironAI = { choose };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.VV.ironAI;
})(typeof window !== 'undefined' ? window : globalThis);

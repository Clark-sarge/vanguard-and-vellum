(function (VV) {
  'use strict';
  const engine = VV.engine;

  // Enumerate both d6 rolls on disposable copies, never consuming live RNG.
  function forecast(state, source, target) {
    let captures = 0;
    for (let a = 0; a < 6; a++) {
      for (let d = 0; d < 6; d++) {
        const rolls = [(a + 0.5) / 6, (d + 0.5) / 6];
        const result = engine.resolveBattle(structuredClone(state), source.id, target.id,
          source.garrison - 1, () => rolls.shift());
        if (!result.ok) return null;
        if (result.conquered) captures++;
      }
    }
    return Math.round(captures * 100 / 36);
  }

  // Rebuild on trusted definitions: never render arbitrary markup from storage.
  function restore(raw) {
    const validCount = n => Number.isSafeInteger(n) && n >= 0;
    try {
      const saved = JSON.parse(raw);
      const fresh = engine.createLevel1Game({ seed: 1 });
      if (!saved || !validCount(saved.turn) || !saved.turn || saved.activePlayerIndex !== 0 ||
          saved.version !== fresh.version || saved.scenario !== fresh.scenario ||
          saved.factions.length !== fresh.factions.length || saved.provinces.length !== fresh.provinces.length) return null;
      fresh.turn = saved.turn;
      for (const [i, faction] of fresh.factions.entries()) {
        const data = saved.factions[i];
        if (data.id !== faction.id) return null;
        for (const key of Object.keys(faction.resources)) {
          if (!validCount(data.resources[key])) return null;
          faction.resources[key] = data.resources[key];
        }
      }
      for (const [i, province] of fresh.provinces.entries()) {
        const data = saved.provinces[i];
        if (data.id !== province.id || data.name !== province.name || !validCount(data.garrison) ||
            (data.garrison ? !engine.getFaction(fresh, data.ownerId) : data.ownerId !== null)) return null;
        province.ownerId = data.ownerId;
        province.garrison = data.garrison;
        if (data.buildings.includes('granary') && !province.buildings.includes('granary')) {
          province.buildings.push('granary');
        }
        if (JSON.stringify(data.buildings) !== JSON.stringify(province.buildings)) return null;
      }
      if (engine.getWinner(fresh) || !fresh.provinces.some(p => p.ownerId === fresh.factions[0].id)) return null;
      return fresh;
    } catch {
      return null;
    }
  }

  VV.level1 = { forecast, restore };
})(globalThis.VV);

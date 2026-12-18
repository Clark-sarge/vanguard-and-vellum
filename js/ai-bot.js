/**
 * Vanguard & Vellum — Built-in AI Agent (Heuristic / Rule-based)
 * Implements the VanguardAgent interface for headless and browser play.
 */

(function (global) {
  'use strict';

  function playAiTurn(state) {
    var aiFaction = state.factions.find(function (f) { return f.id === 'karas'; });
    if (!aiFaction) return null;

    var logs = [];

    // 1. Economic / Reinforce phase: reinforce lowest garrison border province
    var aiProvinces = state.provinces.filter(function (p) { return p.ownerId === aiFaction.id; });
    if (aiProvinces.length === 0) return { actions: [], logs: ['Karas has been vanquished!'] };

    // Find border provinces that have enemy or neutral neighbors
    var borderProvinces = aiProvinces.filter(function (p) {
      return p.neighbors.some(function (nid) {
        var neighbor = state.provinces.find(function (n) { return n.id === nid; });
        return neighbor && neighbor.ownerId !== aiFaction.id;
      });
    });

    // Reinforce if has food
    if (aiFaction.resources.food >= 5 && borderProvinces.length > 0) {
      // Pick province with lowest garrison
      borderProvinces.sort(function (a, b) { return a.garrison - b.garrison; });
      var targetP = borderProvinces[0];
      targetP.garrison += 2;
      aiFaction.resources.food -= 5;
      logs.push('🛡️ Karas drafted +2 battalions into ' + targetP.name + '.');
    }

    // 2. Attack phase: find an attack where Karas has favorable odds
    var attackOccurred = false;
    for (var i = 0; i < borderProvinces.length; i++) {
      var source = borderProvinces[i];
      if (source.garrison <= 2) continue;

      for (var j = 0; j < source.neighbors.length; j++) {
        var nid = source.neighbors[j];
        var dest = state.provinces.find(function (p) { return p.id === nid; });
        if (dest && dest.ownerId !== aiFaction.id) {
          // If source has more troops than destination, launch attack
          if (source.garrison > dest.garrison + 1) {
            var battle = global.VV.engine.resolveBattle(state, source.id, dest.id, source.garrison - 1);
            if (battle.ok) {
              attackOccurred = true;
              if (battle.conquered) {
                logs.push('⚔️ Karas Vanguard assaulted and captured ' + dest.name + ' from ' + source.name + '!');
              } else {
                logs.push('⚔️ Karas skirmished at ' + dest.name + ' (Karas lost ' + battle.attackerLoss + ', Defender lost ' + battle.defenderLoss + ').');
              }
              break;
            }
          }
        }
      }
      if (attackOccurred) break;
    }

    if (!attackOccurred) {
      logs.push('📜 Karas Vanguard fortified their positions and stockpiled provisions.');
    }

    return {
      ok: true,
      logs: logs
    };
  }

  global.VV = global.VV || {};
  global.VV.ai = {
    playAiTurn: playAiTurn
  };

})(typeof window !== 'undefined' ? window : globalThis);

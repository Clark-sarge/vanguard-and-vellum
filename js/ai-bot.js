/**
 * Vanguard & Vellum — Built-in AI Agent (Heuristic / Rule-based)
 * Implements the VanguardAgent interface for headless and browser play.
 */

(function (global) {
  'use strict';

  function provinceById(state, provinceId) {
    return state.provinces.find(function (province) { return province.id === provinceId; });
  }

  function factionName(state, factionId) {
    var faction = state.factions.find(function (item) { return item.id === factionId; });
    return faction ? faction.name : 'Independent forces';
  }

  function playAiTurn(state, factionId) {
    var activeFaction = state.factions[state.activePlayerIndex];
    var aiId = factionId || (activeFaction && activeFaction.id);
    var aiFaction = state.factions.find(function (faction) { return faction.id === aiId; });

    if (!aiFaction || aiFaction.isHuman) {
      return { ok: false, actions: [], logs: [] };
    }

    var actions = [];
    var logs = [];
    var aiProvinces = state.provinces.filter(function (province) {
      return province.ownerId === aiFaction.id;
    });

    if (aiProvinces.length === 0) {
      return {
        ok: true,
        actions: [],
        logs: [aiFaction.name + ' has been vanquished!']
      };
    }

    // 1. Reinforce the weakest border province.
    var borderProvinces = aiProvinces.filter(function (province) {
      return province.neighbors.some(function (neighborId) {
        var neighbor = provinceById(state, neighborId);
        return neighbor && neighbor.ownerId !== aiFaction.id;
      });
    });

    if (aiFaction.resources.food >= 5 && borderProvinces.length > 0) {
      borderProvinces.sort(function (a, b) { return a.garrison - b.garrison; });
      var reinforceTarget = borderProvinces[0];
      reinforceTarget.garrison += 2;
      aiFaction.resources.food -= 5;
      var reinforceMessage = '🛡️ ' + aiFaction.name + ' drafted +2 battalions into ' +
        reinforceTarget.name + '.';
      logs.push(reinforceMessage);
      actions.push({
        type: 'reinforce',
        factionId: aiFaction.id,
        provinceId: reinforceTarget.id,
        amount: 2,
        message: reinforceMessage
      });
    }

    // 2. Launch one favorable assault against any neighboring realm.
    var attackOccurred = false;
    for (var i = 0; i < borderProvinces.length; i++) {
      var source = borderProvinces[i];
      if (source.garrison <= 2) continue;

      for (var j = 0; j < source.neighbors.length; j++) {
        var destination = provinceById(state, source.neighbors[j]);
        if (!destination || destination.ownerId === aiFaction.id) continue;

        if (source.garrison > destination.garrison + 1) {
          var defenderId = destination.ownerId;
          var defenderName = factionName(state, defenderId);
          var battle = global.VV.engine.resolveBattle(
            state,
            source.id,
            destination.id,
            source.garrison - 1
          );

          if (battle.ok) {
            attackOccurred = true;
            var message;
            if (battle.conquered) {
              message = '⚔️ ' + aiFaction.name + ' assaulted ' + destination.name +
                ' and captured it from ' + defenderName + '!';
            } else if (battle.neutralized) {
              message = '💥 ' + aiFaction.name + ' and ' + defenderName +
                ' destroyed each other at ' + destination.name + '. It is now neutral.';
            } else {
              message = '⚔️ ' + aiFaction.name + ' skirmished at ' + destination.name +
                ' (' + aiFaction.name + ' lost ' + battle.attackerLoss +
                ', ' + defenderName + ' lost ' + battle.defenderLoss + ').';
            }

            logs.push(message);
            actions.push({
              type: 'battle',
              factionId: aiFaction.id,
              defenderId: defenderId,
              fromId: source.id,
              toId: destination.id,
              conquered: battle.conquered,
              neutralized: battle.neutralized,
              attackerLoss: battle.attackerLoss,
              defenderLoss: battle.defenderLoss,
              message: message
            });
            break;
          }
        }
      }
      if (attackOccurred) break;
    }

    if (!attackOccurred) {
      var fortifyMessage = '📜 ' + aiFaction.name +
        ' fortified its positions and stockpiled provisions.';
      logs.push(fortifyMessage);
      actions.push({
        type: 'status',
        factionId: aiFaction.id,
        message: fortifyMessage
      });
    }

    return {
      ok: true,
      actions: actions,
      logs: logs
    };
  }

  global.VV = global.VV || {};
  global.VV.ai = {
    playAiTurn: playAiTurn
  };

})(typeof window !== 'undefined' ? window : globalThis);

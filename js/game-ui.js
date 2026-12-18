/**
 * Vanguard & Vellum — Level 1 Game UI Controller
 * Bridges the headless engine state with SVG rendering and interactive DOM elements.
 */

(function (global) {
  'use strict';

  var engine = global.VV.engine;
  var ai = global.VV.ai;

  var state = engine.createLevel1Game();
  var selectedProvinceId = null;
  var targetProvinceId = null;

  // DOM Elements
  var els = {
    turnNum: document.getElementById('turn-num'),
    phaseBadge: document.getElementById('phase-badge'),
    resFood: document.getElementById('res-food'),
    resOre: document.getElementById('res-ore'),
    resGold: document.getElementById('res-gold'),
    provinceDetails: document.getElementById('province-details'),
    provinceActions: document.getElementById('province-actions'),
    btnReinforce: document.getElementById('btn-reinforce'),
    btnBuildGranary: document.getElementById('btn-build-granary'),
    btnAttack: document.getElementById('btn-attack'),
    btnEndTurn: document.getElementById('btn-end-turn'),
    combatLog: document.getElementById('combat-log'),
    mapEdges: document.getElementById('map-edges'),
    mapProvinces: document.getElementById('map-provinces')
  };

  function log(msg, type) {
    if (!els.combatLog) return;
    var div = document.createElement('div');
    div.className = 'log-entry ' + (type || '');
    div.textContent = msg;
    els.combatLog.prepend(div);
  }

  function updateHeaderResources() {
    var human = state.factions[0];
    if (els.resFood) els.resFood.textContent = human.resources.food;
    if (els.resOre) els.resOre.textContent = human.resources.ore;
    if (els.resGold) els.resGold.textContent = human.resources.gold;
    if (els.turnNum) els.turnNum.textContent = state.turn;
  }

  function renderMap() {
    if (!els.mapEdges || !els.mapProvinces) return;

    // Render edges
    var edgeHtml = '';
    var renderedEdges = {};
    state.provinces.forEach(function (p) {
      p.neighbors.forEach(function (nid) {
        var edgeKey = [p.id, nid].sort().join('-');
        if (renderedEdges[edgeKey]) return;
        renderedEdges[edgeKey] = true;

        var target = state.provinces.find(function (t) { return t.id === nid; });
        if (target) {
          edgeHtml += '<line x1="' + p.x + '" y1="' + p.y + '" x2="' + target.x + '" y2="' + target.y + '"/>';
        }
      });
    });
    els.mapEdges.innerHTML = edgeHtml;

    // Render provinces (Hex-like nodes)
    var provHtml = '';
    state.provinces.forEach(function (p) {
      var isSelected = (p.id === selectedProvinceId);
      var isTarget = (p.id === targetProvinceId);

      var fill = '#211b14';
      var stroke = '#68522c';

      if (p.ownerId === 'valoria') {
        fill = '#102a45';
        stroke = '#38bdf8';
      } else if (p.ownerId === 'karas') {
        fill = '#4a151b';
        stroke = '#f87171';
      }

      var cls = 'province-shape ' + (isSelected ? 'selected ' : '') + (isTarget ? 'target ' : '');

      provHtml += '<g class="' + cls + '" data-id="' + p.id + '" transform="translate(' + (p.x - 50) + ',' + (p.y - 45) + ')">';
      // Hex polygon
      provHtml += '<polygon points="50,0 95,22 95,68 50,90 5,68 5,22" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5"/>';
      // Province Name
      provHtml += '<text x="50" y="38" text-anchor="middle" fill="#f8fafc" font-family="Cinzel" font-size="11" font-weight="700">' + p.name + '</text>';
      // Garrison badge
      provHtml += '<rect x="32" y="48" width="36" height="22" rx="11" fill="rgba(0,0,0,0.65)" stroke="' + stroke + '" stroke-width="1"/>';
      provHtml += '<text x="50" y="64" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">' + p.garrison + ' ⚔️</text>';
      provHtml += '</g>';
    });

    els.mapProvinces.innerHTML = provHtml;

    // Re-attach click listeners
    var shapes = els.mapProvinces.querySelectorAll('.province-shape');
    shapes.forEach(function (shape) {
      shape.addEventListener('click', function () {
        var pid = this.getAttribute('data-id');
        handleProvinceClick(pid);
      });
    });
  }

  function handleProvinceClick(pid) {
    var clicked = state.provinces.find(function (p) { return p.id === pid; });
    if (!clicked) return;

    if (!selectedProvinceId) {
      selectedProvinceId = pid;
      targetProvinceId = null;
    } else {
      var source = state.provinces.find(function (p) { return p.id === selectedProvinceId; });
      if (source.ownerId === 'valoria' && source.neighbors.includes(pid) && clicked.ownerId !== 'valoria') {
        targetProvinceId = pid;
      } else {
        selectedProvinceId = pid;
        targetProvinceId = null;
      }
    }

    renderMap();
    updateProvincePanel();
  }

  function updateProvincePanel() {
    if (!selectedProvinceId) {
      els.provinceDetails.innerHTML = '<p style="color: var(--vellum-muted);">Select a province on the map to inspect garrison, economy, and command options.</p>';
      els.provinceActions.style.display = 'none';
      return;
    }

    var p = state.provinces.find(function (item) { return item.id === selectedProvinceId; });
    var ownerName = p.ownerId === 'valoria' ? 'Valorian League (You)' : (p.ownerId === 'karas' ? 'Karas Imperium' : 'Independent / Neutral');
    var ownerColor = p.ownerId === 'valoria' ? '#38bdf8' : (p.ownerId === 'karas' ? '#f87171' : '#a89a85');

    var html = '<div class="meta-row"><span>Province</span><span>' + p.name + (p.isCapital ? ' 👑 (Capital)' : '') + '</span></div>';
    html += '<div class="meta-row"><span>Control</span><span style="color:' + ownerColor + ';">' + ownerName + '</span></div>';
    html += '<div class="meta-row"><span>Garrison</span><span>' + p.garrison + ' Battalions</span></div>';
    html += '<div class="meta-row"><span>Turn Yield</span><span>+' + p.yield.food + ' 🌾, +' + p.yield.ore + ' ⛏️, +' + p.yield.gold + ' 🪙</span></div>';
    html += '<div class="meta-row"><span>Infrastructure</span><span>' + (p.buildings.length > 0 ? p.buildings.join(', ') : 'None') + '</span></div>';

    els.provinceDetails.innerHTML = html;
    els.provinceActions.style.display = 'flex';

    var isPlayerOwned = (p.ownerId === 'valoria');
    els.btnReinforce.style.display = isPlayerOwned ? 'block' : 'none';
    els.btnBuildGranary.style.display = isPlayerOwned ? 'block' : 'none';

    if (targetProvinceId) {
      var targetP = state.provinces.find(function (item) { return item.id === targetProvinceId; });
      els.btnAttack.style.display = 'block';
      els.btnAttack.textContent = '⚔️ Assault ' + targetP.name + ' from ' + p.name + ' (' + (p.garrison - 1) + ' troops)';
    } else {
      els.btnAttack.style.display = 'none';
    }
  }

  // Event: Recruit / Reinforce
  if (els.btnReinforce) {
    els.btnReinforce.addEventListener('click', function () {
      var p = state.provinces.find(function (item) { return item.id === selectedProvinceId; });
      var human = state.factions[0];
      if (human.resources.food < 5) {
        alert('Insufficient Food! You need 5 Food to recruit a battalion.');
        return;
      }
      human.resources.food -= 5;
      p.garrison += 1;
      log('🛡️ Valorian League drafted +1 battalion to ' + p.name + '.', 'player');
      updateHeaderResources();
      renderMap();
      updateProvincePanel();
    });
  }

  // Event: Build Granary
  if (els.btnBuildGranary) {
    els.btnBuildGranary.addEventListener('click', function () {
      var p = state.provinces.find(function (item) { return item.id === selectedProvinceId; });
      var human = state.factions[0];
      if (p.buildings.includes('granary')) {
        alert('This province already has a Granary.');
        return;
      }
      if (human.resources.gold < 15) {
        alert('Insufficient Gold! You need 15 Gold to construct a Granary.');
        return;
      }
      human.resources.gold -= 15;
      p.buildings.push('granary');
      log('🌾 Constructed Granary in ' + p.name + ' (+2 Food/turn).', 'player');
      updateHeaderResources();
      updateProvincePanel();
    });
  }

  // Event: Attack
  if (els.btnAttack) {
    els.btnAttack.addEventListener('click', function () {
      if (!selectedProvinceId || !targetProvinceId) return;
      var fromP = state.provinces.find(function (item) { return item.id === selectedProvinceId; });
      var toP = state.provinces.find(function (item) { return item.id === targetProvinceId; });

      var battle = engine.resolveBattle(state, selectedProvinceId, targetProvinceId, fromP.garrison - 1);
      if (!battle.ok) {
        alert(battle.error);
        return;
      }

      if (battle.conquered) {
        log('🚩 VICTORY: Valoria stormed and captured ' + toP.name + '! (Attacker lost ' + battle.attackerLoss + ', Defender wiped out)', 'conquest');
        targetProvinceId = null;
      } else {
        log('⚔️ Assault on ' + toP.name + ' repelled! (Valoria lost ' + battle.attackerLoss + ', Defender lost ' + battle.defenderLoss + ')', 'player');
      }

      renderMap();
      updateProvincePanel();
    });
  }

  // Event: End Turn / AI Turn
  if (els.btnEndTurn) {
    els.btnEndTurn.addEventListener('click', function () {
      // 1. End player turn
      engine.endTurn(state);
      log('⌛ Valorian League completed Turn ' + (state.turn - 1) + '. Economic harvest gathered.', 'player');

      // 2. Run AI Agent Turn
      var aiRes = ai.playAiTurn(state);
      if (aiRes && aiRes.logs) {
        aiRes.logs.forEach(function (msg) {
          log(msg, 'ai');
        });
      }

      // 3. End AI turn back to player
      var turnRes = engine.endTurn(state);
      if (turnRes.winner === 'valoria') {
        alert('🏆 Total Victory! You have unified the Fertile Basin!');
        log('🏆 Victory achieved! Karas forces have surrendered.', 'conquest');
      } else if (turnRes.winner === 'karas') {
        alert('💀 Defeat! The Karas Imperium has conquered your lands.');
      }

      updateHeaderResources();
      renderMap();
      updateProvincePanel();
    });
  }

  // Initial Boot
  updateHeaderResources();
  renderMap();
  updateProvincePanel();

})(typeof window !== 'undefined' ? window : globalThis);

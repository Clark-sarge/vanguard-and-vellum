/**
 * Vanguard & Vellum — Level 1 Game UI Controller
 * Bridges the headless engine state with SVG rendering and interactive DOM elements.
 */

(function (global) {
  'use strict';

  var engine = global.VV.engine;
  var ai = global.VV.ai;
  var audio = global.VV.audio;
  var HUMAN_ID = 'valoria';

  var state = engine.createLevel1Game();
  var selectedProvinceId = null;
  var targetProvinceId = null;
  var moveMode = false;
  var moveTargetId = null;
  var isAnimating = false;
  var gameOver = false;

  var els = {
    turnNum: document.getElementById('turn-num'),
    phaseBadge: document.getElementById('phase-badge'),
    resFood: document.getElementById('res-food'),
    resOre: document.getElementById('res-ore'),
    resGold: document.getElementById('res-gold'),
    humanFactionName: document.getElementById('human-faction-name'),
    factionCount: document.getElementById('faction-count'),
    factionStandings: document.getElementById('faction-standings'),
    provinceDetails: document.getElementById('province-details'),
    provinceActions: document.getElementById('province-actions'),
    btnReinforce: document.getElementById('btn-reinforce'),
    btnBuildGranary: document.getElementById('btn-build-granary'),
    btnMove: document.getElementById('btn-move'),
    btnAttack: document.getElementById('btn-attack'),
    btnEndTurn: document.getElementById('btn-end-turn'),
    btnNewGame: document.getElementById('btn-new-game'),
    btnSound: document.getElementById('btn-sound'),
    moveControls: document.getElementById('move-controls'),
    moveHelp: document.getElementById('move-help'),
    moveCount: document.getElementById('move-count'),
    btnConfirmMove: document.getElementById('btn-confirm-move'),
    btnCancelMove: document.getElementById('btn-cancel-move'),
    combatLog: document.getElementById('combat-log'),
    mapEdges: document.getElementById('map-edges'),
    mapProvinces: document.getElementById('map-provinces'),
    mapEffects: document.getElementById('map-effects'),
    mapContainer: document.getElementById('map-container')
  };

  function getProvince(provinceId) {
    return state.provinces.find(function (province) { return province.id === provinceId; });
  }

  function getFaction(factionId) {
    return state.factions.find(function (faction) { return faction.id === factionId; });
  }

  function humanFaction() {
    return getFaction(HUMAN_ID);
  }

  function log(message, type) {
    if (!els.combatLog) return;
    var div = document.createElement('div');
    div.className = 'log-entry ' + (type || '');
    div.textContent = message;
    els.combatLog.prepend(div);
  }

  function buildingLabel(building) {
    var labels = {
      granary: '🌾 Granary',
      foundry: '🏭 Foundry',
      barracks: '🛡️ Barracks',
      fortress: '🏰 Fortress'
    };
    return labels[building] || building;
  }

  function buildingIcons(buildings) {
    var supported = buildings.filter(function (building) {
      return ['granary', 'foundry', 'barracks', 'fortress'].includes(building);
    });
    var iconWidth = 21;
    var startX = 62 - ((supported.length * iconWidth) / 2);

    return supported.map(function (building, index) {
      return '<use href="#icon-' + building + '" class="building-icon ' + building + '" ' +
        'x="' + (startX + index * iconWidth) + '" y="50" width="19" height="19">' +
        '<title>' + buildingLabel(building) + '</title></use>';
    }).join('');
  }

  function provinceNameLines(name) {
    if (name.length <= 14) return [name];
    var words = name.split(' ');
    if (words.length < 2) return [name];

    var bestIndex = 1;
    var bestDifference = Infinity;
    for (var i = 1; i < words.length; i++) {
      var first = words.slice(0, i).join(' ');
      var second = words.slice(i).join(' ');
      var difference = Math.abs(first.length - second.length);
      if (difference < bestDifference) {
        bestDifference = difference;
        bestIndex = i;
      }
    }
    return [words.slice(0, bestIndex).join(' '), words.slice(bestIndex).join(' ')];
  }

  function provinceNameMarkup(name) {
    var lines = provinceNameLines(name);
    if (lines.length === 1) {
      return '<text x="62" y="35" text-anchor="middle" class="province-name">' + name + '</text>';
    }
    return '<text x="62" y="27" text-anchor="middle" class="province-name">' + lines[0] + '</text>' +
      '<text x="62" y="43" text-anchor="middle" class="province-name">' + lines[1] + '</text>';
  }

  function updateHeaderResources() {
    var human = humanFaction();
    if (els.resFood) els.resFood.textContent = human.resources.food;
    if (els.resOre) els.resOre.textContent = human.resources.ore;
    if (els.resGold) els.resGold.textContent = human.resources.gold;
    if (els.turnNum) els.turnNum.textContent = state.turn;
    if (els.humanFactionName) els.humanFactionName.textContent = human.name;

    if (els.phaseBadge) {
      if (gameOver) {
        els.phaseBadge.textContent = 'Campaign Complete';
      } else if (isAnimating) {
        els.phaseBadge.textContent = 'Resolving Orders';
      } else if (state.activePlayerIndex === 0) {
        els.phaseBadge.textContent = 'Your Command';
      } else {
        els.phaseBadge.textContent = 'Rival Turns';
      }
    }
  }

  function renderStandings() {
    if (els.factionCount) els.factionCount.textContent = state.factions.length + ' Factions';
    if (!els.factionStandings) return;

    els.factionStandings.innerHTML = state.factions.map(function (faction) {
      var owned = state.provinces.filter(function (province) {
        return province.ownerId === faction.id;
      });
      var troops = owned.reduce(function (sum, province) {
        return sum + province.garrison;
      }, 0);

      return '<div class="standing-row' + (faction.isHuman ? ' human' : '') + '">' +
        '<span class="faction-dot" style="background:' + faction.color + ';"></span>' +
        '<span class="standing-name">' + faction.name + (faction.isHuman ? ' (You)' : '') + '</span>' +
        '<span class="standing-stats">' + owned.length + ' ⬡ · ' + troops + ' ⚔</span>' +
        '</div>';
    }).join('');
  }

  function renderMap() {
    if (!els.mapEdges || !els.mapProvinces) return;

    var edgeHtml = '';
    var renderedEdges = {};
    state.provinces.forEach(function (province) {
      province.neighbors.forEach(function (neighborId) {
        var edgeKey = [province.id, neighborId].sort().join('-');
        if (renderedEdges[edgeKey]) return;
        renderedEdges[edgeKey] = true;

        var target = getProvince(neighborId);
        if (target) {
          edgeHtml += '<line class="road-base" x1="' + province.x + '" y1="' + province.y +
            '" x2="' + target.x + '" y2="' + target.y + '"/>' +
            '<line class="road-track" x1="' + province.x + '" y1="' + province.y +
            '" x2="' + target.x + '" y2="' + target.y + '"/>';
        }
      });
    });
    els.mapEdges.innerHTML = edgeHtml;

    var selected = getProvince(selectedProvinceId);
    var provinceHtml = '';

    state.provinces.forEach(function (province) {
      var owner = getFaction(province.ownerId);
      var fill = owner ? owner.mapFill : '#211b14';
      var stroke = owner ? owner.strokeColor : '#68522c';
      var isSelected = province.id === selectedProvinceId;
      var isTarget = province.id === targetProvinceId;
      var isMoveTarget = Boolean(
        moveMode && selected && selected.ownerId === HUMAN_ID &&
        province.ownerId === HUMAN_ID && province.id !== selected.id &&
        selected.neighbors.includes(province.id)
      );

      var classes = 'province-shape' +
        (isSelected ? ' selected' : '') +
        (isTarget ? ' target' : '') +
        (isMoveTarget ? ' move-target' : '');
      var ownerName = owner ? owner.name : 'Independent';
      var label = province.name + ', ' + ownerName + ', ' + province.garrison + ' battalions';

      provinceHtml += '<g class="' + classes + '" data-id="' + province.id +
        '" transform="translate(' + (province.x - 62) + ',' + (province.y - 72) + ')"' +
        ' tabindex="0" role="button" aria-label="' + label + '">';
      provinceHtml += '<title>' + label + '</title>';
      provinceHtml += '<polygon class="hex-base" points="62,0 124,36 124,108 62,144 0,108 0,36" ' +
        'fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5"/>';
      provinceHtml += '<polygon class="hex-inner" points="62,7 117,39 117,105 62,137 7,105 7,39"/>';
      if (province.isCapital) {
        provinceHtml += '<text x="103" y="23" class="capital-icon" aria-label="Capital">♛</text>';
      }
      provinceHtml += provinceNameMarkup(province.name);
      provinceHtml += buildingIcons(province.buildings);
      provinceHtml += '<rect class="garrison-badge" x="29" y="85" width="66" height="31" rx="15.5"/>';
      provinceHtml += '<use href="#icon-battalion" class="battalion-icon" x="37" y="91" width="18" height="18"/>';
      provinceHtml += '<text x="72" y="107" text-anchor="middle" class="garrison-text">' +
        province.garrison + '</text>';
      provinceHtml += '</g>';
    });

    els.mapProvinces.innerHTML = provinceHtml;

    els.mapProvinces.querySelectorAll('.province-shape').forEach(function (shape) {
      shape.addEventListener('click', function () {
        handleProvinceClick(this.getAttribute('data-id'));
      });
      shape.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleProvinceClick(this.getAttribute('data-id'));
        }
      });
    });
  }

  function resetMoveOrders() {
    moveMode = false;
    moveTargetId = null;
    if (els.moveCount) els.moveCount.value = '1';
  }

  function handleProvinceClick(provinceId) {
    if (isAnimating || gameOver) return;
    var clicked = getProvince(provinceId);
    if (!clicked) return;

    if (moveMode) {
      var moveSource = getProvince(selectedProvinceId);
      if (
        moveSource && moveSource.ownerId === HUMAN_ID &&
        clicked.ownerId === HUMAN_ID && clicked.id !== moveSource.id &&
        moveSource.neighbors.includes(clicked.id)
      ) {
        moveTargetId = clicked.id;
        moveMode = false;
        if (els.moveCount) {
          els.moveCount.max = String(Math.max(1, moveSource.garrison - 1));
          els.moveCount.value = '1';
        }
        log('➜ Moving battalions from ' + moveSource.name + ' to ' + clicked.name +
          '. Choose how many to move.', 'player');
      } else {
        log('Choose one of the highlighted friendly provinces adjacent to ' +
          (moveSource ? moveSource.name : 'your selected province') + '.', 'player');
      }
      renderMap();
      updateProvincePanel();
      return;
    }

    if (moveTargetId) resetMoveOrders();

    if (!selectedProvinceId) {
      selectedProvinceId = provinceId;
      targetProvinceId = null;
    } else {
      var source = getProvince(selectedProvinceId);
      if (
        source && source.ownerId === HUMAN_ID && source.neighbors.includes(provinceId) &&
        clicked.ownerId !== HUMAN_ID
      ) {
        targetProvinceId = provinceId;
      } else {
        selectedProvinceId = provinceId;
        targetProvinceId = null;
      }
    }

    renderMap();
    updateProvincePanel();
  }

  function updateProvincePanel() {
    if (!selectedProvinceId) {
      els.provinceDetails.innerHTML = '<p class="muted-copy">Select a province on the map to inspect garrison, economy, and command options.</p>';
      els.provinceActions.style.display = 'none';
      return;
    }

    var province = getProvince(selectedProvinceId);
    if (!province) return;

    var owner = getFaction(province.ownerId);
    var ownerName = owner ? owner.name + (owner.isHuman ? ' (You)' : '') : 'Independent / Neutral';
    var ownerColor = owner ? owner.color : '#a89a85';
    var isPlayerOwned = province.ownerId === HUMAN_ID;
    var canCommand = isPlayerOwned && state.activePlayerIndex === 0 && !gameOver;

    var html = '<div class="meta-row"><span>Province</span><span>' + province.name +
      (province.isCapital ? ' ♛ (Capital)' : '') + '</span></div>';
    html += '<div class="meta-row"><span>Control</span><span style="color:' + ownerColor + ';";>' +
      ownerName + '</span></div>';
    html += '<div class="meta-row"><span>Garrison</span><span>' + province.garrison + ' Battalions</span></div>';
    html += '<div class="meta-row"><span>Turn Yield</span><span>+' + province.yield.food + ' 🌾, +' +
      province.yield.ore + ' ⛏️, +' + province.yield.gold + ' 🪙</span></div>';
    html += '<div class="meta-row"><span>Infrastructure</span><span>' +
      (province.buildings.length ? province.buildings.map(buildingLabel).join(', ') : 'None') +
      '</span></div>';

    els.provinceDetails.innerHTML = html;
    els.provinceActions.style.display = 'flex';

    els.btnReinforce.style.display = canCommand ? 'block' : 'none';
    els.btnBuildGranary.style.display = canCommand ? 'block' : 'none';
    els.btnMove.style.display = canCommand && province.garrison > 1 ? 'block' : 'none';
    els.btnReinforce.disabled = isAnimating;
    els.btnBuildGranary.disabled = isAnimating;
    els.btnMove.disabled = isAnimating;
    els.btnMove.textContent = moveMode
      ? '✕ Cancel Move Orders'
      : '➜ Move Troops to Friendly Province';

    if (moveMode) {
      els.moveHelp.style.display = 'block';
      els.moveHelp.textContent = 'Select a highlighted friendly province adjacent to ' + province.name + '.';
    } else {
      els.moveHelp.style.display = 'none';
    }

    if (moveTargetId && canCommand) {
      var moveTarget = getProvince(moveTargetId);
      els.moveControls.style.display = 'block';
      els.moveCount.max = String(Math.max(1, province.garrison - 1));
      if (Number(els.moveCount.value) > province.garrison - 1) {
        els.moveCount.value = String(province.garrison - 1);
      }
      els.btnConfirmMove.textContent = 'Move to ' + moveTarget.name + ' →';
      els.btnConfirmMove.disabled = isAnimating;
      els.btnCancelMove.disabled = isAnimating;
    } else {
      els.moveControls.style.display = 'none';
    }

    if (targetProvinceId && canCommand && province.garrison > 1) {
      var targetProvince = getProvince(targetProvinceId);
      els.btnAttack.style.display = 'block';
      els.btnAttack.textContent = '⚔️ Assault ' + targetProvince.name + ' from ' +
        province.name + ' (' + (province.garrison - 1) + ' troops)';
      els.btnAttack.disabled = isAnimating;
    } else {
      els.btnAttack.style.display = 'none';
    }
  }

  function updateAll() {
    updateHeaderResources();
    renderStandings();
    renderMap();
    updateProvincePanel();
    if (els.btnEndTurn) els.btnEndTurn.disabled = isAnimating || gameOver;
    if (els.btnNewGame) els.btnNewGame.disabled = isAnimating;
  }

  function setInteractionLock(locked) {
    isAnimating = locked;
    if (els.mapContainer) els.mapContainer.classList.toggle('is-locked', locked);
    if (els.btnEndTurn) els.btnEndTurn.disabled = locked || gameOver;
    if (els.btnNewGame) els.btnNewGame.disabled = locked;
    updateHeaderResources();
    updateProvincePanel();
  }

  function animateAssault(fromId, toId, color) {
    return new Promise(function (resolve) {
      var from = getProvince(fromId);
      var to = getProvince(toId);
      if (!from || !to || !els.mapEffects) {
        resolve();
        return;
      }

      if (audio) audio.playAssault();

      var reducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var duration = reducedMotion ? 120 : 720;
      var svgNS = 'http://www.w3.org/2000/svg';
      var group = document.createElementNS(svgNS, 'g');
      group.setAttribute('class', 'assault-effect');
      group.setAttribute('pointer-events', 'none');

      var controlX = (from.x + to.x) / 2;
      var controlY = Math.min(from.y, to.y) - 90;
      var path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', 'M ' + from.x + ' ' + from.y + ' Q ' + controlX + ' ' +
        controlY + ' ' + to.x + ' ' + to.y);
      path.setAttribute('class', 'assault-path');
      group.appendChild(path);

      var tokens = [];
      for (var i = 0; i < 3; i++) {
        var token = document.createElementNS(svgNS, 'g');
        token.setAttribute('class', 'assault-token');
        token.style.color = color || '#f0d28a';
        var use = document.createElementNS(svgNS, 'use');
        use.setAttribute('href', '#icon-battalion');
        use.setAttribute('x', '-11');
        use.setAttribute('y', '-11');
        use.setAttribute('width', '22');
        use.setAttribute('height', '22');
        token.appendChild(use);
        group.appendChild(token);
        tokens.push(token);
      }

      var impact = document.createElementNS(svgNS, 'circle');
      impact.setAttribute('class', 'impact-ring');
      impact.setAttribute('cx', to.x);
      impact.setAttribute('cy', to.y);
      impact.setAttribute('r', '0');
      impact.setAttribute('opacity', '0');
      group.appendChild(impact);
      els.mapEffects.appendChild(group);

      // Web Animations keeps the visual sequence smooth; the timeout is a
      // fallback so a backgrounded tab can never leave the game input-locked.
      tokens.forEach(function (item, index) {
        var frames = [];
        for (var step = 0; step <= 18; step++) {
          var progress = step / 18;
          var eased = progress * progress * (3 - 2 * progress);
          var inverse = 1 - eased;
          var x = inverse * inverse * from.x + 2 * inverse * eased * controlX + eased * eased * to.x;
          var y = inverse * inverse * from.y + 2 * inverse * eased * controlY + eased * eased * to.y;
          frames.push({
            transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + (-18 + eased * 36) + 'deg)',
            opacity: progress === 0 || progress === 1 ? 0 : 1
          });
        }

        if (typeof item.animate === 'function') {
          item.animate(frames, {
            duration: duration,
            delay: index * 70,
            easing: 'linear',
            fill: 'both'
          });
        }
      });

      impact.setAttribute('r', '34');
      impact.style.transformBox = 'fill-box';
      impact.style.transformOrigin = 'center';
      if (typeof impact.animate === 'function') {
        impact.animate([
          { transform: 'scale(0.1)', opacity: 0 },
          { opacity: 0.85, offset: 0.12 },
          { transform: 'scale(1.7)', opacity: 0 }
        ], {
          duration: 320,
          delay: duration * 0.72,
          easing: 'ease-out',
          fill: 'both'
        });
      }

      global.setTimeout(function () {
        group.remove();
        resolve();
      }, duration + 420);
    });
  }

  function concludeCampaign(winnerId) {
    gameOver = true;
    if (winnerId === HUMAN_ID) {
      log('🏆 Total Victory! The Valorian League controls the entire Fertile Basin.', 'conquest');
      global.alert('🏆 Total Victory! You have unified the Fertile Basin!');
    } else {
      var winner = getFaction(winnerId);
      var winnerName = winner ? winner.name : 'A rival realm';
      log('💀 Defeat. ' + winnerName + ' has conquered the Fertile Basin.', 'ai');
      global.alert('💀 Defeat! ' + winnerName + ' has conquered the Fertile Basin.');
    }
  }

  function concludeHumanDefeat() {
    gameOver = true;
    log('💀 Defeat. The last Valorian province has fallen.', 'ai');
    global.alert('💀 Defeat! The last Valorian province has fallen.');
  }

  function updateSoundButton() {
    if (!els.btnSound || !audio) return;
    var muted = audio.isMuted();
    els.btnSound.textContent = muted ? '🔇 Sound Off' : '🔊 Sound On';
    els.btnSound.setAttribute('aria-pressed', String(!muted));
    els.btnSound.title = muted ? 'Enable assault sound effects' : 'Mute assault sound effects';
  }

  // Event: Recruit / Reinforce
  if (els.btnReinforce) {
    els.btnReinforce.addEventListener('click', function () {
      var province = getProvince(selectedProvinceId);
      var human = humanFaction();
      if (!province || province.ownerId !== HUMAN_ID) return;
      if (human.resources.food < 5) {
        global.alert('Insufficient Food! You need 5 Food to recruit a battalion.');
        return;
      }
      human.resources.food -= 5;
      province.garrison += 1;
      log('🛡️ Valorian League drafted +1 battalion to ' + province.name + '.', 'player');
      updateAll();
    });
  }

  // Event: Build Granary
  if (els.btnBuildGranary) {
    els.btnBuildGranary.addEventListener('click', function () {
      var province = getProvince(selectedProvinceId);
      var human = humanFaction();
      if (!province || province.ownerId !== HUMAN_ID) return;
      if (province.buildings.includes('granary')) {
        global.alert('This province already has a Granary.');
        return;
      }
      if (human.resources.gold < 15) {
        global.alert('Insufficient Gold! You need 15 Gold to construct a Granary.');
        return;
      }
      human.resources.gold -= 15;
      province.buildings.push('granary');
      log('🌾 Constructed Granary in ' + province.name + ' (+2 Food/turn).', 'player');
      updateAll();
    });
  }

  // Event: Friendly troop movement
  if (els.btnMove) {
    els.btnMove.addEventListener('click', function () {
      if (isAnimating || gameOver) return;
      var province = getProvince(selectedProvinceId);
      if (!province || province.ownerId !== HUMAN_ID) return;

      if (moveMode) {
        resetMoveOrders();
      } else {
        moveMode = true;
        moveTargetId = null;
        targetProvinceId = null;
        log('➜ Select a highlighted friendly province adjacent to ' + province.name + '.', 'player');
      }
      renderMap();
      updateProvincePanel();
    });
  }

  if (els.btnConfirmMove) {
    els.btnConfirmMove.addEventListener('click', function () {
      if (isAnimating || !selectedProvinceId || !moveTargetId) return;
      var result = engine.moveTroops(
        state,
        selectedProvinceId,
        moveTargetId,
        Number(els.moveCount.value),
        HUMAN_ID
      );

      if (!result.ok) {
        global.alert(result.error);
        return;
      }

      log('➜ Moved ' + result.count + ' battalion' + (result.count === 1 ? '' : 's') +
        ' from ' + result.fromProvince.name + ' to ' + result.toProvince.name + '.', 'player');
      resetMoveOrders();
      updateAll();
    });
  }

  if (els.btnCancelMove) {
    els.btnCancelMove.addEventListener('click', function () {
      resetMoveOrders();
      renderMap();
      updateProvincePanel();
    });
  }

  if (els.moveCount) {
    els.moveCount.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && els.btnConfirmMove) els.btnConfirmMove.click();
    });
  }

  // Event: Animated assault
  if (els.btnAttack) {
    els.btnAttack.addEventListener('click', async function () {
      if (isAnimating || !selectedProvinceId || !targetProvinceId) return;
      var fromProvince = getProvince(selectedProvinceId);
      var toProvince = getProvince(targetProvinceId);
      if (!fromProvince || !toProvince) return;

      var fromId = fromProvince.id;
      var toId = toProvince.id;
      if (
        fromProvince.ownerId !== HUMAN_ID ||
        !fromProvince.neighbors.includes(toId) ||
        toProvince.ownerId === HUMAN_ID
      ) {
        return;
      }
      if (fromProvince.garrison <= 1) {
        global.alert('You must leave at least 1 battalion behind to hold ' + fromProvince.name + '.');
        return;
      }

      setInteractionLock(true);

      try {
        await animateAssault(fromId, toId, humanFaction().color);
        var battle = engine.resolveBattle(state, fromId, toId, fromProvince.garrison - 1);
        if (!battle.ok) {
          global.alert(battle.error);
          return;
        }

        if (battle.conquered) {
          log('🚩 VICTORY: Valoria stormed and captured ' + toProvince.name + '! (Attacker lost ' +
            battle.attackerLoss + ', defender lost ' + battle.defenderLoss + ')', 'conquest');
          targetProvinceId = null;
        } else if (battle.neutralized) {
          log('💥 Both forces were destroyed at ' + toProvince.name + '. The province is now neutral.', 'player');
          targetProvinceId = null;
        } else {
          log('⚔️ Assault on ' + toProvince.name + ' repelled! (Valoria lost ' +
            battle.attackerLoss + ', defender lost ' + battle.defenderLoss + ')', 'player');
        }

        if (battle.winner) concludeCampaign(battle.winner);
      } finally {
        setInteractionLock(false);
        updateAll();
      }
    });
  }

  // Event: End Turn / all rival turns
  if (els.btnEndTurn) {
    els.btnEndTurn.addEventListener('click', async function () {
      if (isAnimating || gameOver) return;
      setInteractionLock(true);

      try {
        resetMoveOrders();
        targetProvinceId = null;
        var completedTurn = state.turn;
        var humanTurnResult = engine.endTurn(state);
        log('⌛ Valorian League completed Turn ' + completedTurn + ' (+' +
          humanTurnResult.harvest.food + ' 🌾, +' + humanTurnResult.harvest.ore + ' ⛏️, +' +
          humanTurnResult.harvest.gold + ' 🪙).', 'player');
        updateAll();

        while (!gameOver && state.activePlayerIndex !== 0) {
          var activeFaction = state.factions[state.activePlayerIndex];
          var aiResult = ai.playAiTurn(state, activeFaction.id);

          if (aiResult && aiResult.actions && aiResult.actions.length) {
            // The AI resolves its plan before playback. Keep the map on the
            // pre-turn render until every battle animation has finished so
            // combat results are not revealed early.
            for (var i = 0; i < aiResult.actions.length; i++) {
              var action = aiResult.actions[i];
              if (action.type === 'battle') {
                var attacker = getFaction(action.factionId);
                await animateAssault(
                  action.fromId,
                  action.toId,
                  attacker ? attacker.color : '#f0d28a'
                );
                log(action.message, 'ai');

                var winner = engine.getWinner(state);
                if (winner) {
                  concludeCampaign(winner);
                  break;
                }
                var humanStillAlive = state.provinces.some(function (province) {
                  return province.ownerId === HUMAN_ID;
                });
                if (!humanStillAlive) {
                  concludeHumanDefeat();
                  break;
                }
              } else {
                log(action.message, 'ai');
              }
            }
            updateAll();
          } else if (aiResult && aiResult.logs) {
            aiResult.logs.forEach(function (message) {
              log(message, 'ai');
            });
            updateAll();
          }

          if (gameOver) break;
          var aiTurnResult = engine.endTurn(state);
          updateAll();
          if (aiTurnResult.winner) {
            concludeCampaign(aiTurnResult.winner);
            break;
          }
        }
      } finally {
        setInteractionLock(false);
        updateAll();
      }
    });
  }

  // Event: New randomized campaign
  if (els.btnNewGame) {
    els.btnNewGame.addEventListener('click', function () {
      if (isAnimating) return;
      if (!global.confirm('Start a new campaign with freshly randomized opening garrisons?')) return;

      state = engine.createLevel1Game();
      selectedProvinceId = null;
      targetProvinceId = null;
      gameOver = false;
      resetMoveOrders();
      els.combatLog.innerHTML = '';
      log('📜 Year 1 of the Basin Conflict begins. Four realms marshal their forces.', 'player');
      updateAll();
    });
  }

  if (els.btnSound) {
    els.btnSound.addEventListener('click', function () {
      if (audio) audio.toggle();
      updateSoundButton();
    });
  }

  // Initial boot
  updateSoundButton();
  log('📜 Year 1 of the Basin Conflict begins. Four realms marshal their forces.', 'player');
  updateAll();

})(typeof window !== 'undefined' ? window : globalThis);
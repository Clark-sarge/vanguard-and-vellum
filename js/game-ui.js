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

  // Odd rows are offset half a tile. Project only the view, never the engine state.
  function project(p) {
    return { ...p, x: 288 + 320 * p.col + 160 * (p.row % 2), y: 214 + 156 * p.row };
  }

  const board = els.mapContainer;
  const map = document.getElementById('battle-map');
  const mini = document.querySelector('#mini-map svg');
  const frame = document.getElementById('mini-view');
  const zoomIn = document.getElementById('zoom-in');
  const zoomOut = document.getElementById('zoom-out');
  const world = map.viewBox.baseVal;
  let zoom = 1;

  function updateViewport() {
    frame.setAttribute('x', board.scrollLeft / zoom);
    frame.setAttribute('y', board.scrollTop / zoom);
    frame.setAttribute('width', Math.min(world.width, board.clientWidth / zoom));
    frame.setAttribute('height', Math.min(world.height, board.clientHeight / zoom));
  }

  function setZoom(value, x = board.clientWidth / 2, y = board.clientHeight / 2) {
    const next = Math.max(0.5, Math.min(2, value));
    const ratio = next / zoom;
    const left = (board.scrollLeft + x) * ratio - x;
    const top = (board.scrollTop + y) * ratio - y;
    zoom = next;
    map.style.width = world.width * zoom + 'px';
    map.style.height = world.height * zoom + 'px';
    board.scrollTo(left, top);
    document.getElementById('zoom-level').textContent = Math.round(zoom * 100) + '%';
    zoomIn.disabled = zoom >= 2;
    zoomOut.disabled = zoom <= 0.5;
    updateViewport();
  }

  zoomIn.onclick = () => setZoom(zoom + 0.125);
  zoomOut.onclick = () => setZoom(zoom - 0.125);
  board.addEventListener('wheel', event => {
    if (!event.deltaY || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const rect = board.getBoundingClientRect();
    setZoom(zoom - Math.sign(event.deltaY) * 0.125,
      event.clientX - rect.left - board.clientLeft, event.clientY - rect.top - board.clientTop);
  }, { passive: false });
  board.addEventListener('scroll', updateViewport);
  new ResizeObserver(updateViewport).observe(board);
  mini.parentElement.onclick = event => {
    const rect = mini.getBoundingClientRect();
    const u = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
    const v = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
    board.scrollTo(u * world.width * zoom - board.clientWidth / 2,
      v * world.height * zoom - board.clientHeight / 2);
  };

  function homeMap() {
    setZoom(1);
    const board = els.mapContainer;
    const capital = project(getProvince('p1'));
    board.scrollTo(Math.max(64, capital.x - board.clientWidth / 2),
      Math.max(48, capital.y - board.clientHeight / 2));
  }
  document.getElementById('home-map').addEventListener('click', homeMap);
  global.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.isContentEditable || event.target.closest('input,textarea,select')) return;
    const delta = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.repeat ? 24 : 72;
    els.mapContainer.scrollBy(delta[0]*step, delta[1]*step);
  });

  function settlement(p, color) {
    const keep = p.isCapital;
    const forge = p.buildings.includes('foundry');
    function tower(x,y,height) {
      return `<g transform="translate(${x} ${y})" stroke="#433727" stroke-width="1.3">
        <path fill="#ead3a3" d="M-14 -6V-${height+6}L0 -${height}V0Z"/>
        <path fill="#997c58" d="M0 0V-${height}L14 -${height+6}V-6Z"/>
        <g transform="translate(0 -${height})">
          <path fill="${color}" d="M-16 -5L0 -24L16 -5L0 2Z"/>
          <path fill="#161a2588" stroke="none" d="M0 -24L16 -5L0 2Z"/>
          <path stroke="#423329" stroke-width="3" d="M-7 3v6M7 3v6"/>
        </g></g>`;
    }
    return `<g pointer-events="none" transform="translate(-12 -9)">
      <ellipse rx="56" ry="14" fill="#2c201c66"/>
      <path fill="#cfb681" stroke="#755534" d="M-51 -5L-7 -25L51 -6L5 12Z"/>
      ${forge ? '<path fill="#85452c" stroke="#553622" d="M-28 -10v-46h10v46Z"/><path d="M-23 -57q-9 -8 1 -11t-6 -10" fill="none" stroke="#f4eee59e" stroke-width="6"/>' : ''}
      ${tower(0,-6,keep?42:24)}${tower(-25,2,keep?27:14)}${tower(25,2,keep?27:14)}
      <path fill="#c1aa81" stroke="#604d33" d="M-12 3v-17l12 5 13-5V3L0 9Z"/>
      <path fill="#37291e" d="M-5 7V0a5 5 0 0 1 10 0v7Z"/>
      <path stroke="#3a3023" stroke-width="3" d="M44 0v-58"/>
      <path fill="${color}" stroke="#362e20" d="M44 -58l32 5-9 8 7 6-30 -4Z"/>
    </g>`;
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
    state.provinces.map(project).forEach(function (province) {
      province.neighbors.forEach(function (neighborId) {
        var edgeKey = [province.id, neighborId].sort().join('-');
        if (renderedEdges[edgeKey]) return;
        renderedEdges[edgeKey] = true;

        var neighbor = getProvince(neighborId);
        if (neighbor) {
          var target = project(neighbor);
          edgeHtml += '<line class="road-base" x1="' + province.x + '" y1="' + province.y +
            '" x2="' + target.x + '" y2="' + target.y + '"/>' +
            '<line class="road-track" x1="' + province.x + '" y1="' + province.y +
            '" x2="' + target.x + '" y2="' + target.y + '"/>';
        }
      });
    });
    els.mapEdges.innerHTML = edgeHtml;
    document.getElementById('mini-lands').innerHTML = state.provinces.map(project).map(p => {
      const owner = getFaction(p.ownerId);
      return `<polygon transform="translate(${p.x} ${p.y})" fill="${owner ? owner.color : '#a89a85'}"
        points="0,-96 150,-48 150,48 0,96 -150,48 -150,-48"><title>${p.name} · ${owner ? owner.name : 'Independent'}</title></polygon>`;
    }).join('');

    var selected = getProvince(selectedProvinceId);
    var provinceHtml = '';

    state.provinces.map(project).forEach(function (province) {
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

      provinceHtml += `<g class="${classes}" data-id="${province.id}" transform="translate(${province.x} ${province.y})"
        tabindex="0" role="button" aria-label="${label}"><title>${label}</title>
        <polygon class="hex-base" points="0,-102 158,-51 158,51 0,102 -158,51 -158,-51"
          fill="${fill}" fill-opacity="0.09" stroke="${stroke}" stroke-width="2.5"/>
        ${settlement(province, owner ? owner.color : '#a89a85')}
        <rect class="nameplate" x="-111" y="8" width="222" height="34" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <text class="province-name" text-anchor="middle" y="31">${province.isCapital?'♛ ':''}${province.name}</text>
        <rect class="garrison-badge" x="-58" y="43" width="116" height="32" rx="13"/>
        <use href="#icon-battalion" class="battalion-icon" x="-49" y="48" width="22" height="22"/>
        <text x="-9" y="66" text-anchor="middle" class="garrison-text">${province.garrison}</text>
        <g transform="translate(-31 0)">${buildingIcons(province.buildings)}</g>
      </g>`;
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
    const forecast = document.getElementById('forecast');
    forecast.hidden = true;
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
      const odds = global.VV.level1.forecast(state, province, targetProvince);
      if (odds !== null && !isAnimating) {
        forecast.textContent = `Estimated capture this assault: ${odds}% · ${province.garrison - 1} attacking vs ${targetProvince.garrison} defending`;
        forecast.hidden = false;
      }
      els.btnAttack.style.display = odds === null ? 'none' : 'block';
      els.btnAttack.textContent = '⚔️ Assault ' + targetProvince.name + ' from ' +
        province.name + ' (' + (province.garrison - 1) + ' troops)';
      els.btnAttack.disabled = isAnimating;
    } else {
      els.btnAttack.style.display = 'none';
    }
  }

  const saveKey = 'vv.level1.campaign.v1';
  const save = document.getElementById('btn-save');
  const resume = document.getElementById('btn-resume');
  const status = document.getElementById('save-status');

  function readSave() {
    try {
      const raw = global.localStorage.getItem(saveKey);
      const restored = global.VV.level1.restore(raw);
      if (raw && !restored) status.textContent = 'Invalid local save';
      return restored;
    } catch {
      status.textContent = 'Local storage unavailable';
      return null;
    }
  }

  let checkpoint = readSave();
  if (checkpoint) status.textContent = 'Local save · Turn ' + checkpoint.turn;
  function updateSaveControls() {
    save.disabled = isAnimating || gameOver || state.activePlayerIndex !== 0;
    resume.disabled = isAnimating || !checkpoint;
  }
  save.onclick = () => {
    if (save.disabled) return;
    if (readSave() && !global.confirm('Overwrite the saved Level 1 campaign in this browser?')) return;
    try {
      global.localStorage.setItem(saveKey, JSON.stringify(state));
      checkpoint = readSave();
      if (checkpoint) status.textContent = 'Saved locally · Turn ' + checkpoint.turn;
      updateSaveControls();
    } catch {
      status.textContent = 'Could not save locally';
    }
  };
  resume.onclick = () => {
    if (isAnimating) return;
    checkpoint = readSave();
    if (!checkpoint) {
      status.textContent = 'No valid local save';
      updateSaveControls();
      return;
    }
    if (!global.confirm('Resume Turn ' + checkpoint.turn + '? Unsaved progress will be lost.')) return;
    state = checkpoint;
    selectedProvinceId = targetProvinceId = null;
    gameOver = false;
    resetMoveOrders();
    els.combatLog.replaceChildren();
    status.textContent = 'Resumed · Turn ' + state.turn;
    log('Resumed the Fertile Basin campaign on Turn ' + state.turn + '.', 'player');
    homeMap();
    updateAll();
  };

  function updateAll() {
    updateSaveControls();
    updateHeaderResources();
    renderStandings();
    renderMap();
    updateProvincePanel();
    if (els.btnEndTurn) els.btnEndTurn.disabled = isAnimating || gameOver;
    if (els.btnNewGame) els.btnNewGame.disabled = isAnimating;
  }

  function setInteractionLock(locked) {
    isAnimating = locked;
    updateSaveControls();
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

      from = project(from);
      to = project(to);
      const board = els.mapContainer;
      const midX = board.clientWidth < (Math.abs(to.x-from.x)+80)*zoom ? to.x : (from.x+to.x)/2;
      board.scrollTo(midX*zoom-board.clientWidth/2, ((from.y+to.y)*zoom-board.clientHeight)/2);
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
      homeMap();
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
  homeMap();
  updateSoundButton();
  log('📜 Year 1 of the Basin Conflict begins. Four realms marshal their forces.', 'player');
  updateAll();

})(typeof window !== 'undefined' ? window : globalThis);

// DOM panels (HUD, shop, bench, traits, abilities, modals, temple) and input handling.
import { describeReward } from './game.js';
import { traitBadge, hudIcon, itemBadge } from './icons.js';

// Unit and pet pictures, rendered by Art/BlenderScripts/render_icon.py: the whole scene, or a close-up of the face for small sizes.
const portraitUrl = (id, face = false) => `assets/portraits/${id}${face ? '-face' : ''}.webp`;

const $ = (id) => document.getElementById(id);
const SPEEDS = [1, 2, 3, 5, 10];
const LONG_PRESS_MS = 420; // touch: holding an element this long shows its tooltip
const TOUCH_LIFT = 28; // touch: a dragged unit or item is held this far above the finger, so it stays visible
const UI_STATE_KEY = 'pantheon-td-ui-v1'; // collapsed panel sections

function loadUiState() {
  try {
    return JSON.parse(window.localStorage.getItem(UI_STATE_KEY)) || {};
  } catch {
    return {};
  }
}

export class UI {
  // options.mapPoint(event) replaces the 2D pointer mapping (the 3D view passes its own picking).
  // options.slotAt(event) returns the board/bench slot under the pointer and turns on drag and drop.
  constructor(game, meta, canvas, options = {}) {
    this.game = game;
    this.meta = meta;
    this.screen = 'temple'; // temple (between runs) | run
    this.loadout = { power: null, boon: null }; // Temple choices for the next run
    this.lastEarned = null;
    this.resetArmed = false;
    this.canvas = canvas;
    this.mapPoint = options.mapPoint || null;
    this.slotAt = options.slotAt || null;
    this.layout = options.layout || (() => 'desktop'); // 'desktop' | 'portrait' | 'landscape' (phones)
    this.pets = options.pets || []; // companions to pick from in the Temple ({ id, pantheon, name, desc })
    this.showPet = options.pet || (() => {}); // puts the chosen companion on the map (3D view only)
    this.touch = window.matchMedia('(hover: none)').matches; // no mouse: long-press tooltips, no key hints
    this.tipTouch = false; // the tooltip was opened by touch (stays until the next tap)
    this.suppressClickUntil = 0; // a long press shows a tooltip instead of clicking
    this.uiState = loadUiState();
    this.waveChoiceOpen = false; // the "next wave" options window
    this.tipKey = null; // what the hover tooltip is showing, to bring it back after a rebuild
    this.press = null; // pointer held on a unit; becomes view.drag once it moves
    this.itemPress = null; // pointer held on a stash item; a drag once it moves
    this.heldItem = null; // stash index picked with a click; the next click on a unit gives it
    this.ctx = this.mapPoint ? null : canvas.getContext('2d');
    this.scale = 1;
    this.speed = 1;
    this.view = { selected: null, targeting: false, pointer: null, drag: null };
    this.renderedVersion = -1;
    this.dirty = true;
    this.abilityKey = null;
    this.toastTimer = null;

    this.showPet(meta.state.pet);
    this.decorateHud();
    this.bindInput();
    this.bindPanels();
    game.on((type, payload) => {
      if (type === 'toast') this.showToast(payload);
      if (type === 'over') this.lastEarned = this.meta.recordRun(game.runSummary());
    });
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  decorateHud() {
    for (const stat of document.querySelectorAll('#hud [data-icon]')) {
      stat.insertAdjacentHTML('afterbegin', hudIcon(stat.dataset.icon));
    }
    this.hoverTip($('goldStat'), 'income', 'bottom', () => this.incomeTip(), { tap: true });
    this.hoverTip($('levelStat'), 'level', 'bottom', () => this.levelTip(), { tap: true });
  }

  // Collapsible sections (synergies, damage) and the right-panel drawer of the phone layouts.
  bindPanels() {
    for (const [name, button] of [['traits', $('traitsToggle')], ['damage', $('damageToggle')]]) {
      document.body.classList.toggle(`${name}-collapsed`, !!this.uiState[name]);
      button.addEventListener('click', () => {
        this.uiState[name] = !this.uiState[name];
        document.body.classList.toggle(`${name}-collapsed`, this.uiState[name]);
        try {
          window.localStorage.setItem(UI_STATE_KEY, JSON.stringify(this.uiState));
        } catch {
          // blocked storage: the choice lasts for this session only
        }
        this.hideTip();
      });
    }
    $('panelToggle').addEventListener('click', () => this.setPanelOpen(!document.body.classList.contains('panel-open')));
    // A click on the dark backdrop closes the next-wave window (the others need a choice).
    $('modal').addEventListener('click', (event) => {
      if (event.target === $('modal') && this.waveChoiceOpen) this.closeWaveChoice();
    });
    // Touch: a long press shows a tooltip and must not also click; the next tap anywhere closes it.
    window.addEventListener('click', (event) => {
      if (performance.now() < this.suppressClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    window.addEventListener('pointerdown', (event) => {
      const owner = event.target.closest?.('[data-tip-key]');
      if (this.tipTouch && owner?.dataset.tipKey !== this.tipKey) this.hideTip();
    }, true);
    window.addEventListener('contextmenu', (event) => {
      if (this.touch) event.preventDefault(); // long presses are ours, not the browser's menu
    });
  }

  compact() {
    return this.layout() !== 'desktop';
  }

  setPanelOpen(open) {
    document.body.classList.toggle('panel-open', open && this.compact());
    this.hideTip();
  }

  // Level HUD hover: board size and the shop's tier odds, this level and the next.
  levelTip() {
    const game = this.game;
    const cfg = game.cfg;
    const row = (level) => {
      const odds = cfg.tierOdds[Math.min(level, cfg.tierOdds.length) - 1];
      const cells = odds.map((value, i) => `<span class="odds tier${i + 1}${value ? '' : ' zero'}">${value}%</span>`).join('');
      return `<div class="odds-row${level === game.level ? ' current' : ''}"><b>Lv ${level}</b>${cells}</div>`;
    };
    const head = cfg.tierOdds[0].map((_, i) => `<span class="odds tier${i + 1}">T${i + 1}</span>`).join('');
    const levels = cfg.tierOdds.map((_, i) => row(i + 1)).join('');
    return `
      <div class="tip-head">${hudIcon('level', 28)}<div><b>Level ${game.level}</b><small>${game.maxUnits} units on the board</small></div></div>
      <div class="tip-label">Shop odds by level</div>
      <div class="odds-table"><div class="odds-row head"><b></b>${head}</div>${levels}</div>`;
  }

  // Gold HUD hover: what the next cleared wave pays and how interest works.
  incomeTip() {
    const game = this.game;
    const income = game.incomePreview();
    const encounter = game.phase === 'wave' ? game.currentEncounter : game.chosenEncounter;
    const reward = game.effectiveReward(encounter?.reward);
    const row = (label, value, note = '') => `<div class="income-row"><span>${label}${note ? ` <small>${note}</small>` : ''}</span><b>+${value}</b></div>`;
    const next = income.toNext === null
      ? `Interest is at its cap (+${income.cap}). Spending down to ${income.cap * income.per} gold keeps it.`
      : `Save ${income.toNext} more gold for +${income.interest + 1} interest.`;
    return `
      <div class="tip-head">${hudIcon('gold', 28)}<div><b>Income per wave</b><small>Paid when the wave is cleared</small></div></div>
      <div class="income-rows">
        ${row('Base', income.base)}
        ${row('Interest', income.interest, `1 per ${income.per} gold, max ${income.cap}`)}
        ${income.bonus ? row('Trickery', income.bonus) : ''}
        <div class="income-row total"><span>Total</span><b>+${income.total}</b></div>
      </div>
      <p>${next}</p>
      ${reward ? `<p class="muted">${game.phase === 'wave' ? 'This' : 'The next'} wave also rewards ${describeReward(reward)}.</p>` : ''}`;
  }

  // ---- input ----------------------------------------------------------------

  bindInput() {
    this.canvas.addEventListener('pointerdown', (event) => {
      if (document.body.classList.contains('panel-open')) this.setPanelOpen(false);
      this.onCanvasTap(event);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      this.view.pointer = this.toMapPoint(event);
    });
    // A drag is followed on the whole window, not only the canvas: if the browser drops the pointer
    // capture or the release lands on a panel, the drag must still end.
    window.addEventListener('pointermove', (event) => {
      if (!this.press) return;
      if (event.pointerType === 'mouse' && event.buttons === 0) this.onDragEnd(event); // release we never got
      else this.onDragMove(event);
    });
    window.addEventListener('pointerup', (event) => this.onDragEnd(event));
    window.addEventListener('pointercancel', () => this.cancelDrag());
    window.addEventListener('blur', () => this.cancelDrag());
    // Item drags from the stash are followed the same way.
    window.addEventListener('pointermove', (event) => this.itemPress && this.onItemMove(event));
    window.addEventListener('pointerup', (event) => this.itemPress && this.onItemDrop(event));
    window.addEventListener('pointercancel', () => this.cancelItemDrag());
    window.addEventListener('blur', () => this.cancelItemDrag());
    this.canvas.addEventListener('pointerleave', () => {
      this.view.pointer = null;
    });

    $('reroll').addEventListener('click', () => this.game.reroll());
    $('buyXp').addEventListener('click', () => this.game.buyXp());
    $('sell').addEventListener('click', () => {
      if (this.heldItem !== null) this.sellItem(this.heldItem);
      else if (this.view.selected && this.game.sell(this.view.selected)) this.select(null);
    });
    $('startWave').addEventListener('click', () => this.nextWave());
    // Speed: the button cycles 1x → 2x → 3x → 5x → 10x; keys 1-5 pick one directly.
    $('speed').title = 'Game speed (keys 1-5)';
    $('speed').addEventListener('click', () => this.setSpeed(SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]));
    window.addEventListener('keydown', (event) => this.onKey(event));
    if (new URLSearchParams(location.search).has('dev')) this.buildDevPanel();
  }

  // Next wave: with a choice of encounters a window offers them and picking one starts the wave;
  // a wave without a choice (the first, bosses) starts at once.
  nextWave() {
    const game = this.game;
    if (game.phase !== 'prep') return;
    if (game.encounterOptions.length > 1) {
      this.waveChoiceOpen = true;
      this.hideTip();
      this.dirty = true;
      return;
    }
    this.startWave();
  }

  startWave(index = null) {
    const game = this.game;
    this.waveChoiceOpen = false;
    this.dirty = true;
    if (index !== null && !game.chooseEncounter(index)) return;
    if (game.startWave()) {
      this.select(null);
      this.setPanelOpen(false);
    }
  }

  // Keyboard shortcuts. Off while a window (Temple, blessing, run over) is open,
  // except in the next-wave window: number keys pick an option, Esc closes it.
  onKey(event) {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.('input, textarea')) return;
    if (this.waveChoiceOpen && !$('modal').hidden) {
      const pick = Number(event.key) - 1;
      if (event.key === 'Escape') this.closeWaveChoice();
      else if (this.game.encounterOptions[pick]) this.startWave(pick);
      else return;
      event.preventDefault();
      return;
    }
    if (!$('modal').hidden) return;
    const game = this.game;
    const index = Number(event.key) - 1;
    if (SPEEDS[index]) {
      this.setSpeed(SPEEDS[index]);
      return;
    }
    switch (event.key.toLowerCase()) {
      case 'q':
        // Quick cast at the mouse when it is over the map; otherwise the click-to-target mode.
        if (!game.power || game.phase !== 'wave') break;
        if (!game.powerReady) this.showToast(`Devotion ${game.devotion}/${game.power.cost}`);
        else if (this.view.pointer) {
          game.castPower(this.view.pointer.x, this.view.pointer.y);
          this.view.targeting = false;
          this.abilityKey = null;
        } else this.onPowerButton();
        break;
      case 'w':
        this.nextWave();
        break;
      case 'd':
        game.reroll();
        break;
      case 'f':
        game.buyXp();
        break;
      case 'e':
        if (this.heldItem !== null) this.sellItem(this.heldItem);
        else if (this.view.selected && game.sell(this.view.selected)) this.select(null);
        break;
      case 'escape':
        this.heldItem = null;
        this.view.targeting = false;
        this.abilityKey = null;
        this.select(null);
        break;
      default:
        return;
    }
    event.preventDefault();
    this.dirty = true;
  }

  setSpeed(speed) {
    this.speed = speed;
    $('speed').textContent = `${speed}x`;
    $('speed').classList.toggle('fast', speed >= 5);
  }

  // Testing shortcuts, only with ?dev in the address (not for players).
  buildDevPanel() {
    const game = this.game;
    const panel = this.make('section', 'dev-panel');
    panel.append(this.make('h3', '', 'Dev'));
    const action = (label, run) => {
      const button = this.make('button', 'small', label);
      button.addEventListener('click', () => {
        run();
        game.changed();
      });
      panel.append(button);
    };
    const jumpTo = (cleared) => {
      if (game.phase !== 'prep') return this.showToast('Only during the prep phase');
      game.wave = Math.max(game.wave, cleared);
      game.prepareNextWave();
      this.showToast(`Next wave: ${game.wave + 1}`);
    };
    action('+50 gold', () => (game.gold += 50));
    action('Level up', () => game.addXp(game.levelInfo.xpToNext ?? 0));
    action('+20 lives', () => (game.lives += 20));
    action('Fill Devotion', () => (game.devotion = game.data.powers.devotion.max));
    action('Skip 5 waves', () => jumpTo(game.wave + 5));
    action('Go to next boss', () => jumpTo(Math.ceil((game.wave + 1) / 10) * 10 - 1));
    action('Open the forge', () => {
      if (game.phase !== 'prep') return this.showToast('Only during the prep phase');
      game.rollForge();
      game.phase = 'forge';
    });
    action('+1 random item', () => {
      const pool = Object.keys(game.itemDefs);
      game.items.push(pool[Math.floor(Math.random() * pool.length)]);
    });
    action('Clear this wave', () => {
      if (game.phase !== 'wave') return this.showToast('Only during a wave');
      game.spawnQueue = [];
      for (const enemy of game.enemies) {
        enemy.hp = 0; // not counted as power damage in the meter
        game.kill(enemy, null);
      }
    });
    (this.compact() ? $('right') : $('left')).append(panel);
  }

  // Touch drags hold the unit or item above the finger; drops are judged where it is drawn.
  liftedPoint(event) {
    if (event.pointerType !== 'touch') return event;
    return { clientX: event.clientX, clientY: event.clientY - TOUCH_LIFT, pointerType: 'touch' };
  }

  toMapPoint(event) {
    if (this.mapPoint) return this.mapPoint(event);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.game.map.width,
      y: ((event.clientY - rect.top) / rect.height) * this.game.map.height,
    };
  }

  onCanvasTap(event) {
    const point = this.toMapPoint(event);
    this.view.pointer = point;

    if (this.view.targeting) {
      this.game.castPower(point.x, point.y);
      this.view.targeting = false;
      this.dirty = true;
      return;
    }

    if (this.heldItem !== null) {
      const slot = this.slotUnder(event);
      if (slot && this.game.getAt(slot)) this.giveItem(this.heldItem, slot);
      else this.heldItem = null;
      this.dirty = true;
      return;
    }

    if (this.slotAt) {
      // Press on a unit: a drag if the pointer moves, a tap otherwise (decided on release).
      const slot = this.slotAt(event);
      if (slot && this.game.getAt(slot)) {
        this.press = { from: slot, x: event.clientX, y: event.clientY };
        this.canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (slot) this.onSlot(slot);
      else this.select(null);
      return;
    }

    const pad = this.padAt(point);
    if (pad === -1) {
      this.select(null);
      return;
    }
    this.onSlot({ zone: 'board', index: pad });
  }

  // ---- drag and drop (3D view) -------------------------------------------------

  onDragMove(event) {
    const press = this.press;
    if (!this.view.drag) {
      if (this.game.phase !== 'prep') return; // units stay put during a wave
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6) return;
      this.view.drag = { from: press.from, point: null, over: null, sell: false };
      this.select(press.from);
      const unit = this.game.getAt(press.from);
      $('sellZone').textContent = `Drop here to sell (+${this.game.unitCost(unit)}g)`;
      document.body.classList.add('dragging');
    }
    const drag = this.view.drag;
    const at = this.liftedPoint(event);
    drag.point = this.toMapPoint(at);
    drag.sell = this.overSellZone(at);
    drag.over = drag.sell ? null : this.slotAt(at);
    document.body.classList.toggle('sell-hover', drag.sell);
  }

  onDragEnd(event) {
    const press = this.press;
    if (!press) return;
    const drag = this.view.drag;
    this.cancelDrag();
    if (drag) {
      // Judge the drop where the button came up, not where the last move was.
      const at = this.liftedPoint(event);
      drag.sell = this.overSellZone(at);
      drag.over = drag.sell ? null : this.slotAt(at);
    }
    if (!drag) {
      this.onSlot(press.from); // it was a tap
      return;
    }
    if (drag.sell) {
      const unit = this.game.getAt(drag.from);
      const price = unit ? this.game.unitCost(unit) : 0;
      if (this.game.sell(drag.from)) this.showToast(`Sold for ${price}g`);
      this.select(null);
      return;
    }
    const to = drag.over;
    if (to && !(to.zone === drag.from.zone && to.index === drag.from.index)) this.game.move(drag.from, to);
    this.select(null); // nothing stays selected after a drop (the info card would cover the map on phones)
  }

  // ---- items: drag (or click) from the stash onto a unit ---------------------------

  // The unit slot under a screen point, in either view.
  slotUnder(event) {
    if (this.slotAt) return this.slotAt(event);
    const rect = this.canvas.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return null;
    const pad = this.padAt(this.toMapPoint(event));
    return pad === -1 ? null : { zone: 'board', index: pad };
  }

  onItemPress(event, index) {
    if (event.button !== 0) return;
    event.preventDefault();
    this.itemPress = { index, x: event.clientX, y: event.clientY, ghost: null };
  }

  onItemMove(event) {
    const press = this.itemPress;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      this.onItemDrop(event); // release we never got
      return;
    }
    if (!press.ghost) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6) return;
      if (this.game.phase !== 'prep') {
        this.itemPress = null;
        this.showToast('Items are given between waves');
        return;
      }
      const itemId = this.game.items[press.index];
      press.ghost = this.make('div', 'item-ghost');
      press.ghost.innerHTML = this.itemBadgeHtml(this.game.itemDefs[itemId], 42);
      document.body.append(press.ghost);
      document.body.classList.add('item-dragging', 'dragging');
      $('sellZone').textContent = `Drop here to sell (+${this.game.itemSellValue(itemId)}g)`;
      this.hideTip();
      this.setPanelOpen(false); // the drawer would hide the units
    }
    const at = this.liftedPoint(event);
    press.ghost.style.transform = `translate(${at.clientX - 21}px, ${at.clientY - 21}px)`;
    document.body.classList.toggle('sell-hover', this.overSellZone(at));
    // The unit under the item is selected, so its items show in the info panel.
    const slot = this.slotUnder(at);
    const target = slot && this.game.getAt(slot) ? slot : null;
    const current = this.view.selected;
    if (target?.zone !== current?.zone || target?.index !== current?.index) this.select(target);
  }

  onItemDrop(event) {
    const press = this.itemPress;
    this.cancelItemDrag();
    if (performance.now() < this.suppressClickUntil) return; // a long press showed the tooltip
    if (!press.ghost) {
      // A click: hold the item; the next click on a unit gives it.
      this.heldItem = this.heldItem === press.index ? null : press.index;
      this.dirty = true;
      return;
    }
    const at = this.liftedPoint(event);
    if (this.overSellZone(at)) {
      this.sellItem(press.index);
      return;
    }
    const slot = this.slotUnder(at);
    if (slot && this.game.getAt(slot)) this.giveItem(press.index, slot);
  }

  sellItem(index) {
    const game = this.game;
    const itemId = game.items[index];
    const price = itemId ? game.itemSellValue(itemId) : 0;
    this.heldItem = null;
    if (game.sellItem(index)) this.showToast(`Sold ${game.itemDefs[itemId].name} for ${price}g`);
  }

  cancelItemDrag() {
    if (this.itemPress?.ghost) this.itemPress.ghost.remove();
    this.itemPress = null;
    document.body.classList.remove('item-dragging', 'dragging', 'sell-hover');
    this.dirty = true;
  }

  giveItem(index, loc) {
    const game = this.game;
    const unit = game.getAt(loc);
    const itemId = game.items[index];
    const before = unit.items.length;
    this.heldItem = null;
    // Nothing stays selected afterwards, as after a unit drop.
    this.select(null);
    if (!game.equip(index, loc)) return;
    // A forge (two components joining) is announced by the game; a plain equip here.
    if (unit.items.length > before) this.showToast(`${game.itemDefs[itemId].name} given to ${game.unitDefs[unit.id].name}`);
  }

  // Component defs an item is made of (itself for a component).
  itemParts(def) {
    return def.kind === 'component' ? [def] : def.from.map((id) => this.game.itemDefs[id]);
  }

  itemBadgeHtml(def, size) {
    return itemBadge(def, this.itemParts(def), size);
  }

  itemStatsText(stats) {
    const labels = { damage: 'damage', attackSpeed: 'attack speed', range: 'range', manaGain: 'mana gain' };
    return Object.entries(stats)
      .map(([stat, value]) => `+${Math.round(value * 100)}% ${labels[stat]}`)
      .join(' · ');
  }

  itemTip(def, note = '') {
    const game = this.game;
    const parts = this.itemParts(def);
    let body;
    if (def.kind === 'component') {
      const rows = game.data.items.components
        .map(({ id }) => game.itemDefs[id])
        .map((other) => {
          const recipe = game.itemDefs[game.recipeFor(def.id, other.id).id];
          return `<div class="recipe-row">${this.itemBadgeHtml(other, 20)}<span class="sep">→</span>${this.itemBadgeHtml(recipe, 22)}
            <span><b>${recipe.name}</b><small>${this.itemStatsText(recipe.stats)}</small></span></div>`;
        })
        .join('');
      body = `<div class="tip-label">Forges with another component on the same unit</div><div class="recipes">${rows}</div>`;
    } else {
      body = `<p class="muted">Forged from ${parts.map((part) => part.name).join(' + ')}.</p>`;
    }
    return `
      <div class="tip-head">${this.itemBadgeHtml(def, 34)}<div><b>${def.name}</b><small>${def.kind === 'component' ? 'Component' : 'Finished item'}</small></div></div>
      <p class="item-stats">${this.itemStatsText(def.stats)}</p>
      ${body}
      ${note ? `<p class="tip-note">${note}</p>` : ''}`;
  }

  renderStash() {
    const game = this.game;
    const container = $('stash');
    container.replaceChildren();
    if (this.heldItem !== null && !game.items[this.heldItem]) this.heldItem = null;
    document.body.classList.toggle('item-held', this.heldItem !== null);
    if (!game.items.length) {
      container.append(this.make('span', 'muted', `No items yet. ${game.data.items.forge.god} opens his forge after every boss.`));
      return;
    }
    const tiles = this.make('div', 'stash-tiles');
    game.items.forEach((itemId, index) => {
      const def = game.itemDefs[itemId];
      const tile = this.make('button', `item-tile${this.heldItem === index ? ' held' : ''}`);
      tile.innerHTML = this.itemBadgeHtml(def, 34);
      tile.addEventListener('pointerdown', (event) => this.onItemPress(event, index));
      const sellHow = this.touch ? 'drag it onto the bottom panel, or tap it and then Sell' : 'drag it onto the bottom panel, or click it and press E';
      this.hoverTip(tile, `item:${index}:${itemId}`, 'left', () => this.itemTip(def, `Sells for ${game.itemSellValue(itemId)}g: ${sellHow}.`));
      tiles.append(tile);
    });
    container.append(tiles);
    const hint =
      this.heldItem !== null
        ? this.touch
          ? 'Tap a unit to give it the item, or Sell to sell it.'
          : 'Click a unit to give it the item, E sells it, Esc cancels.'
        : 'Drag an item onto a unit between waves (or onto the bottom panel to sell). Two components on one unit forge a finished item.';
    container.append(this.make('small', 'muted', hint));
  }

  // Damage meter: live during a wave, the last wave's totals between waves.
  renderDamage() {
    const game = this.game;
    const live = game.phase === 'wave';
    const report = live ? game.damageReport() : game.lastWaveDamage;
    const box = $('damageBox');
    box.hidden = !report || game.phase === 'over';
    if (box.hidden) return;
    $('damageTitle').textContent = live ? `Damage · wave ${report.wave} (live)` : `Damage · wave ${report.wave}`;
    const rows = report.rows.map((row) => ({
      label: `${game.unitDefs[row.id].name} <em>${'★'.repeat(row.star)}</em>`,
      icon: this.portraitHtml(row.id, 'portrait mini'),
      damage: row.damage,
    }));
    if (report.power > 0 && game.power) {
      rows.push({ label: `${game.power.name} <small>(power)</small>`, icon: hudIcon('devotion', 22), damage: report.power, power: true });
      rows.sort((a, b) => b.damage - a.damage);
    }
    const total = rows.reduce((sum, row) => sum + row.damage, 0);
    const top = Math.max(1, ...rows.map((row) => row.damage));
    const format = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`);
    $('damage').innerHTML =
      rows
        .map(
          (row) => `<div class="damage-row${row.power ? ' power' : ''}">${row.icon}
          <span class="damage-main"><span class="damage-label"><span>${row.label}</span><b>${format(row.damage)}</b></span>
          <span class="damage-bar"><i style="width:${(row.damage / top) * 100}%"></i></span></span>
          <small>${total ? Math.round((row.damage / total) * 100) : 0}%</small></div>`,
        )
        .join('') || '<span class="muted">No damage yet.</span>';
  }

  renderForge(panel) {
    const game = this.game;
    const forge = game.data.items.forge;
    panel.classList.add('forge');
    panel.append(
      this.make('h2', '', forge.name),
      this.make('p', 'muted', `The smith god forges for gold. Give items to units between waves: two components on one unit become a finished item. Gold: ${game.gold}`),
    );
    const grid = this.make('div', 'forge-offers');
    game.forgeOffer.forEach((itemId, index) => {
      if (!itemId) {
        grid.append(this.make('div', 'forge-item sold', 'Sold'));
        return;
      }
      const def = game.itemDefs[itemId];
      const cost = game.itemCost(itemId);
      const card = this.make('button', `forge-item${def.kind === 'completed' ? ' completed' : ''}`);
      card.disabled = game.gold < cost || game.items.length >= game.data.items.inventorySize;
      card.innerHTML = `${this.itemBadgeHtml(def, 46)}<b>${def.name}</b><small>${this.itemStatsText(def.stats)}</small><span class="cost">${hudIcon('gold', 14)} ${cost}</span>`;
      card.addEventListener('click', () => game.forgeBuy(index));
      this.hoverTip(card, `forge:${index}:${itemId}`, 'top', () => this.itemTip(def));
      grid.append(card);
    });
    panel.append(grid);
    const stash = this.make('div', 'forge-stash');
    stash.innerHTML = `<span class="muted">Your items (${game.items.length}/${game.data.items.inventorySize})</span>
      ${game.items.map((itemId) => this.itemBadgeHtml(game.itemDefs[itemId], 26)).join('') || '<span class="muted">none</span>'}`;
    panel.append(stash);
    const actions = this.make('div', 'forge-actions');
    const reroll = this.make('button', '', `Reroll (${forge.rerollCost}g)`);
    reroll.disabled = game.gold < forge.rerollCost;
    reroll.addEventListener('click', () => game.forgeReroll());
    const leave = this.make('button', 'primary', 'Leave the forge');
    leave.addEventListener('click', () => game.leaveForge());
    actions.append(reroll, leave);
    panel.append(actions);
  }

  cancelDrag() {
    this.press = null;
    this.view.drag = null;
    document.body.classList.remove('dragging', 'sell-hover');
    this.dirty = true;
  }

  // Dropping a unit anywhere on the bottom dock sells it.
  overSellZone(event) {
    const rect = $('dock').getBoundingClientRect();
    return rect.height > 0 && event.clientY >= rect.top;
  }

  padAt(point) {
    const reach = this.game.map.padRadius + 12;
    let best = -1;
    let bestDistance = Infinity;
    this.game.map.pads.forEach(([x, y], index) => {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance <= reach && distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  }

  // A tap selects the unit under it (again: deselects); tapping another unit selects that one.
  // Units move only by drag and drop. The ?2d view has no drag, so there a second tap still places.
  onSlot(loc) {
    const game = this.game;
    const unit = game.getAt(loc);
    const selected = this.view.selected;
    const same = selected && selected.zone === loc.zone && selected.index === loc.index;
    if (this.slotAt || game.phase !== 'prep') {
      this.select(unit && !same ? loc : null);
      return;
    }
    if (selected) {
      if (selected.zone === loc.zone && selected.index === loc.index) this.select(null);
      else {
        game.move(selected, loc);
        this.select(null);
      }
      return;
    }
    if (unit) this.select(loc);
  }

  select(loc) {
    this.view.selected = loc;
    this.dirty = true;
  }

  onPowerButton() {
    if (!this.game.powerReady) return;
    this.view.targeting = !this.view.targeting;
    this.abilityKey = null;
  }

  // ---- per-frame update -------------------------------------------------------

  resize() {
    if (this.mapPoint) return; // the 3D renderer sizes its own canvas
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.scale = this.canvas.width / this.game.map.width;
  }

  update() {
    const game = this.game;
    if (this.view.selected && !game.getAt(this.view.selected)) this.select(null);
    if (this.view.targeting && !game.powerReady) this.view.targeting = false;
    if (this.dirty || game.version !== this.renderedVersion) {
      this.renderedVersion = game.version;
      this.dirty = false;
      this.rebuild();
    }
    this.updatePower();
    if (game.phase === 'wave' && performance.now() - (this.damageRefreshed || 0) > 500) {
      this.damageRefreshed = performance.now();
      this.renderDamage();
    }
  }

  rebuild() {
    const game = this.game;
    document.body.dataset.phase = game.phase;
    this.renderHud();
    this.renderTraits();
    this.renderInfo();
    this.renderStash();
    this.renderDamage();
    this.renderBench();
    this.renderShop();
    this.renderActions();
    this.renderModal();
    this.restoreTip();
  }

  renderHud() {
    const game = this.game;
    const xpNext = game.levelInfo.xpToNext;
    $('lives').textContent = game.lives;
    $('gold').textContent = game.gold;
    const income = game.incomePreview();
    const pips = Array.from({ length: income.cap }, (_, i) => `<i class="${i < income.interest ? 'on' : ''}"></i>`).join('');
    $('income').innerHTML = `<span class="income-total">+${income.total}</span><span class="interest-pips">${pips}</span>`;
    $('level').textContent = xpNext === null ? `${game.level} (max)` : `${game.level} (${game.xp}/${xpNext} xp)`;
    const number = game.totalWaves ? Math.min(game.wave + 1, game.totalWaves) : game.wave + 1;
    $('wave').textContent = game.totalWaves ? `${number}/${game.totalWaves}` : `${number}`;
    $('units').textContent = `${game.boardCount}/${game.maxUnits}`;
  }

  // Every trait, the ones in play first; hover (or tap) for what it does and who has it.
  renderTraits() {
    const container = $('traits');
    container.replaceChildren();
    const traits = [...this.game.traits].sort(
      (a, b) => b.level - a.level || b.count - a.count || (a.def.kind === b.def.kind ? 0 : a.def.kind === 'pantheon' ? -1 : 1),
    );
    for (const trait of traits) {
      const row = this.make('div', `trait-row${trait.level ? ' active' : ''}${trait.count ? '' : ' empty'}`);
      row.style.setProperty('--trait-color', trait.def.color);
      const pips = trait.def.thresholds.map((t) => `<i class="${trait.count >= t ? 'on' : ''}">${t}</i>`).join('');
      row.innerHTML = `${traitBadge(trait.def, 30, !trait.level)}
        <span class="trait-name"><b>${trait.def.name}</b><small>${trait.count ? `${trait.count} on board` : trait.def.kind === 'pantheon' ? 'Pantheon' : 'Domain'}</small></span>
        <span class="pips">${pips}</span><span class="trait-count">${trait.count}</span>`;
      const placement = this.layout() === 'portrait' ? 'bottom' : 'right';
      this.hoverTip(row, `trait:${trait.def.id}`, placement, () => this.traitTip(trait), { tap: true });
      if (!this.touch) row.addEventListener('click', () => this.showToast(`${trait.def.name}: ${trait.def.desc}`));
      container.append(row);
    }
    const active = traits.filter((trait) => trait.level).length;
    $('traitsToggle').dataset.summary = active ? `${active} active` : '';
  }

  traitTip(trait) {
    const game = this.game;
    const def = trait.def;
    const onBoard = new Set(game.board.filter(Boolean).map((unit) => unit.id));
    const onBench = new Set(game.bench.filter(Boolean).map((unit) => unit.id));
    const members = game.data.units
      .filter((unit) => unit.pantheon === def.id || unit.domain === def.id)
      .sort((a, b) => a.tier - b.tier)
      .map((unit) => {
        const state = onBoard.has(unit.id) ? 'board' : onBench.has(unit.id) ? 'bench' : 'none';
        return `<span class="member ${state}" title="${unit.name}${state === 'board' ? ' (on board)' : state === 'bench' ? ' (on bench)' : ''}">
          ${this.portraitHtml(unit.id, 'portrait small')}<small>${unit.name}</small></span>`;
      })
      .join('');
    const steps = def.thresholds
      .map((t, i) => `<span class="step${trait.level > i ? ' on' : ''}">${t} units</span>`)
      .join('<span class="sep">→</span>');
    return `
      <div class="tip-head">${traitBadge(def, 34)}<div><b>${def.name}</b><small>${def.kind === 'pantheon' ? 'Pantheon' : 'Domain'} · ${trait.count} on board</small></div></div>
      <p>${def.desc}</p>
      <div class="steps">${steps}</div>
      <div class="tip-label">Units (each counts once)</div>
      <div class="members">${members}</div>`;
  }

  renderInfo() {
    const game = this.game;
    const container = $('info');
    const loc = this.view.selected;
    const unit = loc && game.getAt(loc);
    if (!unit) {
      const hints = {
        prep: this.slotAt
          ? 'Drag units from the bench onto the altars, or between altars. Drop one on the shop to sell it. Click a unit for details.'
          : 'Tap a unit on the bench, then an altar on the map. Tap a synergy to read it.',
        wave: this.touch
          ? 'Units cast on their own. Kills give Devotion: tap your patron power, then the map.'
          : 'Units cast on their own. Kills give Devotion: press Q with the mouse over the map to cast your patron power (or click it, then the map).',
        blessing: '',
        forge: '',
        over: '',
      };
      container.innerHTML = `<span class="muted">${hints[game.phase]}</span>`;
      container.classList.remove('has-unit');
      return;
    }
    const def = game.unitDefs[unit.id];
    const stats = game.unitStats(unit);
    const pantheon = game.traitDefs[def.pantheon];
    const domain = game.traitDefs[def.domain];
    const ability = game.abilities[unit.id];
    container.classList.add('has-unit');
    container.innerHTML = `
      <div class="tip-head">${this.portraitHtml(unit.id, 'portrait')}<div>
        <b class="unit-name">${def.name} <em>${'★'.repeat(unit.star)}</em></b>
        <span class="badges">${traitBadge(pantheon, 20)} ${pantheon.name} ${traitBadge(domain, 20)} ${domain.name}</span>
        <small>Tier ${def.tier} · sells for ${game.unitCost(unit)}g</small></div></div>
      ${this.statsHtml(stats, def)}
      <div><b>${ability.name}</b> <span class="muted">(auto)</span>: ${ability.text}</div>
      <div class="unit-items">${
        unit.items.map((itemId, i) => `<button class="unit-item" data-index="${i}">${this.itemBadgeHtml(game.itemDefs[itemId], 24)}<small>${game.itemDefs[itemId].name}</small></button>`).join('') ||
        `<span class="muted">No items (${game.data.items.slots} slots)</span>`
      }</div>`;
    container.querySelectorAll('.unit-item').forEach((element) => {
      const slot = Number(element.dataset.index);
      const def = game.itemDefs[unit.items[slot]];
      const note = game.phase === 'prep' ? `${this.touch ? 'Tap' : 'Click'} to take it back to your items.` : 'Items can be taken back between waves.';
      this.hoverTip(element, `unit-item:${unit.uid}:${slot}:${def.id}`, 'left', () => this.itemTip(def, note));
      element.addEventListener('click', () => {
        if (game.unequip(loc, slot)) this.hideTip();
      });
    });
  }

  statsHtml(stats, def) {
    return `<div class="stats">
      <span><small>Damage</small><b>${Math.round(stats.damage)}</b></span>
      <span><small>Attacks/s</small><b>${stats.attackSpeed.toFixed(2)}</b></span>
      <span><small>Range</small><b>${Math.round(stats.range)}</b></span>
      <span><small>Mana</small><b>${def.mana}</b></span></div>`;
  }

  // Shop card hover: what the unit is before you buy it.
  unitTip(id) {
    const game = this.game;
    const def = game.unitDefs[id];
    const pantheon = game.traitDefs[def.pantheon];
    const domain = game.traitDefs[def.domain];
    const stats = game.unitStats({ id, star: 1, stacks: 0, hasteUntil: -1 });
    const ability = game.abilities[id];
    const owned = game.locate((u) => u.id === id && u.star === 1).length;
    const pair = game.pairSlot(game.shop.indexOf(id)) !== null;
    const merge = pair ? `<div class="merge-note">Bench full: buys both copies (${def.tier * 2}g) and makes a ★★</div>` : owned >= 2 ? '<div class="merge-note">You own 2: buying this makes a ★★</div>' : owned ? `<div class="muted">You own ${owned} (3 merge into ★★)</div>` : '';
    return `
      <div class="tip-head">${this.portraitHtml(id, 'portrait large')}<div>
        <b class="unit-name">${def.name}</b>
        <small>Tier ${def.tier} · costs ${def.tier}g</small>
        <span class="badges">${traitBadge(pantheon, 20)} ${pantheon.name}</span>
        <span class="badges">${traitBadge(domain, 20)} ${domain.name}</span></div></div>
      ${this.statsHtml(stats, def)}
      <div><b>${ability.name}</b> <span class="muted">(cast when mana is full)</span></div>
      <p>${ability.text}</p>
      ${merge}`;
  }

  renderBench() {
    const game = this.game;
    const container = $('bench');
    container.replaceChildren();
    game.bench.forEach((unit, index) => {
      const selected = this.view.selected?.zone === 'bench' && this.view.selected.index === index;
      const slot = this.make('button', `slot ${selected ? 'selected' : ''}`);
      if (unit) slot.append(this.unitChip(unit.id, unit.star));
      else slot.classList.add('empty');
      slot.addEventListener('click', () => this.onSlot({ zone: 'bench', index }));
      container.append(slot);
    });
  }

  renderShop() {
    const game = this.game;
    const container = $('shop');
    container.replaceChildren();
    game.shop.forEach((id, index) => {
      const card = this.make('button', 'card');
      if (!id) {
        card.classList.add('empty');
        card.disabled = true;
        container.append(card);
        return;
      }
      const def = game.unitDefs[id];
      const owned = game.locate((u) => u.id === id && u.star === 1).length;
      const pair = game.pairSlot(index) !== null;
      const pantheon = game.traitDefs[def.pantheon];
      const domain = game.traitDefs[def.domain];
      card.classList.add(`tier${def.tier}`);
      card.style.setProperty('--pantheon', pantheon.color);
      card.innerHTML = `
        ${this.portraitHtml(id, 'portrait card-art')}
        <span class="card-badges">${traitBadge(pantheon, 20)}${traitBadge(domain, 20)}</span>
        ${owned ? `<span class="owned">${owned}/3</span>` : ''}
        <span class="card-foot"><b>${def.name}</b><span class="cost">${hudIcon('gold', 12)}${pair ? `${def.tier} x2` : def.tier}</span></span>`;
      card.disabled = game.gold < def.tier;
      if (card.disabled) card.classList.add('poor');
      if (owned >= 2 || (pair && game.gold >= def.tier * 2)) card.classList.add('merge');
      card.addEventListener('click', () => game.buy(index));
      this.hoverTip(card, `shop:${index}:${id}`, 'top', () => this.unitTip(id));
      container.append(card);
    });
  }

  renderActions() {
    const game = this.game;
    const selectedUnit = this.view.selected && game.getAt(this.view.selected);
    const key = (letter) => `<kbd>${letter}</kbd>`;
    $('reroll').innerHTML = `${game.freeRerolls ? `Reroll (free x${game.freeRerolls})` : `Reroll (${game.rerollCost}g)`} ${key('D')}`;
    $('reroll').disabled = game.gold < game.rerollCost;
    $('buyXp').innerHTML = `Buy XP (${game.cfg.xpCost}g) ${key('F')}`;
    $('buyXp').disabled = game.gold < game.cfg.xpCost || game.levelInfo.xpToNext === null;
    const heldItem = this.heldItem !== null ? game.items[this.heldItem] : null;
    const sellValue = heldItem ? game.itemSellValue(heldItem) : selectedUnit ? game.unitCost(selectedUnit) : null;
    $('sell').innerHTML = `${sellValue !== null ? `Sell (+${sellValue}g)` : 'Sell'} ${key('E')}`;
    $('sell').disabled = sellValue === null || game.phase !== 'prep';
    // The boss countdown rides on the button, now that the wave choice lives in its own window.
    const toBoss = game.wavesToBoss();
    const boss = toBoss === 1 ? '<small class="boss-note soon">Boss wave</small>' : toBoss !== null ? `<small class="boss-note">Boss in ${toBoss}</small>` : '';
    $('startWave').innerHTML = `<span>Next wave ${game.wave + 1} ${key('W')}</span>${boss}`;
  }

  closeWaveChoice() {
    this.waveChoiceOpen = false;
    this.dirty = true;
  }

  renderWaveChoice(panel) {
    const game = this.game;
    const toBoss = game.wavesToBoss();
    panel.classList.add('wave-choice');
    panel.append(this.make('h2', '', `Wave ${game.wave + 1}`));
    panel.append(this.make('p', 'muted', 'Choose what comes next. The wave starts at once.'));
    if (toBoss !== null && toBoss > 1) panel.append(this.make('div', 'boss-countdown', `Boss in ${toBoss} waves`));
    const options = this.make('div', 'encounters');
    game.encounterOptions.forEach((encounter, index) => {
      const card = this.make('button', 'encounter');
      if (encounter.boss) card.classList.add('boss');
      const counts = new Map();
      const traits = new Map(); // name -> what its special rule does
      for (const group of encounter.groups) {
        const def = game.enemyDefs[group.enemy];
        counts.set(def.name, (counts.get(def.name) || 0) + group.count);
        if (def.desc) traits.set(def.name, def.desc);
      }
      const enemies = [...counts].map(([name, count]) => `${count} ${name}`).join(' · ');
      const notes = [...traits].map(([name, desc]) => `<small class="trait-note"><b>${name}:</b> ${desc}</small>`).join('');
      const threat = '●'.repeat(encounter.threat) + '○'.repeat(3 - encounter.threat);
      const reward = encounter.reward ? `Reward: ${describeReward(game.effectiveReward(encounter.reward))}` : encounter.boss ? 'Boss wave' : 'No reward';
      card.innerHTML = `<span class="row"><b>${encounter.name} <kbd>${index + 1}</kbd></b><em title="Threat">${threat}</em></span><small>${enemies}</small>${notes}<span class="reward">${reward}</span>`;
      card.addEventListener('click', () => this.startWave(index));
      options.append(card);
    });
    panel.append(options);
    const back = this.make('button', 'subtle', 'Back to the shop');
    back.addEventListener('click', () => this.closeWaveChoice());
    panel.append(back);
  }

  beginRun() {
    this.game.reset(this.meta.runOptions(this.loadout));
    this.screen = 'run';
    this.select(null);
    this.dirty = true;
  }

  renderModal() {
    const game = this.game;
    const modal = $('modal');
    const panel = this.make('div', 'panel');
    if (this.waveChoiceOpen && (this.screen !== 'run' || game.phase !== 'prep')) this.waveChoiceOpen = false;
    if (this.screen === 'temple') this.renderTemple(panel);
    else if (this.waveChoiceOpen) this.renderWaveChoice(panel);
    else if (game.phase === 'blessing') this.renderBlessings(panel);
    else if (game.phase === 'forge') this.renderForge(panel);
    else if (game.phase === 'over') this.renderRunOver(panel);
    else {
      modal.hidden = true;
      return;
    }
    modal.hidden = false;
    modal.replaceChildren(panel);
  }

  renderBlessings(panel) {
    const game = this.game;
    panel.append(this.make('h2', '', 'Choose a blessing'));
    game.blessingOffer.forEach((blessing, index) => {
      const button = this.make('button', 'option');
      button.innerHTML = `<b>${blessing.name}</b><span>${blessing.desc}</span>`;
      button.addEventListener('click', () => game.chooseBlessing(index));
      panel.append(button);
    });
  }

  renderRunOver(panel) {
    const game = this.game;
    const summary = game.runSummary();
    const favor = this.meta.def.favor;
    panel.append(
      this.make('h2', '', summary.win ? 'Victory' : game.totalWaves ? 'Defeat' : `Fallen at wave ${summary.waves + 1}`),
      this.make(
        'p',
        '',
        game.totalWaves
          ? `Waves cleared: ${summary.waves}/${game.totalWaves} · Lives left: ${game.lives}`
          : `Waves cleared: ${summary.waves} · Bosses slain: ${summary.bosses} · Best: ${Math.max(summary.waves, this.meta.state.bestWave)}`,
      ),
      this.make('p', 'muted', `Synergies: ${game.traits.filter((t) => t.level).map((t) => `${t.def.name} ${t.count}`).join(', ') || 'none'}`),
      this.make(
        'p',
        'favor',
        `+${this.lastEarned ?? 0} Favor (${summary.waves} waves x${favor.perWave}, ${summary.bosses} bosses x${favor.perBoss}${summary.win ? `, victory +${favor.win}` : ''})`,
      ),
    );
    const back = this.make('button', 'primary', 'Return to the Temple');
    back.addEventListener('click', () => {
      this.screen = 'temple';
      this.dirty = true;
    });
    panel.append(back);
  }

  renderTemple(panel) {
    const meta = this.meta;
    const state = meta.state;
    const game = this.game;
    const rerender = () => {
      this.dirty = true;
    };

    panel.append(
      this.make('h2', '', 'Temple'),
      this.make('p', 'favor', `${state.favor} Favor`),
      this.make('p', 'muted', `Runs ${state.runs} · Best wave ${state.bestWave}`),
    );

    // Loadout: one patron power and one starting boon, both from what is unlocked.
    const powers = meta.unlockedPowers();
    if (!powers.some((power) => power.id === this.loadout.power)) this.loadout.power = powers[0]?.id ?? null;
    const boons = meta.startOptions();
    if (this.loadout.boon && !boons.some((boon) => boon.id === this.loadout.boon)) this.loadout.boon = null;

    if (this.pets.length) this.renderPetChoice(panel, rerender);

    panel.append(this.make('h3', '', 'Loadout: patron power'));
    for (const power of powers) {
      const preview = game.buildPower({ id: power.id, rank: meta.powerRank(power.id) });
      const button = this.make('button', `option ${this.loadout.power === power.id ? 'selected' : ''}`);
      button.innerHTML = `<span class="row"><b>${power.patron}: ${power.name}</b><em>${power.cost} Devotion</em></span><span>${preview.text}</span>`;
      button.addEventListener('click', () => {
        this.loadout.power = power.id;
        rerender();
      });
      panel.append(button);
    }

    panel.append(this.make('h3', '', 'Loadout: starting boon'));
    if (!boons.length) panel.append(this.make('p', 'muted', 'Unlock starting boons in the offerings below.'));
    else {
      for (const boon of [{ id: null, name: 'None', desc: 'Start a plain run.' }, ...boons]) {
        const button = this.make('button', `option ${this.loadout.boon === boon.id ? 'selected' : ''}`);
        button.innerHTML = `<b>${boon.name}</b><span>${boon.desc}</span>`;
        button.addEventListener('click', () => {
          this.loadout.boon = boon.id;
          rerender();
        });
        panel.append(button);
      }
    }

    const start = this.make('button', 'primary', state.runs ? 'Begin a new run' : 'Begin your first run');
    start.addEventListener('click', () => {
      this.beginRun();
    });
    panel.append(start);

    // Patron powers: unlock, then upgrade ranks.
    panel.append(this.make('h3', '', 'Patron powers'));
    for (const power of this.game.data.powers.powers) {
      panel.append(this.renderPowerUpgrade(power, rerender));
    }

    // Unlocks still available.
    const locked = meta.def.unlocks.filter((unlock) => !meta.isUnlocked(unlock.id));
    panel.append(this.make('h3', '', locked.length ? 'Offerings' : 'Everything is unlocked'));
    for (const unlock of locked) {
      const { name, desc } = this.describeUnlock(unlock);
      const button = this.make('button', 'option unlock');
      button.innerHTML = `<span class="row"><b>${name}</b><em>${unlock.cost} Favor</em></span><span>${desc}</span>`;
      button.disabled = state.favor < unlock.cost;
      button.addEventListener('click', () => {
        if (meta.unlock(unlock.id)) this.showToast(`Unlocked: ${name}`);
        rerender();
      });
      panel.append(button);
    }

    // Prototype helper: two taps wipe meta progress (no browser confirm dialog).
    const wipe = this.make('button', 'small subtle', this.resetArmed ? 'Tap again to wipe all progress' : 'Reset progress');
    wipe.addEventListener('click', () => {
      if (this.resetArmed) {
        meta.wipe();
        this.showPet(null);
        this.loadout = { power: null, boon: null };
        this.lastEarned = null;
      }
      this.resetArmed = !this.resetArmed;
      rerender();
    });
    panel.append(wipe);
  }

  // A companion that roams the map. Only for company: it never touches the game.
  renderPetChoice(panel, rerender) {
    const meta = this.meta;
    panel.append(this.make('h3', '', 'Companion'));
    const row = this.make('div', 'pet-choice');
    for (const pet of [...this.pets, { id: null, name: 'None' }]) {
      const button = this.make('button', `pet ${meta.state.pet === pet.id ? 'selected' : ''}`);
      const color = pet.pantheon ? this.game.traitDefs[pet.pantheon].color : '#666';
      const art = pet.id
        ? `<img class="portrait large" src="${portraitUrl(pet.id)}" alt="" style="--pantheon:${color}">`
        : `<span class="portrait large placeholder" style="--pantheon:${color}">-</span>`;
      button.innerHTML = `${art}<b>${pet.name}</b>`;
      if (pet.desc) button.title = pet.desc;
      button.addEventListener('click', () => {
        meta.setPet(pet.id);
        this.showPet(pet.id);
        rerender();
      });
      row.append(button);
    }
    panel.append(row);
    const chosen = this.pets.find((pet) => pet.id === meta.state.pet);
    panel.append(this.make('p', 'muted', chosen ? chosen.desc : 'Pick a friend to roam the map. Just for company.'));
  }

  renderPowerUpgrade(power, rerender) {
    const meta = this.meta;
    const rank = meta.powerRank(power.id);
    const cost = meta.nextPowerCost(power.id);
    const status = rank === null ? 'Locked' : `Rank ${rank}/${power.ranks.length}`;
    const next = rank === null ? 'Unlock' : cost === null ? 'Max rank' : `Rank ${rank + 1}: ${power.ranks[rank].desc}`;

    const button = this.make('button', 'option unlock');
    button.innerHTML = `
      <span class="row"><b>${power.patron}: ${power.name}</b><em>${cost === null ? 'Max' : `${cost} Favor`}</em></span>
      <span>${status}</span>
      <span class="next">${next}</span>`;
    button.disabled = cost === null || meta.state.favor < cost;
    button.addEventListener('click', () => {
      if (meta.advancePower(power.id)) this.showToast(`${power.name}: ${next}`);
      rerender();
    });
    return button;
  }

  describeUnlock(unlock) {
    const game = this.game;
    if (unlock.kind === 'blessing') {
      const blessing = this.game.data.blessings.find((entry) => entry.id === unlock.ref);
      return { name: `Blessing: ${blessing.name}`, desc: blessing.desc };
    }
    return { name: `Boon: ${unlock.name}`, desc: unlock.desc };
  }

  // The power button and Devotion change every kill, so they are updated per frame outside rebuild().
  updatePower() {
    const game = this.game;
    const power = game.power;
    $('devotion').textContent = power ? `${game.devotion}/${power.cost}` : `${game.devotion}`;
    const container = $('abilities');
    const key = `${game.phase}:${power?.id}:${game.powerReady}:${this.view.targeting}`;
    if (key !== this.abilityKey) {
      this.abilityKey = key;
      container.replaceChildren();
      if (game.phase === 'wave' && !power) container.append(this.make('span', 'muted', 'No patron power in this run.'));
      if (game.phase === 'wave' && power) {
        const button = this.make('button', 'ability');
        if (game.powerReady) button.classList.add('ready');
        if (this.view.targeting) button.classList.add('targeting');
        button.innerHTML = `<b>${power.patron}: ${power.name} <kbd>Q</kbd></b><span class="devotion"></span><i></i>`;
        button.addEventListener('click', () => this.onPowerButton());
        container.append(button);
      }
    }
    const button = container.querySelector('.ability');
    if (button && power) {
      button.querySelector('.devotion').textContent = `Devotion ${game.devotion}/${power.cost}`;
      button.querySelector('i').style.width = `${Math.min(100, (game.devotion / power.cost) * 100)}%`;
    }
  }

  // ---- helpers ----------------------------------------------------------------

  unitChip(id, star) {
    const game = this.game;
    const def = game.unitDefs[id];
    const chip = this.make('span', `chip tier${def.tier}`);
    chip.style.setProperty('--pantheon', game.traitDefs[def.pantheon].color);
    chip.style.setProperty('--domain', game.traitDefs[def.domain].color);
    chip.innerHTML = `<b>${def.name}</b>${star ? `<em>${'★'.repeat(star)}</em>` : ''}<small>${game.traitDefs[def.pantheon].name} · ${game.traitDefs[def.domain].name}</small>`;
    chip.insertAdjacentHTML('afterbegin', this.portraitHtml(id, 'portrait mini'));
    return chip;
  }

  portraitHtml(id, className) {
    const color = this.game.traitDefs[this.game.unitDefs[id].pantheon].color;
    const face = !/card-art|large/.test(className);
    return `<img class="${className}" src="${portraitUrl(id, face)}" alt="" style="--pantheon:${color}">`;
  }

  // ---- hover tooltip ----------------------------------------------------------

  // placement: 'right' of the element (side panel) or 'top' (dock).
  // Mouse: shown while hovering. Touch: a long press shows it; with tap: true (elements that do
  // nothing else when tapped) a tap toggles it. A touch tooltip stays until the next tap.
  hoverTip(element, key, placement, build, { tap = false } = {}) {
    element.dataset.tipKey = key;
    element.tipArgs = [key, placement, build];
    element.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && this.showTip(element, key, placement, build));
    element.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && this.hideTip());
    if (tap) {
      element.addEventListener('click', () => {
        if (!this.touch) return;
        if (this.tipKey === key) this.hideTip();
        else this.showTip(element, key, placement, build, true);
      });
    }
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      const start = { x: event.clientX, y: event.clientY };
      const timer = setTimeout(() => {
        cleanup();
        if (!element.isConnected || this.itemPress?.ghost || this.view.drag) return;
        this.showTip(element, key, placement, build, true);
        this.suppressClickUntil = performance.now() + 800;
      }, LONG_PRESS_MS);
      const moved = (e) => Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10 && cancel();
      const cancel = () => {
        clearTimeout(timer);
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', moved);
        window.removeEventListener('pointerup', cancel);
        window.removeEventListener('pointercancel', cancel);
      };
      window.addEventListener('pointermove', moved);
      window.addEventListener('pointerup', cancel);
      window.addEventListener('pointercancel', cancel);
    });
  }

  showTip(anchor, key, placement, build, touch = false) {
    const tip = $('tooltip');
    tip.innerHTML = build();
    tip.hidden = false;
    this.tipKey = key;
    this.tipTouch = touch;
    const a = anchor.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const margin = 10;
    const W = window.innerWidth;
    const H = window.innerHeight;
    // Beside the element when there is room, otherwise above or below it (narrow screens).
    if ((placement === 'right' && a.right + margin + t.width > W) || (placement === 'left' && a.left - margin - t.width < 0)) {
      placement = a.top > H / 2 ? 'top' : 'bottom';
    }
    if (placement === 'top' && a.top - t.height - margin < 0) placement = 'bottom';
    let x;
    let y;
    if (placement === 'right') {
      x = a.right + margin;
      y = a.top;
    } else if (placement === 'left') {
      x = a.left - t.width - margin;
      y = a.top;
    } else if (placement === 'bottom') {
      x = a.left + a.width / 2 - t.width / 2;
      y = a.bottom + margin;
    } else {
      x = a.left + a.width / 2 - t.width / 2;
      y = a.top - t.height - margin;
    }
    tip.style.left = `${Math.max(margin, Math.min(x, W - t.width - margin))}px`;
    tip.style.top = `${Math.max(margin, Math.min(y, H - t.height - margin))}px`;
  }

  hideTip() {
    $('tooltip').hidden = true;
    this.tipKey = null;
    this.tipTouch = false;
  }

  // Panels are rebuilt when the game changes; keep the tooltip on the element the mouse is still over
  // (or, for a touch tooltip, on the rebuilt element with the same key).
  restoreTip() {
    if (!this.tipKey) return;
    const element = document.querySelector(`[data-tip-key="${this.tipKey}"]`);
    const keep = element && element.tipArgs && (this.tipTouch || element.matches(':hover'));
    if (keep) this.showTip(element, ...element.tipArgs, this.tipTouch);
    else this.hideTip();
  }

  make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
  }
}

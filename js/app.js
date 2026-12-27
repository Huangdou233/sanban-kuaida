(function () {
  'use strict';

  const SBKD = window.SBKD;
  const $ = function (id) { return document.getElementById(id); };
  const IDS = SBKD.CHARACTER_IDS;
  const HOLD_CONTROLS = { left: true, right: true, guard: true };

  const KEYMAP = {
    KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'jump'], KeyS: [0, 'guard'],
    KeyF: [0, 'light'], KeyG: [0, 'heavy'], KeyH: [0, 'skill'], KeyT: [0, 'dash'],
    KeyR: [0, 'near'], KeyE: [0, 'far'], KeyQ: [0, 'guardSkill'], KeyZ: [0, 'downFar'],
    ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'], ArrowDown: [1, 'guard'],
    KeyJ: [1, 'light'], KeyK: [1, 'heavy'], KeyL: [1, 'skill'], KeyI: [1, 'dash'],
    KeyU: [1, 'near'], KeyO: [1, 'far'], KeyP: [1, 'guardSkill'], KeyM: [1, 'downFar']
  };

  function freshQueues() {
    return {
      jump: false, light: false, heavy: false, skill: false, dash: false,
      near: false, far: false, downFar: false, guardSkill: false
    };
  }

  function freshHeld() {
    return { left: false, right: false, guard: false };
  }

  function wrapDelta(index, delta, length) {
    return ((index + delta) % length + length) % length;
  }

  function readStore(key, fallback) {
    try {
      const v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (err) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (err) {
      /* storage may be unavailable on file:// or private mode */
    }
  }

  /* ================================================================== */
  /*  INPUT                                                              */
  /* ================================================================== */

  class InputManager {
    constructor() {
      this.enabled = false;
      this.kbHeld = [freshHeld(), freshHeld()];
      this.kbQueue = [freshQueues(), freshQueues()];
      this.tHeld = [freshHeld(), freshHeld()];
      this.tQueue = [freshQueues(), freshQueues()];
      this.tCounts = [{}, {}];

      this.onKeyDown = this.onKeyDown.bind(this);
      this.onKeyUp = this.onKeyUp.bind(this);
      window.addEventListener('keydown', this.onKeyDown, { passive: false });
      window.addEventListener('keyup', this.onKeyUp);
    }

    setEnabled(enabled) {
      this.enabled = !!enabled;
      if (!this.enabled) this.reset();
    }

    reset() {
      for (let p = 0; p < 2; p++) {
        this.kbHeld[p] = freshHeld();
        this.kbQueue[p] = freshQueues();
        this.tHeld[p] = freshHeld();
        this.tQueue[p] = freshQueues();
        this.tCounts[p] = {};
      }
    }

    onKeyDown(e) {
      if (!this.enabled) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const map = KEYMAP[e.code];
      if (!map) return;
      e.preventDefault();
      if (e.repeat) return;
      const player = map[0];
      const control = map[1];
      if (HOLD_CONTROLS[control]) this.kbHeld[player][control] = true;
      else this.kbQueue[player][control] = true;
    }

    onKeyUp(e) {
      const map = KEYMAP[e.code];
      if (!map) return;
      const player = map[0];
      const control = map[1];
      if (HOLD_CONTROLS[control]) this.kbHeld[player][control] = false;
    }

    touchDown(player, control) {
      const counts = this.tCounts[player];
      const prev = counts[control] || 0;
      if (HOLD_CONTROLS[control]) {
        this.tHeld[player][control] = true;
      } else if (prev === 0) {
        this.tQueue[player][control] = true;
      }
      counts[control] = prev + 1;
    }

    touchUp(player, control) {
      const counts = this.tCounts[player];
      const prev = counts[control] || 0;
      if (prev <= 1) {
        counts[control] = 0;
        if (HOLD_CONTROLS[control]) this.tHeld[player][control] = false;
      } else {
        counts[control] = prev - 1;
      }
    }

    snapshot(player) {
      const kh = this.kbHeld[player];
      const th = this.tHeld[player];
      const kq = this.kbQueue[player];
      const tq = this.tQueue[player];
      const out = {
        left: kh.left || th.left,
        right: kh.right || th.right,
        guard: kh.guard || th.guard,
        jump: kq.jump || tq.jump,
        light: kq.light || tq.light,
        heavy: kq.heavy || tq.heavy,
        skill: kq.skill || tq.skill,
        dash: kq.dash || tq.dash,
        near: kq.near || tq.near,
        far: kq.far || tq.far,
        downFar: kq.downFar || tq.downFar,
        guardSkill: kq.guardSkill || tq.guardSkill
      };
      this.kbQueue[player] = freshQueues();
      this.tQueue[player] = freshQueues();
      return out;
    }
  }

  /* ================================================================== */
  /*  GAME APP                                                           */
  /* ================================================================== */

  class GameApp {
    constructor() {
      this.screen = 'title';
      this.mode = 'pvp';
      this.difficulty = 'normal';

      this.p1Cursor = 0;
      this.p2Cursor = 1;
      this.p1Locked = false;
      this.p2Locked = false;
      this.cpuSpinning = false;
      this.cpuLocked = false;

      this.currentIds = [IDS[0], IDS[1]];
      this.battle = null;
      this.paused = false;
      this.resultShown = false;

      this.acc = 0;
      this.lastTime = 0;
      this.hudLag = [1, 1];
      this.hudTimerText = '';
      this.hudRoundText = '';
      this.previewCache = { p1: null, p2: null };

      this.bannerTimer = null;
      this.autoStartTimer = null;
      this.cpuSpinTimer = null;
      this.cpuPickTimer = null;

      this.touchEnabled = false;
      this.muted = false;
      this.activePointers = new Map();
      this.el = {};
      this.input = new InputManager();
      this._loopBound = this._loop.bind(this);

      this.songAudio = null;
      this.ultActive = false;
      this.ultVolume = 0.82;
      this.songPausedByGame = false;
      this.ultLines = [];
    }

    init() {
      this.el.app = $('app');
      this.muted = readStore('sbkd_muted', '0') === '1';
      this.touchEnabled = this.readTouchPreference();
      this.cacheDom();
      this.setupSongAudio();
      SBKD.Art.prepareStage();
      this.buildCast();
      this.buildCards();
      this.bindEvents();
      this.fit();
      SBKD.Audio.setMuted(this.muted);
      this.applySoundUI();
      this.applyTouchMode();
      this.showScreen('title');
      this.updateSelectUI();
      this.lastTime = performance.now();
      requestAnimationFrame(this._loopBound);
    }

    readTouchPreference() {
      const qs = new URLSearchParams(window.location.search);
      const q = qs.get('touch');
      if (q === '1') return true;
      if (q === '0') return false;
      const stored = readStore('sbkd_touch', null);
      if (stored === '1') return true;
      if (stored === '0') return false;
      return window.matchMedia('(pointer: coarse)').matches ||
        (navigator.maxTouchPoints || 0) > 0 ||
        'ontouchstart' in window;
    }

    cacheDom() {
      const e = this.el;
      e.quickBar = $('quick-bar');
      e.soundBtn = $('sound-btn');
      e.fullscreenBtn = $('fullscreen-btn');

      e.btnPvp = $('btn-pvp');
      e.btnCpu = $('btn-cpu');
      e.btnHelp = $('btn-help');
      e.titleTouchBtn = $('title-touch-btn');

      e.selBack = $('select-back');
      e.modeLabel = $('select-mode-label');
      e.cardsGrid = $('cards-grid');
      e.infoTitle = $('mode-title');
      e.infoDesc = $('mode-desc');
      e.difficultyBox = $('difficulty-box');
      e.diffChips = Array.from(document.querySelectorAll('.diff-chip'));
      e.startBtn = $('start-btn');
      e.selectStatus = $('select-status');
      e.helpModal = $('help-modal');
      e.helpClose = $('help-close');
      e.helpCloseBottom = $('help-close-bottom');

      e.panels = [1, 2].map((n) => ({
        root: $('panel-p' + n),
        preview: $('preview-p' + n),
        name: $('name-p' + n),
        role: $('role-p' + n),
        title: $('title-p' + n),
        quote: $('quote-p' + n),
        stats: $('stats-p' + n),
        special: $('special-p' + n),
        lock: $('lock-p' + n),
        turn: $('turn-p' + n)
      }));

      e.screens = {
        title: $('screen-title'),
        select: $('screen-select'),
        battle: $('screen-battle')
      };
      e.canvas = $('game-canvas');
      e.ctx = e.canvas.getContext('2d');

      e.hp = [$('hud-hp-p1'), $('hud-hp-p2')];
      e.lag = [$('hud-lag-p1'), $('hud-lag-p2')];
      e.energy = [$('hud-energy-p1'), $('hud-energy-p2')];
      e.hudSides = [$('hud-p1'), $('hud-p2')];
      e.name = [$('hud-name-p1'), $('hud-name-p2')];
      e.role = [$('hud-role-p1'), $('hud-role-p2')];
      e.tag = [$('hud-tag-p1'), $('hud-tag-p2')];
      e.special = [$('hud-special-p1'), $('hud-special-p2')];
      e.face = [$('hud-face-p1'), $('hud-face-p2')];
      e.pips = [
        Array.from($('hud-pips-p1').querySelectorAll('.pip')),
        Array.from($('hud-pips-p2').querySelectorAll('.pip'))
      ];
      e.timer = $('hud-timer');
      e.round = $('hud-round');
      e.banner = $('banner');
      e.bannerMain = $('banner-main');
      e.bannerSub = $('banner-sub');
      e.combos = [
        { root: $('combo-p1'), num: $('combo-p1').querySelector('.combo-num') },
        { root: $('combo-p2'), num: $('combo-p2').querySelector('.combo-num') }
      ];
      e.battleHelp = $('battle-help');
      e.helpP1 = $('help-p1');
      e.helpP2 = $('help-p2');
      e.battleTools = $('battle-tools');
      e.pauseBtn = $('pause-btn');
      e.battleSoundBtn = $('battle-sound-btn');
      e.battleFullscreenBtn = $('battle-fullscreen-btn');
      e.touchBtn = $('touch-btn');
      e.touchControls = $('touch-controls');
      e.touchButtons = Array.from(document.querySelectorAll('#touch-controls [data-control]'));
      e.touchActions = Array.from(document.querySelectorAll('#touch-controls .touch-actions'));
      e.touchSets = Array.from(document.querySelectorAll('#touch-controls .touch-set'));
      e.ultOverlay = $('ult-overlay');
      e.ultLyrics = $('ult-lyrics');

      e.pauseOverlay = $('pause-overlay');
      e.resumeBtn = $('resume-btn');
      e.restartBtn = $('restart-btn');
      e.pauseSelectBtn = $('pause-select-btn');
      e.pauseTitleBtn = $('pause-title-btn');

      e.resultOverlay = $('result-overlay');
      e.resultPortrait = $('result-portrait');
      e.resultKicker = $('result-kicker');
      e.resultTitle = $('result-title');
      e.resultSub = $('result-sub');
      e.resultScore = $('result-score');
      e.rematchBtn = $('rematch-btn');
      e.resultSelectBtn = $('result-select-btn');
      e.resultTitleBtn = $('result-title-btn');

      e.cardEls = {};
    }

    /* ----------------------------- audio ----------------------------- */

    setupSongAudio() {
      try {
        this.songAudio = new Audio();
        this.songAudio.preload = 'auto';
        this.songAudio.volume = this.muted ? 0 : 0.82;
        const wf = SBKD.CHARACTERS.winfei;
        if (wf && wf.moves.skill && wf.moves.skill.audio) {
          this.songAudio.src = wf.moves.skill.audio;
          this.songAudio.load();
        }
      } catch (err) {
        this.songAudio = null;
      }
    }

    /* ----------------------------- setup ----------------------------- */

    buildCast() {
      IDS.forEach((id) => {
        const canvas = $('cast-' + id);
        if (canvas) SBKD.Art.drawPortrait(canvas, id, { variant: 'cast' });
      });
    }

    buildCards() {
      const e = this.el;
      e.cardsGrid.innerHTML = '';
      IDS.forEach((id) => {
        const c = SBKD.CHARACTERS[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'char-card';
        btn.dataset.char = id;
        btn.setAttribute('aria-label', c.name + '，' + c.role + '，' + c.special);
        btn.innerHTML =
          '<div class="char-card-badges">' +
          '<span class="badge badge-p1">1P</span><span class="badge badge-p2">2P</span>' +
          '</div>' +
          '<canvas width="144" height="142"></canvas>' +
          '<span class="char-card-name">' + c.name + '</span>' +
          '<span class="char-card-role">' + c.role + ' · ' + c.special + '</span>';
        const canvas = btn.querySelector('canvas');
        SBKD.Art.drawPortrait(canvas, id, { variant: 'card' });
        btn.addEventListener('click', () => this.onCardClick(id));
        e.cardsGrid.appendChild(btn);
        e.cardEls[id] = btn;
      });
    }

    /* ----------------------------- scaling --------------------------- */

    fit() {
      const s = Math.min(window.innerWidth / SBKD.WIDTH, window.innerHeight / SBKD.HEIGHT);
      this.el.app.style.setProperty('--scale', String(s));
    }

    blurActive() {
      try {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      } catch (err) {
        /* ignore */
      }
    }

    /* ---------------------------- screens ---------------------------- */

    showScreen(name) {
      this.screen = name;
      this.el.app.dataset.screen = name;
      ['title', 'select', 'battle'].forEach((n) => {
        this.el.screens[n].classList.toggle('active', n === name);
      });
      this.blurActive();
    }

    openHelp() {
      SBKD.Audio.sfx('select');
      this.el.helpModal.classList.remove('hidden');
      this.blurActive();
    }

    closeHelp() {
      if (this.el.helpModal.classList.contains('hidden')) return;
      SBKD.Audio.sfx('back');
      this.el.helpModal.classList.add('hidden');
      this.blurActive();
    }

    openSelect(mode) {
      this.clearSelectionTimers();
      this.mode = mode;
      this.p1Locked = false;
      this.p2Locked = false;
      this.cpuLocked = false;
      this.cpuSpinning = false;
      if (this.mode === 'pvp' && this.p1Cursor === this.p2Cursor) {
        this.p2Cursor = (this.p1Cursor + 1) % IDS.length;
      }
      this.input.setEnabled(false);
      this.clearTouchVisuals();
      this.hideOverlays();
      this.showScreen('select');
      this.updateSelectUI();
    }

    backToTitle() {
      this.clearSelectionTimers();
      this.clearAutoStart();
      this.paused = false;
      this.resultShown = false;
      this.battle = null;
      this.stopUltSong();
      this.input.setEnabled(false);
      this.input.reset();
      this.clearTouchVisuals();
      this.hideOverlays();
      this.hideBanner();
      this.el.helpModal.classList.add('hidden');
      this.showScreen('title');
      SBKD.Audio.sfx('back');
    }

    backToSelect() {
      const ids = this.currentIds;
      this.clearSelectionTimers();
      this.clearAutoStart();
      this.paused = false;
      this.resultShown = false;
      this.battle = null;
      this.stopUltSong();
      this.input.setEnabled(false);
      this.input.reset();
      this.clearTouchVisuals();
      this.hideOverlays();
      this.hideBanner();
      this.p1Cursor = Math.max(0, IDS.indexOf(ids[0]));
      this.p2Cursor = Math.max(0, IDS.indexOf(ids[1]));
      this.p1Locked = false;
      this.p2Locked = false;
      this.cpuLocked = false;
      this.cpuSpinning = false;
      this.showScreen('select');
      this.updateSelectUI();
      SBKD.Audio.sfx('back');
    }

    hideOverlays() {
      this.el.pauseOverlay.classList.add('hidden');
      this.el.resultOverlay.classList.add('hidden');
    }

    hideBanner() {
      if (this.bannerTimer) {
        clearTimeout(this.bannerTimer);
        this.bannerTimer = null;
      }
      this.el.banner.classList.remove('show');
    }

    /* --------------------------- selection --------------------------- */

    updateSelectUI() {
      const e = this.el;
      const c1 = SBKD.CHARACTERS[IDS[this.p1Cursor]];
      const c2 = SBKD.CHARACTERS[IDS[this.p2Cursor]];

      this.refreshPanel(0, c1);
      this.refreshPanel(1, c2);

      const cpu = this.mode === 'cpu';
      const p2Active = cpu ? this.cpuSpinning : !this.p2Locked;

      e.panels[0].root.classList.toggle('is-turn', !this.p1Locked);
      e.panels[0].root.classList.toggle('is-locked', this.p1Locked);
      e.panels[1].root.classList.toggle('is-turn', p2Active);
      e.panels[1].root.classList.toggle('is-locked', this.p2Locked);

      e.panels[0].turn.textContent = this.p1Locked ? '已锁定' : '选择中';
      e.panels[0].turn.classList.toggle('on', !this.p1Locked);
      e.panels[1].turn.textContent = cpu
        ? (this.p2Locked ? '电脑已锁定' : (this.cpuSpinning ? '电脑选择中…' : '等待 1P'))
        : (this.p2Locked ? '已锁定' : '选择中');
      e.panels[1].turn.classList.toggle('on', p2Active);

      const lock1 = e.panels[0].lock;
      lock1.disabled = false;
      lock1.classList.toggle('locked', this.p1Locked);
      lock1.textContent = this.p1Locked ? '✓ 已锁定 · 点击取消' : '锁定 1P';

      const lock2 = e.panels[1].lock;
      if (cpu) {
        lock2.disabled = true;
        lock2.classList.toggle('locked', this.p2Locked);
        if (this.p2Locked) lock2.textContent = '✓ 电脑已锁定';
        else if (this.cpuSpinning) lock2.textContent = '电脑选择中…';
        else lock2.textContent = '等待 1P 锁定';
      } else {
        lock2.disabled = false;
        lock2.classList.toggle('locked', this.p2Locked);
        lock2.textContent = this.p2Locked ? '✓ 已锁定 · 点击取消' : '锁定 2P';
      }

      // cards
      IDS.forEach((id, idx) => {
        const card = e.cardEls[id];
        if (!card) return;
        const p1On = this.p1Cursor === idx;
        const p2On = this.p2Cursor === idx;
        card.classList.toggle('p1-cursor', p1On);
        card.classList.toggle('p2-cursor', p2On);
        card.classList.toggle('p1-locked', p1On && this.p1Locked);
        card.classList.toggle('p2-locked', p2On && this.p2Locked);
        card.setAttribute('aria-pressed', p1On || p2On ? 'true' : 'false');
        const b1 = card.querySelector('.badge-p1');
        const b2 = card.querySelector('.badge-p2');
        b1.textContent = p1On ? ('1P' + (this.p1Locked ? ' ✓' : '')) : '1P';
        if (cpu) b2.textContent = p2On ? ('CPU' + (this.p2Locked ? ' ✓' : '')) : 'CPU';
        else b2.textContent = p2On ? ('2P' + (this.p2Locked ? ' ✓' : '')) : '2P';
      });

      // mode + difficulty
      const diff = SBKD.DIFFICULTIES[this.difficulty];
      e.modeLabel.textContent = cpu ? ('人机对战 · ' + diff.label) : '双人对战';
      e.infoTitle.textContent = cpu ? '人机对战' : '双人对战';
      e.infoDesc.textContent = cpu ? ('单人挑战 · 电脑 ' + diff.label) : '本地同屏 · 三局两胜';
      e.difficultyBox.classList.toggle('hidden', !cpu);
      e.diffChips.forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.difficulty === this.difficulty);
      });

      const both = this.p1Locked && this.p2Locked;
      e.startBtn.disabled = !both;

      let status;
      if (both) status = '准备开打！点击按钮可立即开始';
      else if (cpu) {
        if (!this.p1Locked) status = '1P 选择角色 · 点击卡片';
        else if (this.cpuSpinning) status = '电脑正在挑选对手…';
        else status = '等待电脑选择…';
      } else if (!this.p1Locked && !this.p2Locked) status = '等待双方锁定角色';
      else if (!this.p1Locked) status = '1P 选择角色';
      else status = '等待 2P 锁定角色';
      e.selectStatus.textContent = status;
    }

    refreshPanel(player, char) {
      const key = 'p' + (player + 1);
      const panel = this.el.panels[player];
      if (this.previewCache[key] !== char.id) {
        SBKD.Art.drawPortrait(panel.preview, char.id, { variant: 'preview' });
        panel.name.textContent = char.name;
        panel.role.textContent = char.role;
        panel.title.textContent = char.title;
        panel.quote.textContent = '“' + char.quote + '”';
        panel.special.textContent = char.special;
        const spBox = panel.special.closest('.panel-special');
        if (spBox) {
          const kindEl = spBox.querySelector('span');
          const costEl = spBox.querySelector('em');
          const isUlt = !!(char.moves.skill && char.moves.skill.isUltimate);
          if (kindEl) kindEl.textContent = char.id === 'lixian' ? '双' : (isUlt ? '主' : '必杀');
          if (costEl) costEl.textContent = (char.moves.skill ? char.moves.skill.cost : 40) + ' 气';
        }
        let html = '';
        ['power', 'speed', 'technique'].forEach((stat) => {
          html += '<div class="stat-row"><span class="stat-label">' + SBKD.STAT_LABELS[stat] + '</span><div class="stat-pips">';
          for (let i = 0; i < 5; i++) {
            html += '<span class="stat-pip' + (i < char.stats[stat] ? ' on' : '') + '"></span>';
          }
          html += '</div></div>';
        });
        panel.stats.innerHTML = html;
        this.previewCache[key] = char.id;
      }
    }

    setPCursor(player, index) {
      if (this.screen !== 'select') return;
      index = ((index % IDS.length) + IDS.length) % IDS.length;
      if (player === 0) {
        if (this.p1Locked) return;
        if (this.p1Cursor === index) return;
        this.p1Cursor = index;
      } else {
        if (this.mode === 'cpu' || this.p2Locked) return;
        if (this.p2Cursor === index) return;
        this.p2Cursor = index;
      }
      this.clearAutoStart();
      SBKD.Audio.sfx('select');
      this.updateSelectUI();
    }

    onCardClick(id) {
      if (this.screen !== 'select') return;
      const idx = IDS.indexOf(id);
      if (idx < 0) return;
      if (!this.p1Locked) {
        this.setPCursor(0, idx);
        return;
      }
      if (this.mode === 'pvp' && !this.p2Locked) {
        this.setPCursor(1, idx);
      }
    }

    toggleLock(player) {
      if (this.screen !== 'select') return;
      if (player === 0) {
        if (this.p1Locked) {
          this.p1Locked = false;
          this.clearSelectionTimers();
          this.cpuLocked = false;
          this.p2Locked = false;
          SBKD.Audio.sfx('back');
        } else {
          this.p1Locked = true;
          SBKD.Audio.sfx('confirm');
          if (this.mode === 'cpu') {
            this.startCpuPick();
          } else if (this.p2Locked) {
            this.scheduleAutoStart();
          }
        }
      } else {
        if (this.mode === 'cpu') return;
        if (this.p2Locked) {
          this.p2Locked = false;
          this.clearAutoStart();
          SBKD.Audio.sfx('back');
        } else {
          this.p2Locked = true;
          SBKD.Audio.sfx('confirm');
          if (this.p1Locked) this.scheduleAutoStart();
        }
      }
      this.updateSelectUI();
    }

    clearAutoStart() {
      if (this.autoStartTimer) {
        clearTimeout(this.autoStartTimer);
        this.autoStartTimer = null;
      }
    }

    clearCpuPick() {
      if (this.cpuSpinTimer) {
        clearInterval(this.cpuSpinTimer);
        this.cpuSpinTimer = null;
      }
      if (this.cpuPickTimer) {
        clearTimeout(this.cpuPickTimer);
        this.cpuPickTimer = null;
      }
      this.cpuSpinning = false;
    }

    clearSelectionTimers() {
      this.clearAutoStart();
      this.clearCpuPick();
    }

    startCpuPick() {
      this.clearCpuPick();
      this.clearAutoStart();
      this.cpuSpinning = true;
      this.cpuLocked = false;
      this.p2Locked = false;

      const candidates = IDS.filter((id) => id !== IDS[this.p1Cursor]);
      const pool = candidates.length ? candidates : IDS.slice();
      this.cpuSpinTimer = setInterval(() => {
        if (!this.cpuSpinning || this.screen !== 'select') return;
        const choice = pool[Math.floor(Math.random() * pool.length)];
        this.p2Cursor = IDS.indexOf(choice);
        this.updateSelectUI();
      }, 80);

      const spinTimer = this.cpuSpinTimer;
      this.cpuPickTimer = setTimeout(() => {
        if (this.cpuSpinTimer === spinTimer) {
          clearInterval(spinTimer);
          this.cpuSpinTimer = null;
        }
        this.cpuPickTimer = null;
        if (this.screen !== 'select' || !this.p1Locked) return;
        this.cpuSpinning = false;
        const choice = pool[Math.floor(Math.random() * pool.length)];
        this.p2Cursor = IDS.indexOf(choice);
        this.cpuLocked = true;
        this.p2Locked = true;
        SBKD.Audio.sfx('confirm');
        this.updateSelectUI();
        this.scheduleAutoStart();
      }, 820);

      this.updateSelectUI();
    }

    scheduleAutoStart() {
      this.clearAutoStart();
      if (!(this.p1Locked && this.p2Locked)) return;
      this.autoStartTimer = setTimeout(() => {
        this.autoStartTimer = null;
        if (this.screen !== 'select' || !this.p1Locked || !this.p2Locked) return;
        this.beginBattle([IDS[this.p1Cursor], IDS[this.p2Cursor]]);
      }, 680);
    }

    onStartClick() {
      if (this.screen !== 'select' || !this.p1Locked || !this.p2Locked) return;
      SBKD.Audio.sfx('confirm');
      this.clearSelectionTimers();
      this.beginBattle([IDS[this.p1Cursor], IDS[this.p2Cursor]]);
    }

    /* ----------------------------- battle ---------------------------- */

    beginBattle(ids) {
      const p1 = ids[0] || IDS[0];
      const p2 = ids[1] || IDS[1];
      this.currentIds = [p1, p2];
      this.clearSelectionTimers();
      this.hideBanner();
      this.hideOverlays();
      this.paused = false;
      this.resultShown = false;
      this.stopUltSong();

      this.battle = new SBKD.Battle({
        p1: p1,
        p2: p2,
        mode: this.mode,
        difficulty: this.difficulty,
        onEvent: (type, payload) => this.onBattleEvent(type, payload)
      });

      this.hudLag = [1, 1];
      this.hudTimerText = '';
      this.hudRoundText = '';
      this.el.touchControls.classList.toggle('pvp', this.mode === 'pvp');
      this.el.touchControls.classList.toggle('solo', this.mode === 'cpu');
      this.setupBattleHud();
      this.showScreen('battle');
      this.input.reset();
      this.input.setEnabled(true);
      this.acc = 0;
      this.lastTime = performance.now();
      this.battle.start();
    }

    setupBattleHud() {
      const b = this.battle;
      const e = this.el;
      for (let i = 0; i < 2; i++) {
        const c = b.fighters[i].char;
        const sp = c.moves.skill;
        SBKD.Art.drawPortrait(e.face[i], c.id, { variant: 'face' });
        e.name[i].textContent = c.name;
        e.role[i].textContent = c.role;
        e.tag[i].textContent = i === 0 ? '1P' : (this.mode === 'cpu' ? 'CPU' : '2P');
        e.special[i].textContent = c.special + ' · ' + (sp ? sp.cost : 40) + '气';
        e.hudSides[i].classList.toggle('meter-full', !!(sp && sp.isUltimate));
        e.hp[i].style.width = '100%';
        e.lag[i].style.width = '100%';
        e.energy[i].style.width = '0%';
        e.pips[i].forEach((pip) => pip.classList.remove('on'));
        e.combos[i].root.classList.remove('show');
        e.combos[i].num.textContent = '0';
      }
      e.helpP1.textContent = this.helpTextFor(0);
      e.helpP2.textContent = this.helpTextFor(1);
      e.round.textContent = 'ROUND 1';
      e.timer.textContent = String(SBKD.ROUND_TIME);
      e.timer.classList.remove('low');
      this.hudLag = [1, 1];
      this.setupTouchAbilities();
    }

    helpTextFor(i) {
      const c = this.battle.fighters[i].char;
      if (i === 0) {
        if (c.id === 'lixian') return '1P：F/G 攻击 · R 六段近战 · E 冰锥 · Z 冰棱锁链 · Q 冰壳 · H 双大招(100气) · T 冲刺';
        return c.id === 'winfei'
          ? '1P：F/G 攻击 · R 近战 · E 远程 · Q 防御技 · H 主唱(100气) · T 冲刺'
          : '1P：A/D 移动 · W 跳 · S 防御 · F 轻击 · G 重击 · H 必杀 · T 冲刺';
      }
      if (this.mode === 'cpu') {
        return 'CPU：自动战斗 · 难度：' + SBKD.DIFFICULTIES[this.difficulty].label;
      }
      if (c.id === 'lixian') return '2P：J/K 攻击 · U 六段近战 · O 冰锥 · M 冰棱锁链 · P 冰壳 · L 双大招(100气) · I 冲刺';
      return c.id === 'winfei'
        ? '2P：J/K 攻击 · U 近战 · O 远程 · P 防御技 · L 主唱(100气) · I 冲刺'
        : '2P：←/→ 移动 · ↑ 跳 · ↓ 防御 · J 轻击 · K 重击 · L 必杀 · I 冲刺';
    }

    setupTouchAbilities() {
      const b = this.battle;
      const e = this.el;
      if (!b) return;
      for (let p = 0; p < 2; p++) {
        const wrapper = e.touchActions[p];
        if (!wrapper) continue;
        const id = b.fighters[p] && b.fighters[p].char.id;
        const isWin = id === 'winfei';
        const isLi = id === 'lixian';
        wrapper.classList.toggle('extra-active', isWin || isLi);
        if (e.touchSets[p]) {
          e.touchSets[p].classList.toggle('winfei-set', isWin);
          e.touchSets[p].classList.toggle('lixian-set', isLi);
        }
        const skillBtn = wrapper.querySelector('[data-control="skill"]');
        if (skillBtn) {
          skillBtn.classList.toggle('act-ult', isWin || isLi);
          const label = skillBtn.querySelector('.act-label');
          const text = isLi ? '双大招' : (isWin ? '主唱' : '必杀');
          if (label) label.textContent = text;
          else skillBtn.textContent = text;
        }
        const guardBtn = wrapper.querySelector('[data-control="guardSkill"]');
        if (guardBtn) {
          const label = guardBtn.querySelector('.act-label');
          if (label) label.textContent = isLi ? '冰壳' : (isWin ? '防御' : '防御');
        }
        const nearBtn = wrapper.querySelector('[data-control="near"]');
        if (nearBtn) {
          const label = nearBtn.querySelector('.act-label');
          if (label) label.textContent = isLi ? '连击' : '近战';
        }
        const farBtn = wrapper.querySelector('[data-control="far"]');
        if (farBtn) {
          const label = farBtn.querySelector('.act-label');
          if (label) label.textContent = isLi ? '冰锥' : '远程';
        }
        const downFarBtn = wrapper.querySelector('[data-control="downFar"]');
        if (downFarBtn) {
          downFarBtn.style.display = isLi ? '' : 'none';
          const label = downFarBtn.querySelector('.act-label');
          if (label) label.textContent = '冰链';
        }
      }
    }

    updateTouchCooldowns(b) {
      const e = this.el;
      for (let i = 0; i < e.touchButtons.length; i++) {
        const btn = e.touchButtons[i];
        const ctrl = btn.dataset.control;
        if (ctrl !== 'near' && ctrl !== 'far' && ctrl !== 'downFar' && ctrl !== 'guardSkill') continue;
        const pl = parseInt(btn.dataset.player, 10) || 0;
        if (this.mode === 'cpu' && pl === 1) {
          btn.classList.remove('cooling');
          continue;
        }
        const f = b.fighters[pl];
        const cd = (f && f.cooldowns && f.cooldowns[ctrl]) || 0;
        btn.classList.toggle('cooling', cd > 0);
      }
    }

    onBattleEvent(type, payload) {
      if (!this.battle) return;
      if (type === 'roundStart') {
        if (this.ultActive) this.stopUltSong();
        this.hudLag = [1, 1];
        this.el.combos[0].root.classList.remove('show');
        this.el.combos[1].root.classList.remove('show');
        this.showBanner(
          'ROUND ' + payload.round,
          payload.round >= 3 ? '决胜局 · 三局两胜' : '三局两胜 · 准备开打',
          'round',
          1280
        );
        SBKD.Audio.sfx('round');
      } else if (type === 'fightStart') {
        this.showBanner('FIGHT!', 'ROUND ' + payload.round, 'fight', 820);
        SBKD.Audio.sfx('fight');
      } else if (type === 'liUltStage') {
        this.startLiUltStage(payload);
      } else if (type === 'ultStart') {
        this.startUltSong(payload);
      } else if (type === 'ultEnd') {
        this.stopUltSong();
      } else if (type === 'roundEnd') {
        let text = 'K.O.';
        let sub = '';
        let variant = 'ko';
        if (payload.reason === 'ko') {
          sub = payload.winnerIndex >= 0
            ? (this.battle.fighters[payload.winnerIndex].char.name + ' 拿下本回合')
            : '';
        } else if (payload.winnerIndex < 0) {
          text = 'DRAW';
          variant = 'draw';
          sub = '时间到 · 双方血量相同';
        } else {
          text = 'TIME UP';
          variant = 'time';
          sub = this.battle.fighters[payload.winnerIndex].char.name + ' 血量领先';
        }
        this.showBanner(text, sub, variant, 1550);
      } else if (type === 'matchEnd') {
        this.showResult(payload);
      }
    }

    showBanner(text, sub, variant, duration) {
      if (this.bannerTimer) clearTimeout(this.bannerTimer);
      const bn = this.el.banner;
      this.el.bannerMain.textContent = text;
      this.el.bannerSub.textContent = sub || '';
      bn.className = 'banner';
      void bn.offsetWidth;
      bn.classList.add('show', 'v-' + variant);
      this.bannerTimer = setTimeout(() => {
        bn.classList.remove('show');
        this.bannerTimer = null;
      }, duration || 1200);
    }

    showResult(payload) {
      if (!this.battle) return;
      this.resultShown = true;
      this.input.setEnabled(false);
      this.input.reset();
      this.clearTouchVisuals();
      this.blurActive();

      const b = this.battle;
      const wi = payload.winnerIndex;
      const c = b.fighters[wi].char;
      SBKD.Art.drawPortrait(this.el.resultPortrait, c.id, { variant: 'preview' });
      this.el.resultKicker.textContent = this.mode === 'cpu'
        ? (wi === 0 ? 'YOU WIN · 单人挑战' : 'CPU WIN · 再来一局')
        : (wi === 0 ? 'PLAYER 1 WIN' : 'PLAYER 2 WIN');
      this.el.resultTitle.textContent = c.name + ' 获胜！';
      this.el.resultSub.textContent = this.mode === 'cpu'
        ? ('三局两胜 · 难度：' + SBKD.DIFFICULTIES[this.difficulty].label)
        : '三局两胜 · 本地同屏';
      this.el.resultScore.innerHTML =
        '<span style="color:#ffc55c">' + payload.wins[0] + '</span>' +
        '<em>:</em>' +
        '<span style="color:#72e9ff">' + payload.wins[1] + '</span>';
      this.el.resultOverlay.classList.remove('hidden');
      this.stopUltSong();
      SBKD.Audio.sfx('win');
    }

    startLiUltStage(payload) {
      this.liUltActive = true;
      this.showBanner(payload.banner || payload.title, '李现 · 冰火双属性', 'ult', 1500);
      SBKD.Audio.sfx(payload.stage === 0 ? 'fire' : 'lightning');
      if (this.songAudio) {
        const src = payload.audio;
        this.songAudio.pause();
        if (src) {
          this.songAudio.src = src;
          this.songAudio.currentTime = 0;
          this.songAudio.load();
          this.songAudio.volume = this.muted ? 0 : (payload.audioVolume || 0.86);
          const p = this.songAudio.play();
          if (p && p.catch) p.catch(function () {});
        }
      }
    }

    startUltSong(payload) {
      this.ultActive = true;
      this.liUltActive = false;
      this.songPausedByGame = false;
      this.ultVolume = Math.min(1, payload.audioVolume || 0.82);
      if (this.el.app) this.el.app.classList.add('ult-active');
      SBKD.Audio.duckMusic(true);

      if (this.el.ultLyrics) {
        this.el.ultLyrics.innerHTML = '';
        this.ultLines = [];
        (payload.lyrics || []).forEach((line) => {
          const div = document.createElement('div');
          div.className = 'ult-lyric';
          div.textContent = line.text;
          this.el.ultLyrics.appendChild(div);
          this.ultLines.push({ el: div, line: line });
        });
      }
      if (this.el.ultOverlay) {
        this.el.ultOverlay.classList.add('show');
        this.el.ultOverlay.setAttribute('aria-hidden', 'false');
      }

      if (this.songAudio) {
        const wfAudio = SBKD.CHARACTERS.winfei.moves.skill.audio;
        this.songAudio.pause();
        if (payload.charId === 'winfei') {
          try {
            if (this.songAudio.getAttribute('src') !== wfAudio) {
              this.songAudio.src = wfAudio;
              this.songAudio.load();
            }
            this.songAudio.currentTime = 0;
            this.songAudio.volume = this.muted ? 0 : this.ultVolume;
            const p = this.songAudio.play();
            if (p && p.catch) p.catch(function () {});
          } catch (err) { /* audio unavailable: visual ultimate still runs */ }
        }
      }

      this.hideBanner();
      this.showBanner(payload.title || '海屿你', payload.subtitle || 'win飞 · 主唱', 'ult', 1400);
    }

    stopUltSong() {
      this.ultActive = false;
      this.liUltActive = false;
      this.songPausedByGame = false;
      if (this.songAudio) {
        try {
          this.songAudio.pause();
          this.songAudio.currentTime = 0;
        } catch (err) { /* ignore */ }
      }
      if (this.el.ultOverlay) {
        this.el.ultOverlay.classList.remove('show');
        this.el.ultOverlay.setAttribute('aria-hidden', 'true');
      }
      if (this.el.ultLyrics) this.el.ultLyrics.innerHTML = '';
      this.ultLines = [];
      if (this.el.app) this.el.app.classList.remove('ult-active');
      SBKD.Audio.duckMusic(false);
    }

    syncUltimateClock() {
      const b = this.battle;
      if (!b || b.phase !== 'ult' || !b.ult) return;
      const a = this.songAudio;
      if (!a || a.paused || a.readyState < 2) return;
      const t = a.currentTime;
      if (!b.ult.liUlt && t > b.ult.time && t < b.ult.duration) b.ult.time = t;
    }

    updateUltLyrics(b) {
      if (!b.ult || !this.ultLines || !this.ultLines.length) return;
      const t = b.ult.time;
      for (let i = 0; i < this.ultLines.length; i++) {
        const item = this.ultLines[i];
        const line = item.line;
        const el = item.el;
        if (!el) continue;
        if (t < line.start || t > line.end) {
          el.style.opacity = '0';
          continue;
        }
        const p = Math.max(0, Math.min(1, (t - line.start) / Math.max(0.01, line.end - line.start)));
        const fade = Math.min(1, p / 0.16, (1 - p) / 0.16);
        const dir = i % 2 === 0 ? 1 : -1;
        const drift = dir * (270 - p * 540);
        const bob = Math.sin(t * 1.8 + i * 1.7) * 8;
        el.style.opacity = String(Math.max(0, Math.min(1, fade)) * 0.96);
        el.style.transform = 'translate3d(' + drift.toFixed(1) + 'px, ' + (line.y + bob).toFixed(1) + 'px, 0)';
      }
    }

    pause() {
      if (this.screen !== 'battle' || !this.battle || this.resultShown || this.paused) return;
      this.paused = true;
      this.acc = 0;
      this.input.setEnabled(false);
      this.input.reset();
      this.clearTouchVisuals();
      if (this.ultActive && this.songAudio && !this.songAudio.paused) {
        try {
          this.songAudio.pause();
          this.songPausedByGame = true;
        } catch (err) { /* ignore */ }
      }
      this.blurActive();
      this.el.pauseOverlay.classList.remove('hidden');
      SBKD.Audio.sfx('select');
    }

    resume() {
      if (this.screen !== 'battle' || !this.battle || !this.paused) return;
      this.paused = false;
      this.el.pauseOverlay.classList.add('hidden');
      this.input.setEnabled(true);
      this.input.reset();
      this.clearTouchVisuals();
      if (this.songPausedByGame && this.ultActive && this.songAudio) {
        this.songPausedByGame = false;
        try {
          const p = this.songAudio.play();
          if (p && p.catch) p.catch(function () {});
        } catch (err) { /* ignore */ }
      }
      this.acc = 0;
      this.lastTime = performance.now();
      SBKD.Audio.sfx('select');
    }

    togglePause() {
      if (this.paused) this.resume();
      else this.pause();
    }

    restartBattle() {
      if (!this.battle) return;
      const ids = this.currentIds.slice();
      this.hideOverlays();
      this.input.setEnabled(false);
      this.input.reset();
      this.paused = false;
      this.resultShown = false;
      this.acc = 0;
      this.lastTime = performance.now();
      this.beginBattle(ids);
    }

    /* ----------------------------- HUD ------------------------------- */

    updateHUD() {
      const b = this.battle;
      if (!b) return;
      const e = this.el;

      for (let i = 0; i < 2; i++) {
        const f = b.fighters[i];
        const ratio = Math.max(0, Math.min(1, f.hp / f.maxHp));
        if (b.phase === 'intro') {
          this.hudLag[i] = 1;
        } else if (this.hudLag[i] > ratio) {
          this.hudLag[i] = Math.max(ratio, this.hudLag[i] - 0.0065);
        } else {
          this.hudLag[i] = ratio;
        }
        e.hp[i].style.width = (ratio * 100).toFixed(2) + '%';
        e.lag[i].style.width = (this.hudLag[i] * 100).toFixed(2) + '%';
        e.energy[i].style.width = (Math.max(0, Math.min(100, f.energy))).toFixed(1) + '%';

        for (let j = 0; j < e.pips[i].length; j++) {
          e.pips[i][j].classList.toggle('on', j < b.wins[i]);
        }

        const combo = b.combos[i];
        const showCombo = (b.phase === 'fight' || b.phase === 'ult') && combo.count >= 2;
        e.combos[i].root.classList.toggle('show', showCombo);
        if (showCombo) e.combos[i].num.textContent = String(combo.count);
      }

      if (b.phase === 'ult') this.updateUltLyrics(b);
      if (b.fighters.some((f) => f.char.id === 'winfei' || f.char.id === 'lixian')) this.updateTouchCooldowns(b);

      const timeText = String(Math.max(0, Math.ceil(b.timeLeft - 0.001)));
      if (timeText !== this.hudTimerText) {
        this.hudTimerText = timeText;
        e.timer.textContent = timeText;
      }
      e.timer.classList.toggle('low', b.phase === 'fight' && b.timeLeft <= 10.001);

      const roundText = b.round >= 3 ? 'FINAL ROUND' : ('ROUND ' + b.round);
      if (roundText !== this.hudRoundText) {
        this.hudRoundText = roundText;
        e.round.textContent = roundText;
      }
    }

    /* ----------------------------- loop ------------------------------ */

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.screen === 'battle' && this.battle) {
        try {
          if (!this.paused) {
            this.acc += dt;
            const STEP = 1 / 60;
            let steps = 0;
            while (this.acc >= STEP && steps < 5) {
              this.stepBattle();
              this.acc -= STEP;
              steps++;
            }
            if (steps >= 5) this.acc = 0;
          } else {
            this.acc = 0;
          }
          this.syncUltimateClock();
          this.battle.render(this.el.ctx);
          this.updateHUD();
        } catch (err) {
          if (window.console && console.error) console.error('[SBKD] loop error', err);
        }
      }

      requestAnimationFrame(this._loopBound);
    }

    stepBattle() {
      const b = this.battle;
      if (!b) return;
      const in1 = this.input.snapshot(0);
      const in2raw = this.input.snapshot(1);
      const in2 = this.mode === 'cpu' ? b.ai.think() : in2raw;
      b.update([in1, in2]);
    }

    /* --------------------------- touch / UI -------------------------- */

    applyTouchMode() {
      const e = this.el;
      if (!e.app) return;
      e.app.classList.toggle('touch-enabled', this.touchEnabled);
      e.app.classList.toggle('touch-disabled', !this.touchEnabled);
      if (e.titleTouchBtn) {
        e.titleTouchBtn.textContent = '触屏按键：' + (this.touchEnabled ? '开' : '关');
        e.titleTouchBtn.classList.toggle('on', this.touchEnabled);
      }
      if (e.touchBtn) {
        e.touchBtn.classList.toggle('active', this.touchEnabled);
        e.touchBtn.textContent = this.touchEnabled ? '触屏 ✓' : '触屏';
      }
      if (e.touchControls) {
        e.touchControls.setAttribute('aria-hidden', this.touchEnabled ? 'false' : 'true');
      }
    }

    toggleTouchMode() {
      this.touchEnabled = !this.touchEnabled;
      writeStore('sbkd_touch', this.touchEnabled ? '1' : '0');
      this.input.reset();
      this.clearTouchVisuals();
      this.applyTouchMode();
      SBKD.Audio.sfx('select');
    }

    applySoundUI() {
      const e = this.el;
      if (e.soundBtn) e.soundBtn.classList.toggle('off', this.muted);
      if (e.battleSoundBtn) e.battleSoundBtn.classList.toggle('off', this.muted);
    }

    toggleSound() {
      this.muted = !this.muted;
      writeStore('sbkd_muted', this.muted ? '1' : '0');
      SBKD.Audio.unlock();
      SBKD.Audio.setMuted(this.muted);
      if (this.songAudio) {
        try {
          this.songAudio.volume = this.muted ? 0 : (this.liUltActive ? 0.86 : this.ultVolume);
        } catch (err) { /* ignore */ }
      }
      this.applySoundUI();
    }

    toggleFullscreen() {
      SBKD.Audio.sfx('select');
      const doc = document;
      const root = doc.documentElement;
      const full = doc.fullscreenElement || doc.webkitFullscreenElement;
      if (!full) {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (!req) return;
        try {
          const p = req.call(root);
          if (p && p.then) {
            p.then(() => {
              if (screen.orientation && screen.orientation.lock) {
                try {
                  const op = screen.orientation.lock('landscape');
                  if (op && op.catch) op.catch(function () {});
                } catch (err) { /* orientation lock is optional */ }
              }
              setTimeout(() => this.fit(), 120);
            }).catch(function () {});
          }
        } catch (err) { /* fullscreen may be blocked on some browsers */ }
      } else {
        const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (exit) {
          try {
            const p = exit.call(doc);
            if (p && p.then) p.catch(function () {});
          } catch (err) { /* ignore */ }
        }
      }
    }

    clearTouchVisuals() {
      if (this.el.touchButtons) {
        this.el.touchButtons.forEach((b) => b.classList.remove('pressed'));
      }
      this.activePointers.clear();
    }

    onTouchPointerDown(e) {
      if (this.screen !== 'battle' || !this.touchEnabled || this.paused || this.resultShown) return;
      const btn = e.target && e.target.closest ? e.target.closest('button[data-control]') : null;
      if (!btn) return;
      const player = parseInt(btn.dataset.player, 10) || 0;
      if (this.mode === 'cpu' && player === 1) return;
      e.preventDefault();
      SBKD.Audio.unlock();
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (err) { /* synthetic events may not support capture */ }
      this.activePointers.set(e.pointerId, { player: player, control: btn.dataset.control, btn: btn });
      this.input.touchDown(player, btn.dataset.control);
      btn.classList.add('pressed');
    }

    onTouchPointerEnd(e) {
      const rec = this.activePointers.get(e.pointerId);
      if (!rec) return;
      this.activePointers.delete(e.pointerId);
      this.input.touchUp(rec.player, rec.control);
      let stillUsed = false;
      this.activePointers.forEach((other) => {
        if (other.btn === rec.btn) stillUsed = true;
      });
      if (!stillUsed) rec.btn.classList.remove('pressed');
    }

    /* --------------------------- key / events ------------------------ */

    onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code;

      if (!this.el.helpModal.classList.contains('hidden')) {
        if (code === 'Escape') {
          e.preventDefault();
          if (!e.repeat) this.closeHelp();
        }
        return;
      }

      if (this.screen === 'title') {
        if (e.repeat) return;
        if (code === 'Digit1' || code === 'Numpad1') {
          e.preventDefault();
          SBKD.Audio.unlock();
          this.openSelect('pvp');
        } else if (code === 'Digit2' || code === 'Numpad2') {
          e.preventDefault();
          SBKD.Audio.unlock();
          this.openSelect('cpu');
        } else if (code === 'KeyH') {
          e.preventDefault();
          SBKD.Audio.unlock();
          this.openHelp();
        }
        return;
      }

      if (this.screen === 'select') {
        if (code === 'Escape') {
          e.preventDefault();
          if (e.repeat) return;
          this.clearSelectionTimers();
          this.backToTitle();
          return;
        }
        if (e.repeat) return;

        if (code === 'KeyA') {
          e.preventDefault();
          this.setPCursor(0, wrapDelta(this.p1Cursor, -1, IDS.length));
        } else if (code === 'KeyD') {
          e.preventDefault();
          this.setPCursor(0, wrapDelta(this.p1Cursor, 1, IDS.length));
        } else if (code === 'KeyF') {
          e.preventDefault();
          this.toggleLock(0);
        } else if (code === 'ArrowLeft') {
          e.preventDefault();
          if (this.mode === 'pvp') this.setPCursor(1, wrapDelta(this.p2Cursor, -1, IDS.length));
        } else if (code === 'ArrowRight') {
          e.preventDefault();
          if (this.mode === 'pvp') this.setPCursor(1, wrapDelta(this.p2Cursor, 1, IDS.length));
        } else if (code === 'KeyJ') {
          e.preventDefault();
          if (this.mode === 'pvp') this.toggleLock(1);
        } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          e.preventDefault();
          if (this.p1Locked && this.p2Locked) this.onStartClick();
          else if (!this.p1Locked) this.toggleLock(0);
        }
        return;
      }

      if (this.screen === 'battle') {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          if (e.repeat) return;
          this.togglePause();
        }
      }
    }

    bindEvents() {
      const e = this.el;

      // unlock audio on the first gesture (idempotent)
      window.addEventListener('pointerdown', function () { SBKD.Audio.unlock(); }, { capture: true, passive: true });
      window.addEventListener('keydown', function () { SBKD.Audio.unlock(); }, { capture: true });

      window.addEventListener('keydown', (ev) => this.onKeyDown(ev), { passive: false });
      window.addEventListener('resize', () => this.fit());
      window.addEventListener('orientationchange', () => {
        setTimeout(() => this.fit(), 120);
        setTimeout(() => this.fit(), 450);
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => this.fit());
      }
      document.addEventListener('fullscreenchange', () => {
        setTimeout(() => this.fit(), 60);
      });
      window.addEventListener('blur', () => {
        this.input.reset();
        this.clearTouchVisuals();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.screen === 'battle' && this.battle && !this.paused && !this.resultShown) {
          this.pause();
        }
      });

      // title
      e.btnPvp.addEventListener('click', () => {
        SBKD.Audio.unlock();
        SBKD.Audio.sfx('confirm');
        this.openSelect('pvp');
      });
      e.btnCpu.addEventListener('click', () => {
        SBKD.Audio.unlock();
        SBKD.Audio.sfx('confirm');
        this.openSelect('cpu');
      });
      e.btnHelp.addEventListener('click', () => {
        SBKD.Audio.unlock();
        this.openHelp();
      });
      e.titleTouchBtn.addEventListener('click', () => this.toggleTouchMode());

      // quick bar
      e.soundBtn.addEventListener('click', () => this.toggleSound());
      e.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

      // help modal
      e.helpClose.addEventListener('click', () => this.closeHelp());
      e.helpCloseBottom.addEventListener('click', () => this.closeHelp());
      e.helpModal.addEventListener('pointerdown', (ev) => {
        if (ev.target === e.helpModal) this.closeHelp();
      });

      // select
      e.selBack.addEventListener('click', () => this.backToTitle());
      e.panels[0].lock.addEventListener('click', () => this.toggleLock(0));
      e.panels[1].lock.addEventListener('click', () => this.toggleLock(1));
      e.startBtn.addEventListener('click', () => this.onStartClick());
      e.diffChips.forEach((chip) => {
        chip.addEventListener('click', () => {
          this.difficulty = chip.dataset.difficulty;
          SBKD.Audio.sfx('select');
          this.updateSelectUI();
        });
      });

      // battle tools
      e.pauseBtn.addEventListener('click', () => this.togglePause());
      e.battleSoundBtn.addEventListener('click', () => this.toggleSound());
      e.battleFullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
      e.touchBtn.addEventListener('click', () => this.toggleTouchMode());

      // pause overlay
      e.resumeBtn.addEventListener('click', () => this.resume());
      e.restartBtn.addEventListener('click', () => this.restartBattle());
      e.pauseSelectBtn.addEventListener('click', () => this.backToSelect());
      e.pauseTitleBtn.addEventListener('click', () => this.backToTitle());

      // result overlay
      e.rematchBtn.addEventListener('click', () => this.restartBattle());
      e.resultSelectBtn.addEventListener('click', () => this.backToSelect());
      e.resultTitleBtn.addEventListener('click', () => this.backToTitle());

      // touch controls
      e.touchControls.addEventListener('pointerdown', (ev) => this.onTouchPointerDown(ev), { passive: false });
      e.touchControls.addEventListener('pointerup', (ev) => this.onTouchPointerEnd(ev));
      e.touchControls.addEventListener('pointercancel', (ev) => this.onTouchPointerEnd(ev));
      e.touchControls.addEventListener('lostpointercapture', (ev) => this.onTouchPointerEnd(ev));
      e.touchControls.addEventListener('contextmenu', (ev) => ev.preventDefault());
    }
  }

  const app = new GameApp();
  SBKD.app = app;
  window.__SBKD__ = { app: app, SBKD: SBKD };
  app.init();
})();

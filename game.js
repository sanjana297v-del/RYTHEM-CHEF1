/* ==========================================================================
   RHYTHM CHEF (G0360) — Complete Game Engine
   Vanilla JS • HTML5 Canvas 2D • Web Audio API • LocalStorage
   ========================================================================== */

(() => {
  'use strict';

  // ==================== 1. CONSTANTS & LEVEL DATA ====================
  const STORAGE_KEY = 'rhythm_chef_g0360_save_v1';
  const CANVAS_WIDTH = 1280;
  const CANVAS_HEIGHT = 680;
  const TRACK_Y = 535;
  const TARGET_X = 240;
  const SPAWN_X = 1220;
  const APPROACH_TIME = 2.6; // seconds for cue to travel from SPAWN_X to TARGET_X

  const ACTIONS = {
    CHOP: { key: 'KeyA', label: 'CHOP', keyText: 'A', emoji: '🔪', color: '#ff6b8b' },
    STIR: { key: 'KeyS', label: 'STIR', keyText: 'S', emoji: '🥄', color: '#ffb347' },
    FRY: { key: 'KeyD', label: 'FRY', keyText: 'D', emoji: '🍳', color: '#ff8c42' },
    FLIP: { key: 'KeyF', label: 'FLIP', keyText: 'F', emoji: '🥞', color: '#a78bfa' },
    SERVE: { key: 'Space', label: 'SERVE', keyText: 'SPACE', emoji: '🍽️', color: '#2ec492' },
  };

  const KEY_TO_ACTION = {
    KeyA: 'CHOP',
    KeyS: 'STIR',
    KeyD: 'FRY',
    KeyF: 'FLIP',
    Space: 'SERVE',
  };

  const LEVELS = [
    {
      id: 1,
      name: 'Kitchen Training',
      difficulty: 'EASY',
      diffClass: 'diff-easy',
      dish: 'Sunny Bistro Pancakes',
      description: 'Learn the basics: chop, stir, fry, flip, and serve to a gentle 90 BPM groove.',
      bpm: 90,
      timeLimit: 75,
      requiredSteps: 5,
      maxHealth: 100,
      maxMistakes: Infinity,
      perfectWindow: 0.14,
      goodWindow: 0.27,
      hazardProb: 0,
      goldenProb: 0,
      burnDuration: 0,
      movingObstacles: false,
      theme: { bgTop: '#fff0f5', bgBottom: '#ffe4d6', accent: '#e6396b', neon: false },
      patterns: [
        ['CHOP', 'STIR', 'FRY', 'FLIP'],
        ['CHOP', 'FRY', 'STIR', 'FLIP'],
      ],
    },
    {
      id: 2,
      name: 'Rush Hour Kitchen',
      difficulty: 'MEDIUM',
      diffClass: 'diff-medium',
      dish: 'Sizzling Herb Pasta',
      description: 'Watch out for hazards, moving kitchen carts, and the food-burning countdown!',
      bpm: 112,
      timeLimit: 80,
      requiredSteps: 8,
      maxHealth: 100,
      maxMistakes: Infinity,
      perfectWindow: 0.12,
      goodWindow: 0.23,
      hazardProb: 0.22,
      goldenProb: 0,
      burnDuration: 12.5,
      movingObstacles: true,
      theme: { bgTop: '#ffe8d6', bgBottom: '#ffd6e0', accent: '#d97706', neon: false },
      patterns: [
        ['CHOP', 'STIR', 'FRY', 'STIR', 'FLIP'],
        ['CHOP', 'FRY', 'FLIP', 'STIR'],
      ],
    },
    {
      id: 3,
      name: 'Musical Master Chef',
      difficulty: 'HARD',
      diffClass: 'diff-hard',
      dish: 'Truffle Bistro Steak',
      description: 'Syncopated beats, golden bonus cues, faster burn timer, and tighter windows.',
      bpm: 132,
      timeLimit: 90,
      requiredSteps: 12,
      maxHealth: 100,
      maxMistakes: Infinity,
      perfectWindow: 0.105,
      goodWindow: 0.20,
      hazardProb: 0.25,
      goldenProb: 0.24,
      burnDuration: 10.0,
      movingObstacles: true,
      theme: { bgTop: '#2b1026', bgBottom: '#4a153b', accent: '#ff4d8d', neon: true },
      patterns: [
        ['CHOP', 'FRY', 'FLIP', 'STIR', 'FRY'],
        ['STIR', 'CHOP', 'FLIP', 'FRY', 'CHOP'],
      ],
    },
    {
      id: 4,
      name: 'Ultimate Chef Challenge',
      difficulty: 'EXPERT',
      diffClass: 'diff-expert',
      dish: 'Five-Star Grand Tasting',
      description: '152 BPM, 80 Max HP, and defeat after 5 mistakes. Only true masters survive!',
      bpm: 152,
      timeLimit: 100,
      requiredSteps: 15,
      maxHealth: 80,
      maxMistakes: 5,
      perfectWindow: 0.095,
      goodWindow: 0.18,
      hazardProb: 0.28,
      goldenProb: 0.28,
      burnDuration: 8.5,
      movingObstacles: true,
      theme: { bgTop: '#1a0b2e', bgBottom: '#311042', accent: '#f5b935', neon: true },
      patterns: [
        ['CHOP', 'FLIP', 'FRY', 'STIR', 'FLIP', 'CHOP'],
        ['FRY', 'STIR', 'CHOP', 'FLIP', 'FRY', 'STIR'],
      ],
    },
  ];

  // ==================== 2. STORAGE MANAGER ====================
  class StorageManager {
    constructor(key) {
      this.key = key;
      this.data = this.load();
    }

    getDefault() {
      return {
        bestOverallScore: 0,
        levelScores: {},
        unlockedLevel: 1,
        soundEnabled: true,
      };
    }

    load() {
      try {
        const raw = localStorage.getItem(this.key);
        if (!raw) return this.getDefault();
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return this.getDefault();
        return {
          bestOverallScore: Number(parsed.bestOverallScore) || 0,
          levelScores: parsed.levelScores && typeof parsed.levelScores === 'object' ? parsed.levelScores : {},
          unlockedLevel: Math.min(4, Math.max(1, Number(parsed.unlockedLevel) || 1)),
          soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        };
      } catch {
        return this.getDefault();
      }
    }

    save() {
      try {
        localStorage.setItem(this.key, JSON.stringify(this.data));
      } catch {
        // Ignore storage quota errors
      }
    }

    recordLevelWin(levelId, score) {
      let isNewBest = false;
      const prevLevelBest = this.data.levelScores[levelId] || 0;
      if (score > prevLevelBest) {
        this.data.levelScores[levelId] = score;
      }
      if (score > this.data.bestOverallScore) {
        this.data.bestOverallScore = score;
        isNewBest = true;
      }
      if (levelId >= this.data.unlockedLevel && levelId < LEVELS.length) {
        this.data.unlockedLevel = levelId + 1;
      }
      this.save();
      return isNewBest;
    }

    setSoundEnabled(enabled) {
      this.data.soundEnabled = Boolean(enabled);
      this.save();
    }
  }

  // ==================== 3. PROCEDURAL WEB AUDIO ENGINE ====================
  class AudioEngine {
    constructor(enabled = true) {
      this.enabled = enabled;
      this.ctx = null;
      this.masterGain = null;
      this.musicTimer = null;
      this.stepIndex = 0;
      this.levelConfigs = {
        1: { bass: [130.81, 146.83, 164.81, 146.83], melody: [261.63, 329.63, 392.0, 523.25] },
        2: { bass: [146.83, 164.81, 196.0, 174.61], melody: [293.66, 349.23, 440.0, 587.33] },
        3: { bass: [164.81, 196.0, 220.0, 246.94], melody: [329.63, 392.0, 493.88, 659.25] },
        4: { bass: [110.0, 130.81, 146.83, 164.81], melody: [440.0, 523.25, 659.25, 783.99] },
      };
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? 0.35 : 0;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(enabled) {
      this.enabled = enabled;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(enabled ? 0.35 : 0, this.ctx.currentTime);
      }
    }

    startMusic(levelId, bpm) {
      this.stopMusic();
      this.init();
      if (!this.ctx) return;

      const eighthMs = (60 / bpm / 2) * 1000;
      const cfg = this.levelConfigs[levelId] || this.levelConfigs[1];
      this.stepIndex = 0;

      this.musicTimer = setInterval(() => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.stepIndex % 8;

        // Kick on beats 0, 2, 4, 6
        if (step % 2 === 0) {
          this.playKick();
        }
        // Hi-hat on off-beats
        if (step % 2 === 1) {
          this.playHiHat();
        }
        // Bass on 0, 3, 4, 7
        if (step === 0 || step === 4) {
          const bassFreq = cfg.bass[(this.stepIndex >> 1) % cfg.bass.length];
          this.playTone(bassFreq, 0.18, 'triangle', 0.22);
        }
        // Melody accent
        if (step === 0 || step === 2 || step === 5 || step === 6) {
          const melFreq = cfg.melody[(this.stepIndex + step) % cfg.melody.length];
          this.playTone(melFreq, 0.12, 'sine', 0.1);
        }

        this.stepIndex++;
      }, eighthMs);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    playKick() {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playHiHat() {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.04;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 7000;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
    }

    playTone(freq, duration, type = 'sine', volume = 0.2) {
      if (!this.ctx || !this.masterGain || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJudgement(type) {
      this.init();
      if (type === 'PERFECT') {
        this.playTone(587.33, 0.09, 'sine', 0.25);
        setTimeout(() => this.playTone(880, 0.14, 'triangle', 0.25), 45);
      } else if (type === 'GOOD') {
        this.playTone(440, 0.1, 'sine', 0.2);
      } else if (type === 'MISS') {
        this.playTone(165, 0.2, 'sawtooth', 0.22);
      }
    }

    playVictory() {
      this.init();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        setTimeout(() => this.playTone(freq, 0.22, 'triangle', 0.25), i * 110);
      });
    }

    playDefeat() {
      this.init();
      [330, 293.66, 246.94, 196].forEach((freq, i) => {
        setTimeout(() => this.playTone(freq, 0.25, 'sawtooth', 0.2), i * 140);
      });
    }
  }

  // ==================== 4. GAME STATE & ENGINE ====================
  const storage = new StorageManager(STORAGE_KEY);
  const audio = new AudioEngine(storage.data.soundEnabled);

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const screens = {
    menu: document.getElementById('screen-menu'),
    levels: document.getElementById('screen-levels'),
    howto: document.getElementById('screen-howto'),
    credits: document.getElementById('screen-credits'),
    gameplay: document.getElementById('screen-gameplay'),
  };

  const overlays = {
    pause: document.getElementById('overlay-pause'),
    victory: document.getElementById('overlay-victory'),
    defeat: document.getElementById('overlay-defeat'),
  };

  const state = {
    screen: 'menu',
    running: false,
    paused: false,
    ended: false,
    levelIndex: 0,
    level: LEVELS[0],
    songTime: 0,
    remainingTime: 75,
    health: 100,
    maxHealth: 100,
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfectHits: 0,
    goodHits: 0,
    misses: 0,
    mistakes: 0,
    completedSteps: 0,
    burnTimer: 0,
    cues: [],
    nextBeatToSchedule: 2,
    patternCursor: 0,
    particles: [],
    popups: [],
    obstacles: [],
    chefBounce: 0,
    lastFrameTime: 0,
    rafId: null,
  };

  // ==================== 5. SCREEN NAVIGATION ====================
  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove('screen-active'));
    screens[name].classList.add('screen-active');
    state.screen = name;

    if (name !== 'gameplay') {
      stopGameLoop();
      audio.stopMusic();
    }
    if (name === 'menu') {
      document.getElementById('menu-best-score').textContent = storage.data.bestOverallScore;
    }
    if (name === 'levels') {
      renderLevelCards();
    }
  }

  function updateSoundUI() {
    const on = storage.data.soundEnabled;
    document.getElementById('sound-menu-icon').textContent = on ? '🔊' : '🔇';
    document.getElementById('sound-menu-label').textContent = on ? 'Sound: ON' : 'Sound: OFF';
    document.getElementById('btn-sound-menu').setAttribute('aria-pressed', String(on));
    document.getElementById('btn-sound-game').textContent = on ? '🔊' : '🔇';
  }

  function toggleSound() {
    const next = !storage.data.soundEnabled;
    storage.setSoundEnabled(next);
    audio.setEnabled(next);
    updateSoundUI();
  }

  function renderLevelCards() {
    const grid = document.getElementById('levels-grid');
    grid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= storage.data.unlockedLevel;
      const best = storage.data.levelScores[lvl.id] || 0;
      const card = document.createElement('article');
      card.className = `level-card ${unlocked ? '' : 'level-locked'}`;
      card.setAttribute('role', 'listitem');
      card.innerHTML = `
        <div>
          <div class="level-card-top">
            <span class="diff-badge ${lvl.diffClass}">${lvl.difficulty}</span>
            <span class="bpm-badge">${lvl.bpm} BPM</span>
          </div>
          <h3 class="level-name">${lvl.id}. ${lvl.name}</h3>
          <div class="level-dish">🍽️ ${lvl.dish}</div>
          <p class="level-desc">${lvl.description}</p>
        </div>
        <div>
          <div class="level-meta">
            <span>Steps: ${lvl.requiredSteps}</span>
            <span>Best: ${best}</span>
          </div>
          <button class="btn ${unlocked ? 'btn-primary' : 'btn-outline'}" style="width:100%;margin-top:10px;" ${unlocked ? '' : 'disabled'} data-level-idx="${idx}">
            ${unlocked ? '▶ Play Level' : '🔒 Locked'}
          </button>
        </div>
      `;
      const btn = card.querySelector('button');
      if (unlocked) {
        btn.addEventListener('click', () => startLevel(idx));
      }
      grid.appendChild(card);
    });
  }

  // ==================== 6. LEVEL LIFECYCLE ====================
  function startLevel(levelIndex) {
    const lvl = LEVELS[levelIndex];
    state.levelIndex = levelIndex;
    state.level = lvl;
    state.running = true;
    state.paused = false;
    state.ended = false;
    state.songTime = 0;
    state.remainingTime = lvl.timeLimit;
    state.maxHealth = lvl.maxHealth;
    state.health = lvl.maxHealth;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.perfectHits = 0;
    state.goodHits = 0;
    state.misses = 0;
    state.mistakes = 0;
    state.completedSteps = 0;
    state.burnTimer = lvl.burnDuration;
    state.cues = [];
    state.nextBeatToSchedule = 2;
    state.patternCursor = 0;
    state.particles = [];
    state.popups = [];
    state.obstacles = lvl.movingObstacles
      ? [
          { x: 420, y: 380, dir: 1, width: 86, height: 54 },
          { x: 900, y: 320, dir: -1, width: 86, height: 54 },
        ]
      : [];

    hideAllOverlays();
    showScreen('gameplay');
    updateHUD();

    audio.startMusic(lvl.id, lvl.bpm);
    state.lastFrameTime = performance.now();
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function stopGameLoop() {
    state.running = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function hideAllOverlays() {
    Object.values(overlays).forEach((el) => el.classList.add('hidden'));
  }

  function togglePause() {
    if (!state.running || state.ended) return;
    state.paused = !state.paused;
    if (state.paused) {
      overlays.pause.classList.remove('hidden');
      audio.stopMusic();
    } else {
      overlays.pause.classList.add('hidden');
      audio.startMusic(state.level.id, state.level.bpm);
      state.lastFrameTime = performance.now();
    }
  }

  // ==================== 7. RHYTHM SCHEDULING & TIMING ====================
  function scheduleCues() {
    const beatDuration = 60 / state.level.bpm;
    const horizonTime = state.songTime + APPROACH_TIME + 1.0;

    while (state.nextBeatToSchedule * beatDuration <= horizonTime) {
      const targetBeat = state.nextBeatToSchedule;
      const targetTime = targetBeat * beatDuration;

      const isHazard =
        state.level.hazardProb > 0 &&
        Math.random() < state.level.hazardProb &&
        state.cues.every((c) => Math.abs(c.targetTime - targetTime) > 0.35);

      if (isHazard) {
        state.cues.push({
          type: 'HAZARD',
          action: 'HAZARD',
          key: null,
          targetBeat,
          targetTime,
          resolved: false,
          isGolden: false,
        });
      } else {
        const patterns = state.level.patterns;
        const pattern = patterns[Math.floor(state.patternCursor / 4) % patterns.length];
        let actionName = pattern[state.patternCursor % pattern.length];
        state.patternCursor++;

        // Make every Nth step a SERVE step
        const isServeStep = state.patternCursor % 5 === 0;
        if (isServeStep) actionName = 'SERVE';

        const isGolden =
          !isServeStep &&
          state.level.goldenProb > 0 &&
          Math.random() < state.level.goldenProb;

        state.cues.push({
          type: isGolden ? 'GOLDEN' : 'NORMAL',
          action: actionName,
          key: ACTIONS[actionName].key,
          targetBeat,
          targetTime,
          resolved: false,
          isGolden,
        });
      }

      state.nextBeatToSchedule += 1;
    }
  }

  function handleCookingAction(actionName) {
    if (!state.running || state.paused || state.ended) return;

    // Visual button feedback
    const btn = document.querySelector(`.action-btn[data-action="${actionName}"]`);
    if (btn) {
      btn.classList.add('active-press');
      setTimeout(() => btn.classList.remove('active-press'), 110);
    }

    // Closest unresolved cue search
    let closestCue = null;
    let minDiff = Infinity;
    for (const cue of state.cues) {
      if (cue.resolved) continue;
      const diff = Math.abs(cue.targetTime - state.songTime);
      if (diff < minDiff) {
        minDiff = diff;
        closestCue = cue;
      }
    }

    if (!closestCue || minDiff > state.level.goodWindow + 0.12) {
      registerMiss('Unmatched key!', TARGET_X, TRACK_Y - 50);
      return;
    }

    // Hazard hit check
    if (closestCue.type === 'HAZARD') {
      closestCue.resolved = true;
      registerMiss('⚠️ Hit Hazard!', TARGET_X, TRACK_Y - 55, 15);
      return;
    }

    // Action match check
    if (closestCue.action !== actionName) {
      closestCue.resolved = true;
      registerMiss(`Wrong Key! (${closestCue.action})`, TARGET_X, TRACK_Y - 55);
      return;
    }

    // Timing evaluation
    if (minDiff <= state.level.perfectWindow) {
      closestCue.resolved = true;
      const pts = (closestCue.isGolden ? 200 : 100) + state.combo * 15;
      state.score += pts;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.perfectHits += 1;
      state.completedSteps += 1;
      state.health = Math.min(state.maxHealth, state.health + 2);
      if (state.level.burnDuration > 0) {
        state.burnTimer = Math.min(state.level.burnDuration, state.burnTimer + 4.5);
      }
      state.chefBounce = 1.0;
      audio.playJudgement('PERFECT');
      spawnParticles(TARGET_X, TRACK_Y, closestCue.isGolden ? '#fde047' : '#ff6b8b', 18);
      addPopup(closestCue.isGolden ? `GOLDEN PERFECT! +${pts}` : `PERFECT! +${pts}`, TARGET_X, TRACK_Y - 60, '#fde047');
    } else if (minDiff <= state.level.goodWindow) {
      closestCue.resolved = true;
      const pts = 50 + state.combo * 5;
      state.score += pts;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.goodHits += 1;
      state.completedSteps += 1;
      if (state.level.burnDuration > 0) {
        state.burnTimer = Math.min(state.level.burnDuration, state.burnTimer + 4.5);
      }
      state.chefBounce = 0.7;
      audio.playJudgement('GOOD');
      spawnParticles(TARGET_X, TRACK_Y, '#86efac', 10);
      addPopup(`GOOD +${pts}`, TARGET_X, TRACK_Y - 55, '#86efac');
    } else {
      closestCue.resolved = true;
      registerMiss('MISS!', TARGET_X, TRACK_Y - 55);
    }

    checkWinLoss();
    updateHUD();
  }

  function registerMiss(label, x, y, hpLoss = 10) {
    state.combo = 0;
    state.misses += 1;
    state.mistakes += 1;
    state.health = Math.max(0, state.health - hpLoss);
    audio.playJudgement('MISS');
    spawnParticles(x, y, '#fda4af', 10);
    addPopup(label, x, y, '#fda4af');
    checkWinLoss();
    updateHUD();
  }

  function checkWinLoss() {
    if (state.ended) return;
    if (state.health <= 0) {
      endLevel(false, 'Health reached zero!');
      return;
    }
    if (state.mistakes >= state.level.maxMistakes) {
      endLevel(false, `Exceeded ${state.level.maxMistakes} mistakes!`);
      return;
    }
    if (state.completedSteps >= state.level.requiredSteps) {
      endLevel(true, 'Dish completed!');
      return;
    }
    if (state.remainingTime <= 0) {
      endLevel(false, 'Time ran out!');
    }
  }

  function endLevel(victory, reason) {
    state.ended = true;
    state.running = false;
    audio.stopMusic();

    if (victory) {
      const timeBonus = Math.floor(state.remainingTime) * 5;
      state.score += timeBonus;
      const total = state.perfectHits + state.goodHits + state.misses;
      const accuracy = total > 0 ? ((state.perfectHits + state.goodHits * 0.6) / total) * 100 : 100;

      let stars = 1;
      if (accuracy >= 85 && state.misses <= 1) stars = 3;
      else if (accuracy >= 60) stars = 2;

      const isNewBest = storage.recordLevelWin(state.level.id, state.score);
      audio.playVictory();

      document.getElementById('victory-dish').textContent = state.level.dish;
      document.getElementById('victory-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      document.getElementById('v-score').textContent = state.score;
      document.getElementById('v-accuracy').textContent = `${accuracy.toFixed(1)}%`;
      document.getElementById('v-max-combo').textContent = `${state.maxCombo}x`;
      document.getElementById('v-time-bonus').textContent = `+${timeBonus}`;
      document.getElementById('v-perfect').textContent = state.perfectHits;
      document.getElementById('v-good').textContent = state.goodHits;
      document.getElementById('v-miss').textContent = state.misses;
      document.getElementById('victory-new-best').classList.toggle('hidden', !isNewBest);

      const nextBtn = document.getElementById('btn-next-level');
      nextBtn.style.display = state.levelIndex < LEVELS.length - 1 ? 'inline-flex' : 'none';

      overlays.victory.classList.remove('hidden');
    } else {
      audio.playDefeat();
      document.getElementById('defeat-reason').textContent = reason;
      document.getElementById('d-score').textContent = state.score;
      document.getElementById('d-max-combo').textContent = `${state.maxCombo}x`;
      document.getElementById('d-perfect').textContent = state.perfectHits;
      document.getElementById('d-good').textContent = state.goodHits;
      document.getElementById('d-miss').textContent = state.misses;
      overlays.defeat.classList.remove('hidden');
    }
    updateHUD();
  }

  // ==================== 8. MAIN LOOP & UPDATES ====================
  function gameLoop(now) {
    if (!state.running) return;
    const rawDt = (now - state.lastFrameTime) / 1000;
    state.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    if (!state.paused && !state.ended) {
      updateGame(dt);
    }
    renderCanvas();

    if (state.running) {
      state.rafId = requestAnimationFrame(gameLoop);
    }
  }

  function updateGame(dt) {
    state.songTime += dt;
    state.remainingTime = Math.max(0, state.remainingTime - dt);
    state.chefBounce = Math.max(0, state.chefBounce - dt * 3.5);

    scheduleCues();

    // Check missed cues or avoided hazards
    for (const cue of state.cues) {
      if (cue.resolved) continue;
      if (state.songTime - cue.targetTime > state.level.goodWindow) {
        cue.resolved = true;
        if (cue.type === 'HAZARD') {
          state.score += 25;
          addPopup('Avoided! +25', TARGET_X, TRACK_Y - 50, '#86efac');
        } else {
          registerMiss('MISS!', TARGET_X, TRACK_Y - 55);
        }
      }
    }

    // Prune old resolved cues
    state.cues = state.cues.filter((c) => !c.resolved || c.targetTime > state.songTime - 1.0);

    // Burn countdown (Level 2+)
    if (state.level.burnDuration > 0) {
      state.burnTimer -= dt;
      if (state.burnTimer <= 0) {
        state.score = Math.max(0, state.score - 100);
        state.mistakes += 1;
        state.health = Math.max(0, state.health - 20);
        state.burnTimer = Math.max(6, state.level.burnDuration * 0.6);
        audio.playJudgement('MISS');
        addPopup('🔥 FOOD BURNED! -100', 640, 260, '#ff4d6d');
        checkWinLoss();
      }
    }

    // Moving obstacles (Level 2+)
    if (state.level.movingObstacles) {
      const speed = 120 + state.level.id * 45;
      for (const obs of state.obstacles) {
        obs.x += obs.dir * speed * dt;
        if (obs.x < 120) {
          obs.x = 120;
          obs.dir = 1;
        } else if (obs.x > CANVAS_WIDTH - 200) {
          obs.x = CANVAS_WIDTH - 200;
          obs.dir = -1;
        }
      }
    }

    // Particles
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    // Popups
    for (const pop of state.popups) {
      pop.y -= 45 * dt;
      pop.life -= dt;
    }
    state.popups = state.popups.filter((p) => p.life > 0);

    if (state.remainingTime <= 0) {
      checkWinLoss();
    }
    updateHUD();
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 190;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        radius: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  function addPopup(text, x, y, color) {
    state.popups.push({ text, x, y, color, life: 0.85 });
  }

  function updateHUD() {
    document.getElementById('hud-level-name').textContent = `Level ${state.level.id}: ${state.level.name}`;
    document.getElementById('hud-dish-name').textContent = state.level.dish;
    document.getElementById('hud-health-text').textContent = `${state.health} / ${state.maxHealth}`;
    document.getElementById('hud-health-fill').style.width = `${(state.health / state.maxHealth) * 100}%`;
    document.getElementById('hud-score').textContent = state.score;
    document.getElementById('hud-combo').textContent = `${state.combo}x`;
    document.getElementById('hud-steps').textContent = `${state.completedSteps} / ${state.level.requiredSteps}`;
    document.getElementById('hud-time').textContent = `${Math.ceil(state.remainingTime)}s`;
    document.getElementById('hud-perfect').textContent = state.perfectHits;
    document.getElementById('hud-good').textContent = state.goodHits;
    document.getElementById('hud-miss').textContent = state.misses;
  }

  // ==================== 9. CANVAS RENDERING ====================
  function renderCanvas() {
    const theme = state.level.theme;
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Kitchen wall tiles & counter
    ctx.fillStyle = theme.neon ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.45)';
    for (let x = 0; x < CANVAS_WIDTH; x += 80) {
      ctx.fillRect(x, 0, 2, 420);
    }
    ctx.fillStyle = theme.neon ? '#26132d' : '#f4d8c8';
    ctx.fillRect(0, 410, CANVAS_WIDTH, 70);

    // Moving obstacles (kitchen carts)
    for (const obs of state.obstacles) {
      ctx.fillStyle = '#8d5b4c';
      ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
      ctx.fillStyle = '#ffd166';
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛒', obs.x + obs.width / 2, obs.y + 36);
    }

    // Chef Aria Belle
    drawAriaBelle(185, 295 - state.chefBounce * 14);

    // Burn Countdown Bar (Level 2+)
    if (state.level.burnDuration > 0) {
      const ratio = Math.max(0, state.burnTimer / state.level.burnDuration);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(880, 32, 340, 26);
      ctx.fillStyle = ratio < 0.3 ? '#ef4444' : '#f59e0b';
      ctx.fillRect(882, 34, 336 * ratio, 22);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px Nunito, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🔥 Burn Timer: ${state.burnTimer.toFixed(1)}s`, 890, 50);
    }

    // Rhythm Track
    ctx.fillStyle = 'rgba(24, 10, 18, 0.85)';
    ctx.fillRect(0, TRACK_Y - 52, CANVAS_WIDTH, 104);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, TRACK_Y - 52);
    ctx.lineTo(CANVAS_WIDTH, TRACK_Y - 52);
    ctx.stroke();

    // Golden Target Zone
    ctx.save();
    ctx.strokeStyle = '#f5b935';
    ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(245, 185, 53, 0.18)';
    ctx.beginPath();
    ctx.arc(TARGET_X, TRACK_Y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cues
    for (const cue of state.cues) {
      if (cue.resolved) continue;
      const timeUntil = cue.targetTime - state.songTime;
      const progress = 1 - timeUntil / APPROACH_TIME;
      const x = SPAWN_X - progress * (SPAWN_X - TARGET_X);
      if (x < -60 || x > CANVAS_WIDTH + 60) continue;

      ctx.save();
      if (cue.type === 'HAZARD') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(x, TRACK_Y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☠️', x, TRACK_Y);
      } else {
        const act = ACTIONS[cue.action];
        ctx.fillStyle = act.color;
        ctx.beginPath();
        ctx.arc(x, TRACK_Y, 34, 0, Math.PI * 2);
        ctx.fill();

        if (cue.isGolden) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', x, TRACK_Y - 42);
        } else {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(act.emoji, x, TRACK_Y - 4);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Fredoka, sans-serif';
        ctx.fillText(act.keyText, x, TRACK_Y + 20);
      }
      ctx.restore();
    }

    // Particles
    for (const p of state.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life * 1.4);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    for (const pop of state.popups) {
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 24px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
  }

  function drawAriaBelle(x, y) {
    ctx.save();
    // Chocolate-brown hair (back)
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.arc(x, y - 42, 38, 0, Math.PI * 2);
    ctx.fill();

    // Pink chef dress
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.moveTo(x - 36, y + 10);
    ctx.lineTo(x + 36, y + 10);
    ctx.lineTo(x + 48, y + 110);
    ctx.lineTo(x - 48, y + 110);
    ctx.closePath();
    ctx.fill();

    // Matching apron
    ctx.fillStyle = '#fff0f3';
    ctx.fillRect(x - 24, y + 18, 48, 84);

    // Face
    ctx.fillStyle = '#ffe0bd';
    ctx.beginPath();
    ctx.arc(x, y - 36, 28, 0, Math.PI * 2);
    ctx.fill();

    // Hazel eyes
    ctx.fillStyle = '#7f5539';
    ctx.beginPath();
    ctx.arc(x - 10, y - 38, 4, 0, Math.PI * 2);
    ctx.arc(x + 10, y - 38, 4, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = '#b81d4c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y - 30, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Strawberry hair clip
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍓', x + 22, y - 58);
    ctx.restore();
  }

  // ==================== 10. EVENT LISTENERS ====================
  window.addEventListener('keydown', (e) => {
    if (state.screen !== 'gameplay') return;
    if (e.repeat) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
      return;
    }
    if (e.code === 'KeyR') {
      startLevel(state.levelIndex);
      return;
    }

    const action = KEY_TO_ACTION[e.code];
    if (action) {
      handleCookingAction(action);
    }
  });

  document.querySelectorAll('.action-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleCookingAction(btn.dataset.action);
    });
  });

  // Menu & Navigation Buttons
  document.getElementById('btn-play').addEventListener('click', () => startLevel(0));
  document.getElementById('btn-levels').addEventListener('click', () => showScreen('levels'));
  document.getElementById('btn-howto').addEventListener('click', () => showScreen('howto'));
  document.getElementById('btn-credits').addEventListener('click', () => showScreen('credits'));
  document.getElementById('btn-levels-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-howto-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-credits-back').addEventListener('click', () => showScreen('menu'));

  document.getElementById('btn-sound-menu').addEventListener('click', toggleSound);
  document.getElementById('btn-sound-game').addEventListener('click', toggleSound);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-restart-hud').addEventListener('click', () => startLevel(state.levelIndex));

  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause-restart').addEventListener('click', () => startLevel(state.levelIndex));
  document.getElementById('btn-pause-menu').addEventListener('click', () => showScreen('menu'));

  document.getElementById('btn-next-level').addEventListener('click', () => {
    if (state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
  });
  document.getElementById('btn-victory-replay').addEventListener('click', () => startLevel(state.levelIndex));
  document.getElementById('btn-victory-menu').addEventListener('click', () => showScreen('menu'));

  document.getElementById('btn-defeat-retry').addEventListener('click', () => startLevel(state.levelIndex));
  document.getElementById('btn-defeat-menu').addEventListener('click', () => showScreen('menu'));

  // Initialize UI
  updateSoundUI();
  document.getElementById('menu-best-score').textContent = storage.data.bestOverallScore;
})();

// End of Rhythm Chef (G0360) engine


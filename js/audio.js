(function () {
  'use strict';

  const SBKD = (window.SBKD = window.SBKD || {});

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      this.musicBus = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.unlocked = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.nextNoteTime = 0;
      this.musicStarted = false;
      this.musicDuck = false;
      this.stepDur = 60 / 132 / 4;
      this.melody = [
        69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 67, 0, 69, 0, 72, 0,
        76, 0, 79, 0, 81, 0, 79, 76, 74, 0, 72, 0, 74, 0, 76, 0
      ];
      this.bassRoots = [45, 45, 41, 43];
      this.leadIn = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    }

    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(this.ctx.destination);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.68;
        this.sfxBus.connect(this.master);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = this.musicDuck ? 0.045 : 0.24;
        this.musicBus.connect(this.master);

        const len = Math.floor(this.ctx.sampleRate * 0.8);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (err) {
        this.ctx = null;
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.init();
      if (!ctx) return;
      this.unlocked = true;
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      if (!this.musicStarted) {
        this.musicStarted = true;
        this.musicStep = 0;
        this.nextNoteTime = ctx.currentTime + 0.08;
        this.musicTimer = setInterval(() => this.scheduleMusic(), 25);
        this.scheduleMusic();
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, t, 0.03);
      }
      return this.muted;
    }

    toggleMute() {
      this.unlock();
      return this.setMuted(!this.muted);
    }

    duckMusic(on) {
      this.musicDuck = !!on;
      if (this.musicBus && this.ctx) {
        const t = this.ctx.currentTime;
        this.musicBus.gain.cancelScheduledValues(t);
        this.musicBus.gain.setTargetAtTime(this.musicDuck ? 0.045 : 0.24, t, 0.06);
      }
    }

    tone(freq, start, dur, type, vol, opts) {
      const ctx = this.ctx;
      if (!ctx) return;
      opts = opts || {};
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const bus = opts.bus || this.sfxBus;
      if (!bus) return;
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(1, freq), start);
      if (opts.toFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.toFreq), start + dur);
      }
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + Math.min(0.018, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      let dest = g;
      if (opts.filter) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filter;
        filter.frequency.setValueAtTime(opts.freq || 1200, start);
        filter.Q.value = opts.q || 0.8;
        g.connect(filter);
        dest = filter;
      }
      osc.connect(g);
      dest.connect(bus);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    }

    noise(start, dur, vol, opts) {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer) return;
      opts = opts || {};
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = opts.type || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 1500, start);
      if (opts.toFreq) filter.frequency.exponentialRampToValueAtTime(opts.toFreq, start + dur);
      filter.Q.value = opts.q || 0.9;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + Math.min(0.012, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(opts.bus || this.sfxBus);
      src.start(start);
      src.stop(start + dur + 0.03);
    }

    sfx(name) {
      const ctx = this.init();
      if (!ctx || !this.unlocked || this.muted) return;
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      const t = ctx.currentTime + 0.005;
      switch (name) {
        case 'select':
          this.tone(660, t, 0.06, 'triangle', 0.13, { toFreq: 820 });
          break;
        case 'confirm':
          this.tone(523.25, t, 0.14, 'triangle', 0.12);
          this.tone(659.25, t + 0.045, 0.16, 'triangle', 0.1);
          this.tone(783.99, t + 0.09, 0.24, 'triangle', 0.1);
          break;
        case 'back':
          this.tone(340, t, 0.12, 'triangle', 0.11, { toFreq: 210 });
          break;
        case 'deny':
          this.tone(150, t, 0.12, 'square', 0.07);
          this.tone(120, t + 0.08, 0.14, 'square', 0.06);
          break;
        case 'swing':
          this.noise(t, 0.07, 0.11, { type: 'highpass', freq: 1500 });
          break;
        case 'swingHeavy':
          this.noise(t, 0.16, 0.16, { type: 'bandpass', freq: 900, toFreq: 300, q: 0.7 });
          break;
        case 'charge':
          this.tone(180, t, 0.3, 'sawtooth', 0.07, { toFreq: 680, filter: 'lowpass', freq: 1500 });
          this.noise(t, 0.34, 0.07, { type: 'bandpass', freq: 600, toFreq: 2600, q: 1.2 });
          break;
        case 'hitLight':
          this.noise(t, 0.08, 0.32, { type: 'bandpass', freq: 1900, toFreq: 600, q: 0.8 });
          this.tone(170, t, 0.08, 'square', 0.12, { toFreq: 70, filter: 'lowpass', freq: 500 });
          break;
        case 'hitHeavy':
          this.noise(t, 0.15, 0.38, { type: 'lowpass', freq: 1700, toFreq: 300 });
          this.tone(130, t, 0.18, 'sine', 0.32, { toFreq: 42 });
          this.tone(260, t, 0.07, 'square', 0.08, { toFreq: 80 });
          break;
        case 'hitSkill':
          this.noise(t, 0.3, 0.42, { type: 'bandpass', freq: 2400, toFreq: 250, q: 0.6 });
          this.tone(160, t, 0.36, 'sine', 0.42, { toFreq: 32 });
          this.tone(520, t, 0.16, 'sawtooth', 0.1, { toFreq: 120, filter: 'lowpass', freq: 900 });
          break;
        case 'block':
          this.noise(t, 0.07, 0.2, { type: 'bandpass', freq: 3200, q: 2.2 });
          this.tone(420, t, 0.09, 'triangle', 0.15, { toFreq: 240 });
          break;
        case 'jump':
          this.tone(280, t, 0.12, 'sine', 0.13, { toFreq: 620 });
          break;
        case 'dash':
          this.noise(t, 0.18, 0.2, { type: 'bandpass', freq: 500, toFreq: 2100, q: 1.1 });
          break;
        case 'land':
          this.noise(t, 0.08, 0.1, { type: 'lowpass', freq: 500 });
          break;
        case 'slam':
          this.noise(t, 0.2, 0.3, { type: 'lowpass', freq: 800, toFreq: 140 });
          this.tone(110, t, 0.24, 'sine', 0.28, { toFreq: 38 });
          break;
        case 'throwBottle':
          this.noise(t, 0.18, 0.17, { type: 'bandpass', freq: 650, toFreq: 1800, q: 1.0 });
          this.tone(520, t, 0.1, 'triangle', 0.08, { toFreq: 760 });
          break;
        case 'gasOn':
          this.noise(t, 0.32, 0.12, { type: 'bandpass', freq: 500, toFreq: 2400, q: 1.2 });
          this.tone(220, t, 0.28, 'sine', 0.1, { toFreq: 494 });
          break;
        case 'gasBurst':
          this.noise(t, 0.3, 0.32, { type: 'bandpass', freq: 2400, toFreq: 500, q: 0.8 });
          this.tone(155, t, 0.3, 'sine', 0.3, { toFreq: 48 });
          this.tone(880, t + 0.02, 0.22, 'triangle', 0.08, { toFreq: 1320 });
          break;
        case 'iceCast':
          this.tone(1320, t, 0.22, 'sine', 0.1, { toFreq: 2400 });
          this.noise(t, 0.22, 0.18, { type: 'highpass', freq: 2600 });
          this.tone(620, t + 0.04, 0.18, 'triangle', 0.07, { toFreq: 1180 });
          break;
        case 'iceHit':
          this.noise(t, 0.2, 0.28, { type: 'highpass', freq: 2200 });
          this.tone(1560, t, 0.18, 'sine', 0.14, { toFreq: 520 });
          this.tone(880, t + 0.02, 0.24, 'triangle', 0.1, { toFreq: 280 });
          break;
        case 'fire':
          this.noise(t, 0.4, 0.2, { type: 'bandpass', freq: 350, toFreq: 1600, q: 0.5 });
          this.tone(90, t, 0.4, 'sawtooth', 0.12, { toFreq: 240, filter: 'lowpass', freq: 900 });
          break;
        case 'lightning':
          this.noise(t, 0.24, 0.26, { type: 'highpass', freq: 1200 });
          this.tone(1400, t, 0.12, 'sawtooth', 0.07, { toFreq: 220, filter: 'highpass', freq: 700 });
          this.tone(90, t + 0.02, 0.28, 'sine', 0.22, { toFreq: 40 });
          break;
        case 'quake':
          this.noise(t, 0.42, 0.36, { type: 'lowpass', freq: 900, toFreq: 120 });
          this.tone(78, t, 0.48, 'sine', 0.4, { toFreq: 28 });
          break;
        case 'ko':
          this.noise(t, 0.55, 0.42, { type: 'bandpass', freq: 1500, toFreq: 120, q: 0.5 });
          this.tone(95, t, 0.62, 'sine', 0.46, { toFreq: 26 });
          this.tone(1320, t + 0.02, 0.35, 'triangle', 0.08, { toFreq: 440 });
          break;
        case 'round':
          this.tone(659.25, t, 0.32, 'triangle', 0.13);
          this.tone(987.77, t + 0.04, 0.38, 'triangle', 0.09);
          break;
        case 'fight':
          this.tone(392, t, 0.18, 'triangle', 0.12);
          this.tone(523.25, t + 0.06, 0.18, 'triangle', 0.12);
          this.tone(659.25, t + 0.12, 0.3, 'triangle', 0.12);
          this.noise(t, 0.2, 0.14, { type: 'highpass', freq: 2500 });
          break;
        case 'time':
          this.tone(880, t, 0.1, 'square', 0.08);
          this.tone(880, t + 0.18, 0.1, 'square', 0.08);
          this.tone(660, t + 0.36, 0.22, 'square', 0.09);
          break;
        case 'win':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this.tone(f, t + i * 0.1, 0.38, 'triangle', 0.12);
          });
          break;
        default:
          break;
      }
    }

    scheduleMusic() {
      if (!this.ctx || !this.unlocked) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.15) this.nextNoteTime = now + 0.05;
      while (this.nextNoteTime < now + 0.14) {
        this.scheduleStep(this.musicStep, this.nextNoteTime);
        this.nextNoteTime += this.stepDur;
        this.musicStep = (this.musicStep + 1) % 32;
      }
    }

    scheduleStep(step, t) {
      const barStep = step % 16;
      const root = this.bassRoots[Math.floor(step / 8) % 4];
      const melody = this.melody[step];
      const bus = this.musicBus;

      if (melody) {
        this.tone(this.midi(melody), t, this.stepDur * 0.72, 'sawtooth', 0.15, {
          bus: bus, filter: 'lowpass', freq: 1750, q: 1.1
        });
        this.tone(this.midi(melody + 12), t + this.stepDur * 0.5, this.stepDur * 0.42, 'triangle', 0.045, {
          bus: bus
        });
      }

      if (barStep % 8 === 0) {
        this.tone(this.midi(root), t, this.stepDur * 4.2, 'triangle', 0.25, { bus: bus });
        this.tone(this.midi(root + 12), t, this.stepDur * 1.7, 'sawtooth', 0.05, {
          bus: bus, filter: 'lowpass', freq: 500
        });
      } else if (barStep % 8 === 4) {
        this.tone(this.midi(root + 7), t, this.stepDur * 1.3, 'triangle', 0.16, { bus: bus });
      } else if (barStep % 2 === 0) {
        this.tone(this.midi(root), t, this.stepDur * 0.7, 'triangle', 0.085, { bus: bus });
      }

      if (barStep === 0 || barStep === 7 || barStep === 8 || barStep === 10) {
        this.tone(150, t, 0.16, 'sine', 0.34, { bus: bus, toFreq: 44 });
        this.noise(t, 0.025, 0.1, { bus: bus, type: 'lowpass', freq: 180 });
      }
      if (barStep === 4 || barStep === 12) {
        this.noise(t, 0.12, 0.17, { bus: bus, type: 'bandpass', freq: 1800, q: 0.9 });
        this.tone(185, t, 0.08, 'triangle', 0.1, { bus: bus });
      }
      if (barStep % 2 === 0) {
        this.noise(t, 0.035, barStep % 4 === 0 ? 0.055 : 0.03, {
          bus: bus, type: 'highpass', freq: 7200
        });
      }
      if (barStep % 4 === 3) {
        this.tone(this.midi(root + 19), t, this.stepDur * 0.5, 'triangle', 0.035, { bus: bus });
      }
    }

    midi(n) {
      return 440 * Math.pow(2, (n - 69) / 12);
    }
  }

  SBKD.Audio = new AudioEngine();
})();

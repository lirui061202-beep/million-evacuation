// 实感演播厅音频引擎 — 使用 Lovart AI 制作的真实管弦/悬疑 MP3 BGM（非代码合成 BGM）
// 支持双轨平滑交叉淡入淡出（演播厅开箱主曲 ↔ 一菲来电心理战曲）+ 清脆演播厅交互音效

export const TRACK_NAMES = {
  STAGE: '《百万博弈：开箱时刻》',
  BANKER: '《撤离抉择：神秘来电》',
};

export class StudioAudioEngine {
  constructor() {
    // 懒加载 BGM：首屏打开时不下载 3MB 音频，点击进入直播间时才开始流式加载
    this.stageAudio = new Audio();
    this.stageAudio.loop = true;
    this.stageAudio.preload = 'none';
    this.stageAudio.volume = 0;

    this.bankerAudio = new Audio();
    this.bankerAudio.loop = true;
    this.bankerAudio.preload = 'none';
    this.bankerAudio.volume = 0;

    this._bgmAttached = false;
    this.bankerLoaded = false;
    this.bankerAudio.addEventListener('canplay', () => {
      this.bankerLoaded = true;
    });

    this.sfxCtx = null;
    this.muted = false;
    this.volume = 0.72;
    this.isPlaying = false;
    this.currentTrack = 'STAGE';
    this.intensity = 0.2;
    this.fadeTimer = null;
    this.stageWeight = 1; // 1 = full stage, 0 = full banker
  }

  ensureReady() {
    if (!this.sfxCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.sfxCtx = new AudioCtx();
    }
    if (this.sfxCtx && this.sfxCtx.state === 'suspended') {
      this.sfxCtx.resume().catch(() => {});
    }
    return true;
  }

  startBgm() {
    this.ensureReady();
    if (!this._bgmAttached) {
      this._bgmAttached = true;
      this.stageAudio.src = './assets/audio/bgm_stage.mp3';
      this.bankerAudio.src = './assets/audio/bgm_banker.mp3';
    }
    if (this.isPlaying) {
      this._applyVolumes();
      return;
    }
    this.isPlaying = true;
    this.stageAudio.play().catch(() => {});
    this.bankerAudio.play().catch(() => {});
    this._applyVolumes();
  }

  stopBgm() {
    this.isPlaying = false;
    this.stageAudio.pause();
    this.bankerAudio.pause();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyVolumes();
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    this._applyVolumes();
  }

  setIntensity(val) {
    this.intensity = Math.max(0, Math.min(1, Number(val)));
    // Subtle tempo/tension lift as endgame approaches without distorting pitch awkwardly
    const targetRate = this.currentTrack === 'STAGE' ? 1 + this.intensity * 0.045 : 1.0;
    try {
      this.stageAudio.playbackRate = targetRate;
    } catch {
      // Ignore unsupported rate changes
    }
  }

  setTrack(trackKey) {
    // Map legacy/phase track names cleanly to our two real Lovart-produced studio tracks
    const mapped = trackKey === 'BANKER' || trackKey === 'FALL' ? 'BANKER' : 'STAGE';
    this.currentTrack = mapped;
    const targetStageWeight = mapped === 'STAGE' ? 1 : 0;

    if (this.isPlaying) {
      if (this.stageAudio.paused) this.stageAudio.play().catch(() => {});
      if (this.bankerAudio.paused) this.bankerAudio.play().catch(() => {});
    }

    this._crossfadeTo(targetStageWeight);
  }

  getDisplayTrackName() {
    return TRACK_NAMES[this.currentTrack] || TRACK_NAMES.STAGE;
  }

  _crossfadeTo(targetStageWeight) {
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    const steps = 20;
    const stepMs = 45;
    const startWeight = this.stageWeight;
    let tick = 0;

    this.fadeTimer = window.setInterval(() => {
      tick++;
      const p = Math.min(1, tick / steps);
      this.stageWeight = startWeight + (targetStageWeight - startWeight) * p;
      this._applyVolumes();
      if (p >= 1) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, stepMs);
  }

  _applyVolumes() {
    const master = this.muted || !this.isPlaying ? 0 : this.volume;
    // Equal-power crossfade so energy never dips in the middle
    const stageVol = Math.sin(this.stageWeight * Math.PI * 0.5) * master;
    const bankerVol = Math.cos(this.stageWeight * Math.PI * 0.5) * master;

    this.stageAudio.volume = Math.max(0, Math.min(1, stageVol));
    this.bankerAudio.volume = Math.max(0, Math.min(1, bankerVol));
  }

  // ---- Crisp Studio UI & Foley Sound Effects ----
  _sfxTone(freq, t, dur, type = 'triangle', vol = 0.14) {
    if (this.muted || !this.sfxCtx) return;
    const osc = this.sfxCtx.createOscillator();
    const filter = this.sfxCtx.createBiquadFilter();
    const g = this.sfxCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.value = 3200;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol * this.volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  sfxSelectPersonal() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    [293.66, 440, 587.33, 739.99].forEach((f, i) => this._sfxTone(f, t + i * 0.055, 0.34, 'triangle', 0.16));
  }

  sfxCaseLatch() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    this._sfxTone(1240, t, 0.04, 'square', 0.08);
    this._sfxTone(2480, t + 0.03, 0.06, 'triangle', 0.1);
  }

  sfxRevealLow() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    [293.66, 369.99, 440, 587.33].forEach((f, i) => this._sfxTone(f, t + i * 0.045, 0.35, 'triangle', 0.15));
  }

  sfxRevealMid() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    [293.66, 349.23, 440].forEach((f, i) => this._sfxTone(f, t + i * 0.05, 0.4, 'sawtooth', 0.07));
  }

  sfxRevealMega() {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.72);
    const f = this.sfxCtx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    g.gain.setValueAtTime(0.4 * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxCtx.destination);
    osc.start(t);
    osc.stop(t + 0.9);
    [311.13, 220, 146.83].forEach((freq, i) => this._sfxTone(freq, t + i * 0.08, 0.65, 'sawtooth', 0.09));
  }

  sfxPhoneRing() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      const start = t + burst * 0.46;
      for (let pulse = 0; pulse < 7; pulse++) {
        const pt = start + pulse * 0.048;
        this._sfxTone(1480, pt, 0.036, 'sine', 0.14);
        this._sfxTone(1960, pt, 0.036, 'sine', 0.12);
      }
    }
  }

  sfxGlassLift() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    this._sfxTone(820, t, 0.08, 'sine', 0.12);
    this._sfxTone(1640, t + 0.05, 0.14, 'triangle', 0.1);
  }

  sfxGlassSlam() {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    g.gain.setValueAtTime(0.36 * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.sfxCtx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  sfxDealHammer() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    [146.83, 220, 293.66, 369.99, 440, 587.33].forEach((f, i) =>
      this._sfxTone(f, t + i * 0.025, 0.9, 'sawtooth', 0.09)
    );
  }

  sfxAuctionBid() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    this._sfxTone(520, t, 0.07, 'triangle', 0.14);
    this._sfxTone(780, t + 0.05, 0.1, 'triangle', 0.14);
  }

  sfxAuctionGavel() {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    // Double wooden auction gavel bang!
    for (let hit = 0; hit < 2; hit++) {
      const ht = t + hit * 0.16;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, ht);
      osc.frequency.exponentialRampToValueAtTime(62, ht + 0.11);
      g.gain.setValueAtTime(0.42 * this.volume, ht);
      g.gain.exponentialRampToValueAtTime(0.001, ht + 0.14);
      osc.connect(g);
      g.connect(this.sfxCtx.destination);
      osc.start(ht);
      osc.stop(ht + 0.16);
    }
  }

  sfxCratePry() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    this._sfxTone(180, t, 0.09, 'sawtooth', 0.11);
    this._sfxTone(420, t + 0.06, 0.08, 'square', 0.07);
    this._sfxTone(940, t + 0.12, 0.11, 'triangle', 0.11);
  }

  sfxTwistJackpot() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    [329.63, 440, 554.37, 659.25, 880, 1108.73].forEach((f, i) =>
      this._sfxTone(f, t + i * 0.055, 0.45, 'triangle', 0.16)
    );
  }

  sfxInterruptAlert() {
    this.ensureReady();
    if (!this.sfxCtx) return;
    const t = this.sfxCtx.currentTime;
    this._sfxTone(660, t, 0.12, 'sawtooth', 0.11);
    this._sfxTone(520, t + 0.13, 0.18, 'sawtooth', 0.11);
    this._sfxTone(880, t + 0.28, 0.24, 'triangle', 0.14);
  }

  // ---- Mechanical Combination Padlock & Slot-Reel Heartbeat Foley ----
  sfxPadlockTick(step = 0) {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    const freq = 950 + (step % 5) * 140;
    this._sfxTone(freq, t, 0.025, 'square', 0.08);
    this._sfxTone(freq * 1.8, t + 0.008, 0.02, 'triangle', 0.06);
  }

  sfxPadlockUnlock() {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    // Metallic bolt release + spring clack!
    this._sfxTone(360, t, 0.06, 'sawtooth', 0.16);
    this._sfxTone(1420, t + 0.03, 0.09, 'triangle', 0.18);
    this._sfxTone(2150, t + 0.055, 0.12, 'sine', 0.14);
  }

  sfxSlotTick(intensity = 0) {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    const base = 760 + intensity * 460;
    this._sfxTone(base, t, 0.022, 'triangle', 0.075);
  }

  sfxReelLock(reelIdx = 0, dramatic = false) {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    // Heavy mechanical tumbler clunk + ascending chime
    const osc = this.ctxOrSfx().createOscillator();
    const g = this.ctxOrSfx().createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(dramatic ? 220 : 175, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.09);
    g.gain.setValueAtTime((dramatic ? 0.42 : 0.28) * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.sfxCtx.destination);
    osc.start(t);
    osc.stop(t + 0.14);

    const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99];
    const pitch = scale[Math.min(reelIdx, scale.length - 1)];
    this._sfxTone(pitch, t + 0.015, dramatic ? 0.28 : 0.14, 'triangle', dramatic ? 0.18 : 0.12);
  }

  sfxHeartbeatThump(strong = false) {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    const playBeat = (offset, startHz, amp) => {
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, t + offset);
      osc.frequency.exponentialRampToValueAtTime(30, t + offset + 0.15);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp * this.volume, t + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.22);
      osc.connect(g);
      g.connect(this.sfxCtx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.24);
    };
    playBeat(0, strong ? 88 : 74, strong ? 0.62 : 0.44);
    playBeat(0.18, strong ? 68 : 58, strong ? 0.42 : 0.28);
  }

  sfxOverdriveSiren() {
    this.ensureReady();
    if (!this.sfxCtx || this.muted) return;
    const t = this.sfxCtx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this._sfxTone(f, t + i * 0.07, 0.22, 'sawtooth', 0.13);
    });
  }

  ctxOrSfx() {
    return this.sfxCtx;
  }
}

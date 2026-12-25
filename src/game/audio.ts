/**
 * Procedural Web Audio synthesizer for relaxing music-box / ambient lo-fi BGM
 * and crisp Match-3 harmonic sound effects. Works 100% offline inside iOS 16 Safari & WKWebView.
 */
class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterMusic: GainNode | null = null;
  private masterSfx: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicOn = true;
  private sfxOn = true;
  private musicVolume = 80;
  private sfxVolume = 85;
  private chordIndex = 0;
  private beatStep = 0;
  private unlocked = false;

  // Warm calming Cmaj9 -> Am9 -> Fmaj9 -> G6 chord progression (Hz)
  private readonly chords: number[][] = [
    [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
    [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj9
    [196.0, 246.94, 293.66, 329.63, 440.0],  // G6/9
  ];

  // Ascending pentatonic scale for combo match chimes
  private readonly comboScale = [
    523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51,
  ];

  private computeMusicGain(): number {
    if (!this.musicOn || this.musicVolume <= 0) return 0;
    return 0.3 * (this.musicVolume / 100);
  }

  private computeSfxGain(): number {
    if (!this.sfxOn || this.sfxVolume <= 0) return 0;
    return 0.52 * (this.sfxVolume / 100);
  }

  public configure(musicOn: boolean, sfxOn: boolean, musicVolume = 80, sfxVolume = 85): void {
    this.musicOn = musicOn;
    this.sfxOn = sfxOn;
    this.musicVolume = Math.max(0, Math.min(100, musicVolume));
    this.sfxVolume = Math.max(0, Math.min(100, sfxVolume));
    if (this.masterMusic && this.ctx) {
      this.masterMusic.gain.setTargetAtTime(this.computeMusicGain(), this.ctx.currentTime, 0.12);
    }
    if (this.masterSfx && this.ctx) {
      this.masterSfx.gain.setTargetAtTime(this.computeSfxGain(), this.ctx.currentTime, 0.06);
    }
    if (this.musicOn && this.musicVolume > 0 && this.unlocked && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterMusic = this.ctx.createGain();
      this.masterSfx = this.ctx.createGain();
      this.masterMusic.gain.value = this.computeMusicGain();
      this.masterSfx.gain.value = this.computeSfxGain();
      this.masterMusic.connect(this.ctx.destination);
      this.masterSfx.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.musicOn && this.musicVolume > 0 && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Play a gentle note every 680ms (~88 BPM relaxed pulse)
    this.playMusicBeat();
    this.musicTimer = window.setInterval(() => {
      if (!this.musicOn || !this.ctx || this.ctx.state !== 'running') return;
      this.playMusicBeat();
    }, 680);
  }

  public stopAll(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    if (!this.ctx || !this.masterMusic) return;
    const now = this.ctx.currentTime;
    const chord = this.chords[this.chordIndex % this.chords.length];

    // On beat 0 of every 4-beat bar, swell a warm ambient pad chord
    if (this.beatStep === 0) {
      chord.slice(0, 3).forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const filter = this.ctx!.createBiquadFilter();
        const env = this.ctx!.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * 0.5, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.11, now + 0.55);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 2.9);
        osc.connect(filter);
        filter.connect(env);
        env.connect(this.masterMusic!);
        osc.start(now);
        osc.stop(now + 3.0);
      });
    }

    // Soft kalimba / music-box pluck melody
    const pattern = [0, 2, 4, 3, 1, 2, 4, 2];
    const noteIdx = pattern[this.beatStep % pattern.length] % chord.length;
    const octaveMult = this.beatStep % 3 === 2 ? 2 : 1;
    const freq = chord[noteIdx] * octaveMult;

    if (this.beatStep % 4 !== 3 || Math.random() > 0.35) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      osc.connect(env);
      env.connect(this.masterMusic);
      osc.start(now);
      osc.stop(now + 1.5);
    }

    // Gentle high bell shimmer every 8 beats
    if (this.beatStep === 2 || this.beatStep === 6) {
      const shimmer = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(chord[4] * 2, now + 0.12);
      env.gain.setValueAtTime(0.0001, now + 0.12);
      env.gain.linearRampToValueAtTime(0.045, now + 0.15);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      shimmer.connect(env);
      env.connect(this.masterMusic);
      shimmer.start(now + 0.12);
      shimmer.stop(now + 1.25);
    }

    this.beatStep += 1;
    if (this.beatStep >= 8) {
      this.beatStep = 0;
      this.chordIndex = (this.chordIndex + 1) % this.chords.length;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.22,
    delay = 0,
    endFreq?: number
  ): void {
    if (!this.sfxOn || !this.ctx || !this.masterSfx) return;
    if (this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env);
    env.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public sfxSelect(): void {
    this.playTone(580, 0.075, 'sine', 0.15, 0, 720);
  }

  public sfxSwap(): void {
    this.playTone(340, 0.09, 'triangle', 0.14, 0, 480);
  }

  public sfxInvalid(): void {
    this.playTone(230, 0.11, 'triangle', 0.16, 0, 175);
    this.playTone(185, 0.13, 'triangle', 0.14, 0.07, 140);
  }

  public sfxMatch(combo: number, count: number): void {
    const idx = Math.min(this.comboScale.length - 1, Math.max(0, combo - 1));
    const base = this.comboScale[idx];
    this.playTone(base, 0.24, 'sine', 0.26);
    this.playTone(base * 1.25, 0.28, 'triangle', 0.14, 0.04);
    if (count >= 4) {
      this.playTone(base * 1.5, 0.34, 'sine', 0.2, 0.07);
    }
  }

  public sfxStriped(): void {
    this.playTone(320, 0.26, 'sawtooth', 0.08, 0, 1240);
    this.playTone(640, 0.3, 'sine', 0.18, 0.02, 1680);
  }

  public sfxBomb(): void {
    this.playTone(180, 0.32, 'triangle', 0.28, 0, 52);
    this.playTone(520, 0.22, 'sine', 0.16, 0.02, 180);
  }

  public sfxColorBomb(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.playTone(f, 0.38, 'sine', 0.17, i * 0.055);
    });
  }

  public sfxIce(): void {
    this.playTone(1480, 0.09, 'sine', 0.12, 0, 2100);
    this.playTone(1960, 0.11, 'triangle', 0.08, 0.03, 1280);
  }

  public sfxHint(): void {
    this.playTone(783.99, 0.18, 'sine', 0.16, 0);
    this.playTone(1046.5, 0.26, 'sine', 0.18, 0.09);
  }

  public sfxShuffle(): void {
    [420, 520, 620, 740].forEach((f, i) => {
      this.playTone(f, 0.12, 'triangle', 0.11, i * 0.05);
    });
  }

  public sfxWin(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((f, i) => {
      this.playTone(f, 0.45 + i * 0.08, 'sine', 0.2, i * 0.09);
      this.playTone(f * 0.5, 0.45, 'triangle', 0.1, i * 0.09);
    });
  }

  public sfxLose(): void {
    const notes = [392.0, 349.23, 329.63, 261.63];
    notes.forEach((f, i) => {
      this.playTone(f, 0.36, 'triangle', 0.16, i * 0.14);
    });
  }
}

export const gameAudio = new GameAudioEngine();

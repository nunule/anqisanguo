const AUDIO_PATH = '/assets/original/audio/';

// Pentatonic frequencies (D minor pentatonic / Yu mode: D, F, G, A, C)
const NOTES = {
  D3: 146.83, F3: 174.61, G3: 196.00, A3: 220.00, C4: 261.63,
  D4: 293.66, F4: 349.23, G4: 392.00, A4: 440.00, C5: 523.25, D5: 587.33,
};

// Evocative Three Kingdoms strategic melody sequence: [note, duration in beats]
const BGM_MELODY = [
  ['D4', 2], ['A4', 2], ['G4', 1.5], ['F4', 0.5], ['D4', 2],
  ['C4', 1.5], ['D4', 0.5], ['F4', 2], ['G4', 2], ['A4', 4],
  ['D5', 2], ['C5', 1.5], ['A4', 0.5], ['G4', 2], ['F4', 2],
  ['G4', 1.5], ['A4', 0.5], ['F4', 2], ['D4', 2], ['D3', 4],
];

export class SoundManager {
  constructor() {
    this.enabled = true;
    this.voices = true;
    this.musicEnabled = false;
    this.volume = 0.7;
    this.musicVolume = 0.22;
    this.cache = new Map();
    this.active = new Set();
    this.audioCtx = null;
    this.bgmTimer = null;
    this.bgmIndex = 0;
  }
  play(file, voice = false) {
    if (!this.enabled || (voice && !this.voices) || !file) return;
    let cached = this.cache.get(file);
    if (!cached) { cached = new Audio(AUDIO_PATH + file.toLowerCase()); this.cache.set(file, cached); }
    const audio = cached.cloneNode();
    audio.volume = this.volume;
    this.active.add(audio);
    const release = () => this.active.delete(audio);
    audio.addEventListener('ended', release, { once: true });
    audio.play().catch(release);
  }
  stop() {
    for (const audio of this.active) audio.pause();
    this.active.clear();
  }
  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stop();
      if (this.musicEnabled) this.pauseMusic();
    } else if (this.musicEnabled) {
      this.resumeMusic();
    }
    return this.enabled;
  }
  click() { this.play('t30.wav'); }
  step() { this.play('t31.wav'); }
  cancel() { this.play('t31.wav'); }
  flip() { this.play('t32.wav'); }
  select(character) { if (character?.sound != null) this.play(`t4${String(character.sound).padStart(2, '0')}.wav`, true); }
  attack(character) { if (character?.sound != null) this.play(`at0${String(character.sound).padStart(2, '0')}.wav`, true); }
  hurt(character) { if (character?.sound != null) this.play(`bt0${String(character.sound).padStart(2, '0')}.wav`, true); }

  initAudioContext() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx?.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.pauseMusic();
    }
    return this.musicEnabled;
  }

  startMusic() {
    const ctx = this.initAudioContext();
    if (!ctx) return;
    this.pauseMusic();
    this.bgmIndex = 0;
    const beatMs = 600;

    const scheduleNext = () => {
      if (!this.musicEnabled || !this.enabled) return;
      const [noteName, beats] = BGM_MELODY[this.bgmIndex];
      this.playSynthNote(NOTES[noteName] || 293.66, beats * (beatMs / 1000));
      this.bgmIndex = (this.bgmIndex + 1) % BGM_MELODY.length;
      this.bgmTimer = setTimeout(scheduleNext, beats * beatMs);
    };

    scheduleNext();
  }

  pauseMusic() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  resumeMusic() {
    if (this.musicEnabled && !this.bgmTimer) {
      this.startMusic();
    }
  }

  playSynthNote(freq, duration) {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(350, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.musicVolume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.1, duration * 0.95));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }
}
export const sounds = new SoundManager();

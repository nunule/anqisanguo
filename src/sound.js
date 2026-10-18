const AUDIO_PATH = '/assets/original/audio/';
export class SoundManager {
  constructor() { this.enabled = true; this.voices = true; this.volume = 0.7; this.cache = new Map(); this.active = new Set(); }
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
  stop() { for (const audio of this.active) audio.pause(); this.active.clear(); }
  toggle() { this.enabled = !this.enabled; if (!this.enabled) this.stop(); return this.enabled; }
  click() { this.play('t30.wav'); }
  flip() { this.play('t32.wav'); }
  select(character) { if (character?.sound != null) this.play(`t4${String(character.sound).padStart(2, '0')}.wav`, true); }
  attack(character) { if (character?.sound != null) this.play(`at0${String(character.sound).padStart(2, '0')}.wav`, true); }
  hurt(character) { if (character?.sound != null) this.play(`bt0${String(character.sound).padStart(2, '0')}.wav`, true); }
}
export const sounds = new SoundManager();

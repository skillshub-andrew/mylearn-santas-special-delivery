// Original procedural festive soundtrack and gameplay cues. No external audio assets.
export type AudioSettings = { music: boolean; effects: boolean; volume: number }
const STORAGE_KEY = 'gift-of-learning-audio-v1'
const defaults: AudioSettings = { music: true, effects: true, volume: 0.55 }
export function loadAudioSettings(): AudioSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (!stored || typeof stored !== 'object') return { ...defaults }
    return {
      music: typeof stored.music === 'boolean' ? stored.music : defaults.music,
      effects: typeof stored.effects === 'boolean' ? stored.effects : defaults.effects,
      volume: typeof stored.volume === 'number' && Number.isFinite(stored.volume)
        ? Math.min(1, Math.max(0, stored.volume)) : defaults.volume,
    }
  } catch { return { ...defaults } }
}
const NOTES: Record<string, number> = {
  C3: 130.81, G3: 196, A3: 220, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392,
  A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25,
  F5: 698.46, G5: 783.99, A5: 880,
}
const MELODY = [
  'E5','G5','A5','G5','E5','D5','C5','D5',
  'E5','G5','C5','E5','D5','C5','B4','G4',
  'A4','C5','E5','C5','A4','G4','F4','G4',
  'A4','D5','F5','E5','D5','C5','G4','C5',
]
const CHORDS = [
  ['C4','E4','G4'], ['G3','B3','D4'],
  ['A3','C4','E4'], ['F4','A4','C5'],
]
export class FestiveAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private timer: number | null = null
  private active = false
  private nextBeat = 0
  private beatIndex = 0
  private settings: AudioSettings = loadAudioSettings()
  private lastMove = 0
  get preferences() { return { ...this.settings } }
  update(settings: AudioSettings) {
    this.settings = { ...settings, volume: Math.max(0, Math.min(1, settings.volume)) }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings)) } catch { /* blocked storage */ }
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.settings.volume, this.context.currentTime, 0.025)
    if (!this.settings.music) this.stopMusic()
    else if (this.active) this.startMusic()
  }
  async activate() {
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.master = this.context.createGain()
        this.master.gain.value = this.settings.volume
        this.master.connect(this.context.destination)
      }
      if (this.context.state === 'suspended') await this.context.resume()
      return this.context.state === 'running'
    } catch { return false }
  }
  setPlaying(playing: boolean) {
    this.active = playing
    if (playing && this.settings.music && this.context?.state === 'running') this.startMusic()
    else this.stopMusic()
  }
  private voice(frequency: number, time: number, duration: number, gain: number, type: OscillatorType = 'sine', endFrequency?: number) {
    if (!this.context || !this.master) return
    const osc = this.context.createOscillator()
    const envelope = this.context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, time)
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(20,endFrequency), time + duration)
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002,gain), time + Math.min(0.02, duration / 3))
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(envelope).connect(this.master)
    osc.start(time)
    osc.stop(time + duration + 0.02)
  }
  private startMusic() {
    if (!this.context || this.timer !== null) return
    this.nextBeat = this.context.currentTime + 0.06
    this.beatIndex = 0
    const schedule = () => {
      if (!this.context || !this.settings.music || !this.active) return
      const beatDuration = 60 / 112
      while (this.nextBeat < this.context.currentTime + 0.18) {
        const index = this.beatIndex % MELODY.length
        const note = NOTES[MELODY[index]]
        this.voice(note, this.nextBeat, beatDuration * 0.85, 0.065, 'sine')
        this.voice(note * 2, this.nextBeat, beatDuration * 0.28, 0.016, 'triangle')
        if (index % 8 === 0) {
          const chord = CHORDS[Math.floor(index / 8)]
          for (const name of chord) this.voice(NOTES[name], this.nextBeat, beatDuration * 7.5, 0.016, 'triangle')
        }
        if (index % 2 === 0) this.voice(130.81 * [1,1.5,1.25,1.333][Math.floor(index / 8)], this.nextBeat, beatDuration * 1.7, 0.026, 'sine')
        if (index % 2 === 1) this.voice(1320, this.nextBeat, 0.045, 0.008, 'triangle')
        this.beatIndex++
        this.nextBeat += beatDuration
      }
    }
    schedule()
    this.timer = window.setInterval(schedule, 65)
  }
  private stopMusic() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
  }
  cue(name: 'drop'|'delivery'|'perfect'|'miss'|'hit'|'cloud'|'complete'|'gameover'|'move'|'pause') {
    if (!this.settings.effects || this.settings.volume <= 0 || !this.context || this.context.state !== 'running') return
    const t = this.context.currentTime + 0.005
    switch (name) {
      case 'drop':
        this.voice(740,t,0.15,0.13,'sine',420); this.voice(980,t+0.06,0.16,0.07); break
      case 'delivery':
        [523.25,659.25,783.99].forEach((f,i)=>this.voice(f,t+i*0.09,0.28,0.12)); break
      case 'perfect':
        [523.25,659.25,783.99,1046.5].forEach((f,i)=>this.voice(f,t+i*0.075,0.38,0.13)); break
      case 'miss': this.voice(310,t,0.23,0.12,'triangle',185); break
      case 'hit':
        this.voice(160,t,0.38,0.22,'sawtooth',62); this.voice(87,t+0.06,0.3,0.11,'triangle'); break
      case 'cloud': this.voice(360,t,0.52,0.045,'sine',220); break
      case 'complete':
        [392,523.25,659.25,783.99,1046.5].forEach((f,i)=>this.voice(f,t+i*0.12,0.65,0.12)); break
      case 'gameover': [392,330,262,196].forEach((f,i)=>this.voice(f,t+i*0.19,0.37,0.11,'triangle')); break
      case 'pause': this.voice(440,t,0.13,0.06,'sine',330); break
      case 'move':
        if (t - this.lastMove < 0.75) return
        this.lastMove=t
        this.voice(900,t,0.16,0.02,'sine',1200)
    }
  }
  dispose() {
    this.stopMusic()
    this.active = false
    void this.context?.close()
    this.context = null
    this.master = null
  }
}

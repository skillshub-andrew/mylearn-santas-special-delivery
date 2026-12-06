// Original festive score and diegetic effects. Synthesised with Web Audio, no licensed audio files.
export type AudioSettings = { music: boolean; effects: boolean; volume: number }
export type AudioCue = 'drop' | 'delivery' | 'perfect' | 'assisted' | 'miss' |
  'bird' | 'tree' | 'building' | 'chimney' | 'rooftop' | 'cloud' |
  'complete' | 'gameover' | 'pause'
const STORAGE_KEY = 'gift-of-learning-audio-v1'
const defaults: AudioSettings = { music: true, effects: true, volume: 0.55 }
export function loadAudioSettings(): AudioSettings {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (!stored || typeof stored !== 'object') return { ...defaults }
    const s = stored as Partial<AudioSettings>
    return {
      music: typeof s.music === 'boolean' ? s.music : defaults.music,
      effects: typeof s.effects === 'boolean' ? s.effects : defaults.effects,
      volume: typeof s.volume === 'number' && Number.isFinite(s.volume)
        ? Math.min(1, Math.max(0, s.volume)) : defaults.volume,
    }
  } catch { return { ...defaults } }
}
const N: Record<string, number> = {
  C3:130.81,D3:146.83,E3:164.81,F3:174.61,G3:196,A3:220,B3:246.94,
  C4:261.63,D4:293.66,E4:329.63,F4:349.23,G4:392,A4:440,B4:493.88,
  C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99,A5:880,B5:987.77,C6:1046.5,
}
// Original lilting 6/8 melody; each array position is one eighth-note.
const MELODY = [
  'G5','E5','G5','C6','G5','E5', 'A5','F5','A5','C6','A5','F5',
  'G5','E5','G5','B5','G5','D5', 'E5','C5','E5','G5','E5','C5',
  'A5','F5','A5','C6','A5','F5', 'G5','E5','G5','B5','G5','D5',
  'E5','G5','C6','G5','E5','C5', 'D5','E5','G5','E5','D5','C5',
]
const HARMONY: Array<[string,string,string,string]> = [
  ['C3','C4','E4','G4'],['F3','F4','A4','C5'],
  ['G3','G4','B4','D5'],['C3','C4','E4','G4'],
  ['F3','F4','A4','C5'],['G3','G4','B4','D5'],
  ['C3','C4','E4','G4'],['G3','G4','B4','D5'],
]
export class FestiveAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private musicBus: GainNode | null = null
  private effectsBus: GainNode | null = null
  private timer: number | null = null
  private active = false
  private nextBeat = 0
  private beatIndex = 0
  private lastBell = 0
  private settings = loadAudioSettings()
  update(settings: AudioSettings) {
    this.settings = { ...settings, volume: Math.min(1, Math.max(0, settings.volume)) }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings)) } catch { /* storage blocked */ }
    this.refreshLevels()
    if (!this.settings.music) this.stopMusic()
    else if (this.active) this.startMusic()
  }
  private refreshLevels() {
    if (!this.context) return
    const t = this.context.currentTime
    this.master?.gain.setTargetAtTime(this.settings.volume, t, 0.025)
    this.musicBus?.gain.setTargetAtTime(this.active && this.settings.music ? 0.44 : 0, t, 0.035)
    this.effectsBus?.gain.setTargetAtTime(this.settings.effects ? 0.75 : 0, t, 0.02)
  }
  async activate() {
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.master = this.context.createGain()
        this.musicBus = this.context.createGain()
        this.effectsBus = this.context.createGain()
        this.musicBus.connect(this.master)
        this.effectsBus.connect(this.master)
        this.master.connect(this.context.destination)
        this.refreshLevels()
      }
      if (this.context.state === 'suspended') await this.context.resume()
      return this.context.state === 'running'
    } catch { return false }
  }
  setPlaying(playing: boolean) {
    this.active = playing
    if (playing && this.settings.music && this.context?.state === 'running') this.startMusic()
    else this.stopMusic()
    this.refreshLevels()
  }
  private tone(f: number, t: number, length: number, gain: number, type: OscillatorType,
    bus: GainNode | null, slide?: number) {
    if (!this.context || !bus) return
    const osc = this.context.createOscillator()
    const amp = this.context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f, t)
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(25,slide),t + length)
    amp.gain.setValueAtTime(0.0001,t)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002,gain),t + Math.min(0.012,length / 4))
    amp.gain.exponentialRampToValueAtTime(0.0001,t + length)
    osc.connect(amp).connect(bus)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
  private bell(f: number, t: number, duration: number, volume: number, bus: GainNode | null) {
    this.tone(f,t,duration,volume,'sine',bus)
    this.tone(f * 2.01,t,duration * 0.42,volume * 0.28,'sine',bus)
    this.tone(f * 3.94,t,duration * 0.20,volume * 0.10,'sine',bus)
  }
  private sleighBell(t: number, volume = 0.055) {
    // Two short, offset high chimes evoke a sleigh-bell shake without noise samples.
    this.bell(1680,t,0.085,volume,this.musicBus)
    this.bell(2130,t+0.034,0.10,volume * 0.7,this.musicBus)
  }
  private startMusic() {
    if (!this.context || this.timer !== null) return
    const context = this.context
    this.nextBeat = context.currentTime + 0.08
    this.beatIndex = 0
    const schedule = () => {
      if (!this.active || !this.settings.music) return
      const step = 60 / 165 // fast, lilting eighth-notes in 6/8
      while (this.nextBeat < context.currentTime + 0.18) {
        const i = this.beatIndex % MELODY.length
        const t = this.nextBeat
        const note = N[MELODY[i]]
        this.bell(note,t,step * 1.6,0.105,this.musicBus)
        if (i % 3 === 0) this.tone(note/2,t,step*1.75,0.085,'triangle',this.musicBus)
        const bar = Math.floor(i/6)
        const chord = HARMONY[bar]
        if (i % 6 === 0) {
          this.tone(N[chord[0]],t,step*3,0.135,'triangle',this.musicBus)
          for (const name of chord.slice(1)) this.tone(N[name],t,step*5.6,0.035,'sine',this.musicBus)
        }
        if (i % 6 === 3) this.tone(N[chord[0]] * 1.5,t,step*2.7,0.11,'triangle',this.musicBus)
        if (i % 3 !== 2) this.sleighBell(t,i%6===0?0.062:0.039)
        this.beatIndex++
        this.nextBeat += step
      }
    }
    schedule()
    this.timer=window.setInterval(schedule,55)
  }
  private stopMusic() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
  }
  // Gentle bells occur only while actively steering, never on key-down alone.
  setMovement(steering: boolean) {
    if (!steering || !this.active || !this.settings.effects ||
        !this.context || this.context.state !== 'running') return
    const t = this.context.currentTime
    if (t-this.lastBell < 0.55) return
    this.lastBell = t
    this.bell(1140,t,0.16,0.034,this.effectsBus)
  }
  cue(cue: AudioCue) {
    if (!this.settings.effects || this.settings.volume <= 0 ||
        !this.context || this.context.state !== 'running') return
    const t=this.context.currentTime+0.004
    const fx=this.effectsBus
    switch(cue) {
      case 'drop':
        // Short whoosh follows the gift's release, not a scoring fanfare.
        this.tone(710,t,0.22,0.12,'triangle',fx,280)
        this.bell(890,t+0.05,0.14,0.075,fx)
        break
      case 'perfect':
        [N.C5,N.E5,N.G5,N.C6].forEach((f,i)=>this.bell(f,t+i*0.08,0.60,0.18,fx))
        break
      case 'delivery':
        [N.C5,N.E5,N.G5].forEach((f,i)=>this.bell(f,t+i*0.09,0.43,0.13,fx))
        break
      case 'assisted':
        [N.C5,N.E5].forEach((f,i)=>this.bell(f,t+i*0.11,0.32,0.115,fx))
        break
      case 'miss':
        this.tone(290,t,0.24,0.09,'triangle',fx,175)
        break
      case 'bird':
        this.tone(770,t,0.17,0.12,'sine',fx,340)
        this.tone(640,t+0.08,0.20,0.08,'triangle',fx,270)
        break
      case 'tree':
        this.tone(190,t,0.26,0.11,'triangle',fx,108)
        this.bell(1000,t+0.12,0.15,0.065,fx)
        break
      case 'building':
      case 'rooftop':
        this.tone(150,t,0.35,0.17,'triangle',fx,65)
        this.tone(91,t+0.035,0.25,0.10,'sawtooth',fx,55)
        break
      case 'chimney':
        this.tone(320,t,0.28,0.14,'triangle',fx,115)
        this.bell(700,t+0.06,0.10,0.08,fx)
        break
      case 'cloud':
        this.tone(485,t,0.6,0.07,'sine',fx,210)
        break
      case 'complete':
        [N.C5,N.E5,N.G5,N.C6,N.G5,N.C6].forEach((f,i)=>this.bell(f,t+i*0.15,0.75,0.18,fx))
        break
      case 'gameover':
        [N.G4,N.F4,N.E4,N.C4].forEach((f,i)=>this.bell(f,t+i*0.18,0.38,0.105,fx))
        break
      case 'pause':
        this.bell(N.G4,t,0.16,0.06,fx)
        break
    }
  }
  dispose() {
    this.stopMusic()
    void this.context?.close()
    this.context=null
    this.master=null
    this.musicBus=null
    this.effectsBus=null
  }
}

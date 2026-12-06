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
// Jingle Bells is a public-domain composition; this is an original synthesized arrangement.
const MELODY: Array<string | null> = [
'E5','E5','E5',null,'E5','E5','E5',null,'E5','G5','C5','D5','E5',null,null,null,
'F5','F5','F5','F5','F5','E5','E5','E5','E5','D5','D5','E5','D5',null,'G5',null,
'E5','E5','E5',null,'E5','E5','E5',null,'E5','G5','C5','D5','E5',null,null,null,
'F5','F5','F5','F5','F5','E5','E5','E5','G5','G5','F5','D5','C5',null,null,null,
]
const HARMONY: Array<[string,string,string,string]> = Array.from({length:16},(_,i) =>
 i===4||i===12 ? ['F3','F4','A4','C5'] :
 i===6||i===7||i===14 ? ['G3','G4','B4','D5'] : ['C3','C4','E4','G4'])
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
  private noiseBuffer: AudioBuffer | null = null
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
        this.noiseBuffer=this.context.createBuffer(1,Math.floor(this.context.sampleRate*2),this.context.sampleRate)
        const samples=this.noiseBuffer.getChannelData(0)
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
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
  private noise(t:number,duration:number,volume:number,kind:BiquadFilterType,start:number,end:number,channel:GainNode|null) {
    if(!this.context || !channel || !this.noiseBuffer)return
    const source=this.context.createBufferSource(),filter=this.context.createBiquadFilter(),gain=this.context.createGain()
    source.buffer=this.noiseBuffer
    filter.type=kind
    filter.frequency.setValueAtTime(start,t)
    filter.frequency.exponentialRampToValueAtTime(Math.max(40,end),t+duration)
    gain.gain.setValueAtTime(0.0001,t)
    gain.gain.linearRampToValueAtTime(volume,t+Math.min(0.012,duration/4))
    gain.gain.exponentialRampToValueAtTime(0.0001,t+duration)
    source.connect(filter).connect(gain).connect(channel)
    source.start(t);source.stop(t+duration+0.01)
  }
  private sleighBell(t: number, volume = 0.055) {
    // Two short, offset high chimes evoke a sleigh-bell shake without noise samples.
    this.bell(1680,t,0.085,volume,this.musicBus)
    this.bell(2130,t+0.034,0.10,volume * 0.7,this.musicBus)
  }
  private startMusic() {
    if(!this.context||this.timer!==null)return
    const ctx=this.context
    this.nextBeat=ctx.currentTime+0.08
    this.beatIndex=0
    const schedule=()=>{
      if(!this.active||!this.settings.music)return
      const step=60/200
      while(this.nextBeat<ctx.currentTime+0.2){
        const i=this.beatIndex%MELODY.length,t=this.nextBeat,key=MELODY[i]
        if(key){this.bell(N[key],t,step*1.7,0.14,this.musicBus);this.tone(N[key]/2,t,step*1.2,0.034,'triangle',this.musicBus)}
        const chord=HARMONY[Math.floor(i/4)]
        if(i%4===0){this.tone(N[chord[0]],t,step*1.9,0.18,'triangle',this.musicBus);
          for(const note of chord.slice(1))this.tone(N[note],t,step*3.6,0.028,'sine',this.musicBus)}
        if(i%4===2)for(const note of chord.slice(1))this.tone(N[note],t,step*1.5,0.052,'triangle',this.musicBus)
        this.noise(t,i%2===0?0.075:0.04,i%2===0?0.032:0.015,'highpass',6100,3800,this.musicBus)
        if(i%2===0)this.sleighBell(t,0.041)
        this.beatIndex++;this.nextBeat+=step
      }
    }
    schedule();this.timer=window.setInterval(schedule,55)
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
        // Startled bird: a quick high chirp and downward squawk.
        this.tone(1450,t,0.11,0.11,'sine',fx,2050)
        this.tone(1780,t+0.09,0.2,0.10,'sawtooth',fx,620)
        this.noise(t+0.08,0.14,0.05,'bandpass',2900,900,fx)
        break
      case 'tree':
        // Wooden crack and falling snow.
        this.noise(t,0.15,0.21,'bandpass',920,290,fx)
        this.tone(155,t,0.2,0.1,'triangle',fx,85)
        this.noise(t+0.11,0.42,0.08,'highpass',2400,980,fx)
        break
      case 'building':
      case 'rooftop':
        // Deep solid wall impact, grit and falling debris.
        this.tone(125,t,0.34,0.27,'triangle',fx,45)
        this.noise(t,0.32,0.28,'lowpass',1250,220,fx)
        this.noise(t+0.12,0.33,0.11,'bandpass',1700,440,fx)
        break
      case 'chimney':
        // Brick crack and metal flue ring.
        this.noise(t,0.19,0.20,'bandpass',1600,350,fx)
        this.tone(310,t,0.24,0.15,'triangle',fx,105)
        this.tone(640,t+0.04,0.32,0.07,'sine',fx,480)
        break
      case 'cloud':
        // Gentle rush of air, no impact tone.
        this.noise(t,0.85,0.19,'bandpass',2400,380,fx)
        this.noise(t+0.09,0.75,0.07,'lowpass',1500,400,fx)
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
    this.noiseBuffer=null
  }
}

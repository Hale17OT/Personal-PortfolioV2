type Cue = 'page' | 'nib' | 'bubble' | 'bell'

// All sources are synthesized locally and share one gain and one user-activated context.
export function createSoundscape() {
  const audio = new AudioContext()
  const master = audio.createGain()
  master.gain.value = 0
  master.connect(audio.destination)
  const field = (pan: number) => {
    const node = audio.createStereoPanner()
    node.pan.value = pan
    node.connect(master)
    return node
  }
  const desk = field(-.65), fire = field(.63), spring = field(.08)
  const noise = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1

  function rustle(out: AudioNode, hz: number, level: number, duration = 0, delay = 0) {
    const source = audio.createBufferSource()
    source.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = .69
    const envelope = audio.createGain()
    const t = audio.currentTime + delay
    source.connect(filter).connect(envelope).connect(out)
    if (duration) {
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(level, t + duration * .28)
      envelope.gain.exponentialRampToValueAtTime(.0001, t + duration)
      filter.frequency.exponentialRampToValueAtTime(hz * .46, t + duration)
      source.start(t, Math.random()*3)
      source.stop(t + duration)
    } else {
      envelope.gain.value = level
      source.loop = true
      source.start(t)
    }
  }
  function tone(out: AudioNode, from: number, to: number, level: number, duration: number, delay = 0) {
    const t = audio.currentTime + delay
    const note = audio.createOscillator()
    const gain = audio.createGain()
    note.frequency.setValueAtTime(from, t)
    note.frequency.exponentialRampToValueAtTime(to, t + duration)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level, t + .008)
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration)
    note.connect(gain).connect(out)
    note.start(t)
    note.stop(t + duration)
  }
  rustle(spring, 560, .043)
  rustle(spring, 2700, .009)
  rustle(fire, 126, .032)
  let audible = false
  return {
    async setAudible(next: boolean) {
      audible = next
      const t = audio.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setTargetAtTime(next ? .72 : 0, t, .012)
      if (next) await audio.resume()
      else await audio.suspend()
    },
    cue(kind: Cue) {
      if (!audible || audio.state !== 'running') return
      if (kind === 'page') rustle(fire, 1900, .065, .55)
      if (kind === 'nib') {
        for (let i=0;i<4;i++) rustle(desk, 4100-i*390, .025, .105, i*.135)
      }
      if (kind === 'bubble') {
        tone(fire, 162, 348, .047, .105)
        tone(fire, 191, 382, .028, .088, .17)
      }
      if (kind === 'bell') {
        tone(spring, 587, 587, .045, 1.1)
        tone(spring, 882, 880, .019, .78, .06)
      }
    },
    close: () => audio.close(),
  }
}

/** Generated ambience and transition sweeps. No audio files. */
let ctx: AudioContext | null = null
let master: GainNode

function start() {
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 520
  filter.connect(master)
  const lfo = ctx.createOscillator()
  const depth = ctx.createGain()
  lfo.frequency.value = 0.06
  depth.gain.value = 240
  lfo.connect(depth).connect(filter.frequency)
  lfo.start()
  ;[110, 164.81, 220, 277.18, 329.63].forEach((f, i) => {
    const o = ctx!.createOscillator()
    const g = ctx!.createGain()
    o.type = i % 2 ? 'sine' : 'triangle'
    o.frequency.value = f
    o.detune.value = (i - 2) * 4
    g.gain.value = 0.13 / (1 + i * 0.4)
    o.connect(g).connect(filter)
    o.start()
  })
}

export function setSound(on: boolean) {
  if (!ctx) {
    if (!on) return
    start()
  }
  void ctx!.resume()
  master.gain.setTargetAtTime(on ? 0.35 : 0, ctx!.currentTime, 0.5)
}

export function whoosh(forward: boolean) {
  if (!ctx || master.gain.value < 0.02) return
  const now = ctx.currentTime
  const buf = ctx.createBuffer(1, ctx.sampleRate * 1.8, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 1.4
  band.frequency.setValueAtTime(260, now)
  band.frequency.exponentialRampToValueAtTime(1500, now + 0.7)
  band.frequency.exponentialRampToValueAtTime(200, now + 1.8)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(0.3, now + 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.75)
  const pan = ctx.createStereoPanner()
  pan.pan.setValueAtTime(forward ? -0.6 : 0.6, now)
  pan.pan.linearRampToValueAtTime(forward ? 0.6 : -0.6, now + 1.6)
  src.connect(band).connect(g).connect(pan).connect(master)
  src.start()
}

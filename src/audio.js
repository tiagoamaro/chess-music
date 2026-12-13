// The two registers never overlap. Both follow a C major pentatonic scale.
export const files = ['C3', 'D3', 'E3', 'G3', 'A3', 'C4', 'D4', 'E4']
export const ranks = ['G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6']
export const sampleRate = 22050
const instruments = {
  // Frequency ratio, amplitude, decay rate. Upper partials fade first.
  piano: [[1, 1, 3.4], [2.001, .38, 6], [3.003, .17, 8], [4.009, .09, 15], [5.02, .065, 24], [1.002, .22, 4]],
  marimba: [[1, 1.45, 5], [3.99, .32, 17], [9.2, .13, 38]],
  synth: [[1, 1, 2.2], [1.005, .29, 3], [2, .18, 3], [3, .09, 4]],
}

export function notes(square) {
  return [files[square.charCodeAt(0) - 97], ranks[Number(square[1]) - 1]]
}

function tone(note, instrument) {
  const midi = 12 * (Number(note[1]) + 1) + 'C D EF G A B'.indexOf(note[0])
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const attack = instrument === 'synth' ? .032 : .005
  const signal = new Float32Array(sampleRate * 2)
  for (const [ratio, level, decay] of instruments[instrument]) {
    if (hz * ratio > sampleRate * .48) continue
    const phase = 2 * Math.PI * hz * ratio / sampleRate
    const damping = Math.exp(-(decay + hz / 900) / sampleRate)
    let amp = level * .27 * (220 / hz) ** .28
    for (let i = 0; i < signal.length; i++) {
      signal[i] += Math.sin(i * phase) * amp
      amp *= damping
    }
  }
  for (let i = 0; i < signal.length; i++) {
    signal[i] *= Math.min(1, i / (sampleRate * attack), (signal.length - i) / 2000)
  }
  return signal
}

function mix(buffer, signal, start, gain, length) {
  const offset = Math.round(start * sampleRate)
  const count = Math.min(signal.length, buffer.length - offset, Math.round(length * sampleRate))
  const fade = Math.min(count / 3, sampleRate * .12)
  for (let i = 0; i < count; i++) {
    buffer[offset + i] += gain * signal[i] * Math.min(1, (count - i) / fade)
  }
}

// Reuse the same 16 tones while the player adds moves and previews squares.
let cachedInstrument
const tones = new Map()

// Render to PCM so seeking, background playback and the saved file agree.
export function render(moves, instrument = 'piano', speed = 1) {
  const beat = 1.6 / speed
  const buffer = new Float32Array(Math.round(beat * sampleRate * moves.length))
  if (instrument !== cachedInstrument) {
    cachedInstrument = instrument
    tones.clear()
  }
  function play(note, time, gain, duration) {
    if (!tones.has(note)) tones.set(note, tone(note, instrument))
    mix(buffer, tones.get(note), time, gain, duration)
  }
  function square(name, time, gain, duration) {
    const [bass, treble] = notes(name)
    play(bass, time, gain, duration)
    play(treble, time + .055, gain * .86, duration - .055)
  }
  moves.forEach(({ from, to, promotion }, i) => {
    const start = i * beat
    if (from) square(from, start, .79, beat * .41)
    const arrival = from ? .34 : 0
    square(to, start + beat * arrival, 1, beat * (1 - arrival))
    // A high chime disambiguates moves with identical coordinates.
    if (promotion) play({ n: 'C5', b: 'E5', r: 'G5', q: 'C6' }[promotion], start + beat * .73, .96, beat * .27)
  })
  return buffer
}

export function wav(buffer) {
  const data = new DataView(new ArrayBuffer(44 + buffer.length * 2))
  function label(offset, value) {
    for (let i = 0; i < value.length; i++) data.setUint8(offset + i, value.charCodeAt(i))
  }
  label(0, 'RIFF')
  data.setUint32(4, data.byteLength - 8, true)
  label(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, sampleRate, true)
  data.setUint32(28, sampleRate * 2, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  label(36, 'data')
  data.setUint32(40, buffer.length * 2, true)
  for (let i = 0; i < buffer.length; i++) {
    data.setInt16(44 + i * 2, Math.round(Math.tanh(buffer[i]) * 32767), true)
  }
  return new Blob([data], { type: 'audio/wav' })
}

import { midi } from './audio.js'

const lowestHz = 75
const highestHz = 5200
const quietest = .004
const clearest = .85
const semitones = 12
const windowSeconds = .04

// Autocorrelation, normalized so that a perfectly repeating wave scores 1.
// Returns a fractional MIDI number, or null when there is no clear pitch.
export function pitch(samples, rate) {
  const longest = Math.ceil(rate / lowestHz)
  const shortest = Math.floor(rate / highestHz)
  const size = samples.length - longest - 1
  const mean = samples.reduce((sum, x) => sum + x, 0) / samples.length
  const wave = samples.map(x => x - mean)
  if (Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length) < quietest) return null
  const scores = new Float32Array(longest + 2)
  for (let lag = 1; lag < scores.length; lag++) {
    let product = 0
    let energy = 0
    for (let i = 0; i < size; i++) {
      product += wave[i] * wave[i + lag]
      energy += wave[i] ** 2 + wave[i + lag] ** 2
    }
    scores[lag] = 2 * product / energy
  }
  // Every wave resembles itself at tiny lags, so skip that first slope.
  let start = 1
  while (start <= longest && scores[start] > 0) start++
  const peaks = []
  for (let lag = Math.max(start, shortest); lag <= longest; lag++) {
    const [left, middle, right] = scores.subarray(lag - 1, lag + 2)
    if (middle <= left || middle < right) continue
    // High notes peak between two samples, so fit a curve to find the top.
    const shift = (left - right) / (2 * (left - 2 * middle + right))
    peaks.push({ period: lag + shift, score: middle - (left - right) * shift / 4 })
  }
  const best = Math.max(...peaks.map(peak => peak.score))
  if (!(best >= clearest)) return null
  // Multiples of the period score about the same. The first is the real one.
  const { period } = peaks.find(peak => peak.score >= best * .93)
  return 69 + semitones * Math.log2(rate / period / 440)
}

function median(values) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
}

// Turns pitch readings into notes. A note must hold still to count, so slides
// between notes and single wrong readings are dropped.
export function noteTracker() {
  const steadyMs = 140
  const gapMs = 90
  // Strings and piano keys ring for seconds, so a held note also counts as finished.
  const heldMs = 800
  const tolerance = .8
  const notes = []
  let current, candidate
  let lastHeard = 0
  const near = (run, value) => run && Math.abs(median(run.values) - value) <= tolerance
  return {
    get notes() { return notes.map(run => median(run.values)) },
    get done() { return notes.length > 2 || notes.length === 2 && (!current || lastHeard - current.start >= heldMs) },
    feed(value, time) {
      if (time - lastHeard > gapMs) current = candidate = undefined
      if (value === null) return
      lastHeard = time
      if (near(current, value)) {
        current.values.push(value)
        candidate = undefined
        return
      }
      if (near(candidate, value)) candidate.values.push(value)
      else candidate = { values: [value], start: time }
      if (time - candidate.start < steadyMs) return
      current = candidate
      candidate = undefined
      notes.push(current)
    },
  }
}

// Voices cover about two of the board's five octaves, so any octave matches.
// The octave still breaks ties between squares that share a note name.
export function closestMoves(chess, [first, second], count = 4) {
  const octaveCost = .1
  function distance(heard, square) {
    const gap = Math.abs(heard - midi(square))
    const octaves = Math.round(gap / semitones)
    return { off: Math.abs(gap - octaves * semitones), octaves }
  }
  const moves = new Map()
  for (const { from, to, san, promotion } of chess.moves({ verbose: true })) {
    if (moves.has(from + to)) continue
    const a = distance(first, from)
    const b = distance(second, to)
    moves.set(from + to, {
      from, to, promotion,
      san: san.replace(/=[QRBN]/, ''),
      close: a.off < 1 && b.off < 1,
      cost: a.off + b.off + octaveCost * (a.octaves + b.octaves),
    })
  }
  return [...moves.values()].sort((a, b) => a.cost - b.cost).slice(0, count)
}

// Opens the microphone and reports pitch until stop() releases it.
// Nothing is recorded or sent anywhere.
export async function listen(onPitch) {
  // These filters are tuned for speech and treat a steady hum as noise.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  })
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 2 ** Math.ceil(Math.log2(context.sampleRate * windowSeconds))
  context.createMediaStreamSource(stream).connect(analyser)
  context.resume()
  const samples = new Float32Array(analyser.fftSize)
  let frame
  function read(time) {
    frame = requestAnimationFrame(read)
    analyser.getFloatTimeDomainData(samples)
    onPitch(pitch(samples, context.sampleRate), time)
  }
  frame = requestAnimationFrame(read)
  return function stop() {
    cancelAnimationFrame(frame)
    stream.getTracks().forEach(track => track.stop())
    context.close()
  }
}

import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Chess } from 'chess.js'
import { closestMoves, noteTracker, pitch } from '../src/hum.js'

const rate = 48000
const frameMs = 16

function voice(hz, levels = [1, .5, .3], gain = .1) {
  return Float32Array.from({ length: 2048 }, (_, i) =>
    gain * levels.reduce((sum, level, n) => sum + level * Math.sin(2 * Math.PI * hz * (n + 1) * i / rate), 0))
}

// Each step is [MIDI number or null for silence, length in ms].
function hum(...steps) {
  const tracker = noteTracker()
  let time = 0
  for (const [midi, length] of steps) {
    for (const end = time + length; time < end; time += frameMs) tracker.feed(midi, time)
  }
  return tracker
}

test('pitch is accurate from a low hum to the top square', () => {
  for (let midi = 40; midi <= 111; midi++) {
    const hz = 440 * 2 ** ((midi - 69) / 12)
    for (const levels of [[1], [1, .5, .3], [.3, 1, .6]]) {
      const heard = pitch(voice(hz, levels), rate)
      assert.ok(Math.abs(heard - midi) < .1, `${midi} was heard as ${heard}`)
    }
  }
})

test('silence and noise have no pitch', () => {
  assert.equal(pitch(new Float32Array(2048), rate), null)
  let seed = 1
  const noise = Float32Array.from({ length: 2048 }, () => {
    seed = seed * 16807 % 2147483647
    return .2 * (seed / 2147483647 - .5)
  })
  assert.equal(pitch(noise, rate), null)
})

test('two hummed notes finish when the second one ends', () => {
  const steps = [[60.2, 400], [null, 200], [64.1, 400]]
  assert.equal(hum(...steps).done, false)
  const tracker = hum(...steps, [null, 300])
  assert.equal(tracker.done, true)
  assert.deepEqual(tracker.notes, [60.2, 64.1])
})

test('a ringing instrument finishes without waiting for silence', () => {
  assert.equal(hum([60, 400], [64, 1000]).done, true)
})

test('joined notes, repeated notes and short glitches are counted correctly', () => {
  assert.deepEqual(hum([60, 400], [62, 48], [64, 400], [null, 300]).notes, [60, 64])
  assert.deepEqual(hum([60, 400], [null, 200], [60, 400], [null, 300]).notes, [60, 60])
  assert.deepEqual(hum([60, 200], [72, 32], [60, 200], [null, 32], [60, 200]).notes, [60])
})

test('a hum in any octave finds the legal move', () => {
  const chess = new Chess()
  // e2 is C4 and e4 is E5, so C then E in a low voice still means e4.
  for (const notes of [[60, 76], [60, 64], [48.2, 51.8]]) {
    const [best] = closestMoves(chess, notes)
    assert.equal(best.san, 'e4')
    assert.equal(best.close, true)
  }
  assert.ok(closestMoves(chess, [54, 54]).every(move => !move.close))
})

test('the exact octave wins, and a promotion is offered once', () => {
  const rook = new Chess('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')
  // a1 is C3. C5 is a4 and C6 is e5, and only a4 is a rook move.
  assert.equal(closestMoves(rook, [48, 72])[0].san, 'Ra4')
  const pawn = new Chess('7k/P7/8/8/8/8/8/K7 w - - 0 1')
  const promotions = closestMoves(pawn, [96, 104]).filter(move => move.from === 'a7')
  assert.equal(promotions.length, 1)
})

import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { SQUARES } from 'chess.js'
import { examples, parseGame, parseCollection } from '../src/games.js'
import { notes, render, sampleRate, wav } from '../src/audio.js'

test('all 64 squares have reproducible, distinct audio within each instrument', () => {
  assert.equal(new Set(SQUARES.map(square => notes(square).join(' '))).size, 64)
  assert.deepEqual(notes('e2'), ['A3', 'A4'])
  assert.deepEqual(notes('e4'), ['A3', 'D5'])
  for (const instrument of ['piano', 'marimba', 'synth']) {
    const sounds = render(SQUARES.map(to => ({ to })), instrument, 2)
    const length = sounds.length / 64
    const hashes = SQUARES.map((square, i) => {
      const signal = sounds.subarray(i * length, (i + 1) * length)
      assert.ok(signal.every(Number.isFinite))
      assert.ok(signal.some(x => Math.abs(x) > .1))
      return createHash('sha256').update(signal).digest('hex')
    })
    assert.equal(new Set(hashes).size, 64)
    assert.deepEqual(sounds.subarray(0, length), render([{ to: SQUARES[0] }], instrument, 2))
  }
})

test('direction and promotion change the audible move', () => {
  const first = render([{ from: 'e2', to: 'e4' }])
  const swapped = render([{ from: 'e4', to: 'e2' }])
  assert.notDeepEqual(first, swapped)
  const promotions = ['q', 'r', 'b', 'n'].map(promotion =>
    createHash('sha256').update(render([{ from: 'e7', to: 'e8', promotion }])).digest('hex'))
  assert.equal(new Set(promotions).size, 4)
})

test('WAV length matches playback speed and uses mono 16-bit PCM', async () => {
  const game = parseGame('1. e4 e5 2. Nf3')
  const samples = render(game.moves, 'piano', .5)
  assert.equal(samples.length, Math.round(3 * 3.2 * sampleRate))
  const data = new DataView(await wav(samples).arrayBuffer())
  assert.equal(data.getUint32(0), 0x52494646)
  assert.equal(data.getUint32(8), 0x57415645)
  assert.equal(data.getUint16(22, true), 1)
  assert.equal(data.getUint32(24, true), sampleRate)
  assert.equal(data.getUint16(34, true), 16)
  assert.equal(data.getUint32(40, true), data.byteLength - 44)
  assert.equal(data.byteLength, 44 + samples.length * 2)
})

test('the library parses as a multi-game PGN and includes castling', () => {
  const games = parseCollection(examples.join('\n\n').replaceAll('\n', '\r\n'))
  assert.deepEqual(games.map(game => game.moves.length), [45, 33, 47])
  assert.ok(games.every(game => game.moves.at(-1).san.endsWith('#')))
  const castle = games[1].moves.find(move => move.san === 'O-O-O')
  assert.equal(castle.lan, 'e1c1')
})

test('plain scores, comments, variations, en passant, and invalid scores', () => {
  const game = parseGame('1. e4 {comment} (1. d4 d5) a6 2. e5 d5 3. exd6')
  assert.deepEqual(game.moves.map(move => move.lan), ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'])
  assert.throws(() => parseCollection('1. e5'), /Could not read game 1/)
  assert.throws(() => parseCollection(''), /game 1/)
})

test('a PGN can begin with Black to play at a custom move number', () => {
  const game = parseGame('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/p7/4K3 b - - 0 27"]\n\n27... a1=N')
  assert.deepEqual(game.turns, [{ number: 27, b: 0 }])
  assert.equal(game.moves[0].promotion, 'n')
})

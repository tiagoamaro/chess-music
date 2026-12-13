import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { DEFAULT_POSITION } from 'chess.js'
import { newDraft, parseGame, recordMove, undoMove } from '../src/games.js'

test('a draft starts with White to play and can be undone back to move zero', () => {
  const game = newDraft(1)
  assert.equal(game.chess.fen(), DEFAULT_POSITION)
  assert.deepEqual(game.turns, [])
  assert.throws(() => recordMove(game, { from: 'c7', to: 'c5' }))
  for (const move of [{ from: 'e2', to: 'e4' }, 'c7c5', 'Nf3']) recordMove(game, move)
  assert.equal(game.status, 'Black to move')
  assert.deepEqual(game.turns, [{ number: 1, w: 0, b: 1 }, { number: 2, w: 2 }])
  const pgn = game.chess.pgn()
  assert.match(pgn, /1\. e4 c5 2\. Nf3 \*$/)
  for (const invalid of ['--', 'e4', 'e7e4', 'abc', 'e6 d4']) {
    assert.throws(() => recordMove(game, invalid))
    assert.equal(game.chess.pgn(), pgn)
  }
  while (game.moves.length) undoMove(game)
  assert.equal(game.chess.fen(), DEFAULT_POSITION)
  assert.equal(game.status, 'White to move')
  assert.deepEqual(game.turns, [])
})

test('checkmate sets the winner and undo reopens the draft', () => {
  const game = newDraft(2)
  for (const input of ['f3', 'e5', 'g4', 'Qh4']) recordMove(game, input)
  assert.equal(game.finished, true)
  assert.match(game.chess.pgn(), /Qh4# 0-1$/)
  assert.equal(parseGame(game.chess.pgn()).moves.at(-1).after, game.chess.fen())
  assert.throws(() => recordMove(game, 'd3'))
  undoMove(game)
  recordMove(game, 'Nc6')
  assert.equal(game.finished, false)
  assert.match(game.chess.pgn(), /Nc6 \*$/)
})

test('castling, en passant and underpromotion survive manual entry and export', () => {
  for (const [line, san] of [
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 0-0', 'O-O'],
    ['e4 a6 e5 d5 e5d6', 'exd6'],
    ['a4 h5 a5 h4 a6 h3 axb7 hxg2 b7a8n', 'bxa8=N'],
  ]) {
    const game = newDraft(1)
    for (const input of line.split(' ')) recordMove(game, input)
    const last = parseGame(game.chess.pgn()).moves.at(-1)
    assert.equal(last.san, san)
    assert.equal(last.after, game.chess.fen())
  }
})

test('draw by repetition uses the full game history', () => {
  const game = newDraft(1)
  for (const input of 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'.split(' ')) recordMove(game, input)
  assert.equal(game.status, 'Draw')
  assert.match(game.chess.pgn(), /1\/2-1\/2$/)
  undoMove(game)
  assert.equal(game.finished, false)
})

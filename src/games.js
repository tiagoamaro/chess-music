import { Chess } from 'chess.js'

export const examples = [
  `[Event "The Immortal Game"]
[Site "London"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6
7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6
13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2
18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`,
  `[Event "The Opera Game"]
[Site "Paris"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke of Brunswick & Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6
7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7
12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  `[Event "The Evergreen Game"]
[Site "Berlin"]
[Date "1852.??.??"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3
8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6
14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3
20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`,
]

function known(value) {
  return value && !/^[?.*]+$/.test(value) ? value : ''
}

export function parseGame(pgn) {
  const chess = new Chess()
  chess.loadPgn(pgn.trim())
  const moves = chess.history({ verbose: true })
  if (!moves.length) throw new Error('Include at least one move, such as 1. e4 e5.')
  const tags = chess.getHeaders()
  const white = known(tags.White) || 'White'
  const black = known(tags.Black) || 'Black'
  const year = known(tags.Date?.split('.')[0])
  const place = [known(tags.Site), year].filter(Boolean).join(', ')
  const title = known(tags.Event) || (white === 'White' && black === 'Black' ? 'Untitled game' : `${white} vs ${black}`)
  const result = known(tags.Result).replaceAll('-', '–')
  const turns = groupMoves(moves)
  const details = [place, result, `${turns.length} move${turns.length === 1 ? '' : 's'}`].filter(Boolean)
  return { white, black, title, details, moves, turns }
}

function groupMoves(moves) {
  const turns = []
  moves.forEach((move, index) => {
    const number = Number(move.before.split(' ')[5])
    if (turns.at(-1)?.number !== number) turns.push({ number })
    turns.at(-1)[move.color] = index
  })
  return turns
}

// A draft owns its full chess history. Scrubbing audio only changes the view.
export function newDraft(number) {
  const chess = new Chess()
  const title = `My game ${number}`
  chess.setHeader('Event', title)
  chess.setHeader('White', 'White')
  chess.setHeader('Black', 'Black')
  return { title, white: 'White', black: 'Black', chess, moves: [], turns: [], status: 'White to move', finished: false }
}

function updateDraft(draft) {
  const { chess, moves } = draft
  draft.turns = groupMoves(moves)
  const white = chess.turn() === 'w'
  let result = '*'
  if (chess.isCheckmate()) {
    result = white ? '0-1' : '1-0'
    draft.status = `Checkmate · ${white ? 'Black' : 'White'} wins`
  } else if (chess.isDraw()) {
    result = '1/2-1/2'
    draft.status = chess.isStalemate() ? 'Stalemate · Draw' : 'Draw'
  } else {
    draft.status = (white ? 'White' : 'Black') + ' to move' + (chess.inCheck() ? ' · Check' : '')
  }
  draft.finished = result !== '*'
  chess.setHeader('Result', result)
}

export function recordMove(draft, input) {
  if (draft.finished) throw new Error('The game has ended.')
  if (typeof input === 'string') {
    input = input.trim().replaceAll('0', 'O')
    const coords = /^([a-h][1-8])-?([a-h][1-8])([qrbn])?$/i.exec(input.toLowerCase())
    if (coords) input = { from: coords[1], to: coords[2], promotion: coords[3] }
    // chess.js also accepts a null move, which skips the player's turn.
    else if (!/^[KQRBNOa-h]/.test(input)) throw new Error('Invalid move')
  }
  const move = draft.chess.move(input, { strict: true })
  draft.moves.push(move)
  updateDraft(draft)
  return move
}

export function undoMove(draft) {
  if (!draft.chess.undo()) return
  draft.moves.pop()
  updateDraft(draft)
}

export function parseCollection(text) {
  // A new block of tags following movetext starts another game.
  const games = []
  let lines = []
  let hasMoves = false
  for (const line of text.trim().split(/\r\n?|\n/)) {
    if (/^\s*\[\w+\s+"/.test(line)) {
      if (hasMoves) {
        games.push(lines.join('\n'))
        lines = []
        hasMoves = false
      }
    } else if (line.trim()) {
      hasMoves = true
    }
    lines.push(line)
  }
  games.push(lines.join('\n'))
  return games.map((pgn, i) => {
    try {
      return parseGame(pgn)
    } catch (error) {
      const reason = error.message.startsWith('Invalid move') || error.message.startsWith('Include')
        ? error.message : 'Check the PGN headers and moves.'
      throw new Error(`Could not read game ${i + 1}. ${reason}`)
    }
  })
}

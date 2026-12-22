import '@fontsource-variable/dm-sans'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { Chess, SQUARES } from 'chess.js'
import {
  createElement, Grid2X2, Keyboard, Upload, ArrowDownUp, AudioLines, Library, ChevronDown,
  Repeat2, SkipBack, Play, Pause, SkipForward, Volume2, VolumeX, Piano, Download, RotateCcw,
  X, FileUp, ArrowRight, Check, Headphones, Plus, Undo2, Mic,
} from 'lucide'
import { examples, newDraft, parseCollection, parseGame, recordMove, undoMove } from './games.js'
import { boardInput } from './board-input.js'
import { render, wav, note, noteName, sampleRate } from './audio.js'
import { closestMoves, listen, noteTracker } from './hum.js'
import { pieceSvg } from './pieces.js'

const $ = id => document.getElementById(id)
const icon = node => createElement(node, { 'aria-hidden': 'true', width: 20, height: 20 })
const icons = { Grid2X2, Keyboard, Upload, ArrowDownUp, AudioLines, Library, ChevronDown,
  Repeat2, SkipBack, Play, SkipForward, Volume2, Piano, Download, RotateCcw, X, FileUp, Headphones, Plus, Undo2, Mic }
for (const el of document.querySelectorAll('[data-icon]')) el.replaceWith(icon(icons[el.dataset.icon]))

const demos = examples.map(parseGame)
const library = [...demos]
const enableBoard = boardInput($('board'), { hear: hearSquare, move: addMove, promote: choosePromotion })
const track = $('track')
const sample = $('sample')
const canvas = document.querySelector('canvas')
const modal = $('modal')
let game, current, duration, signal, beat, animation, previewTimer, errorTimer
let flipped = false
let lastVolume = 75
let challenge = null
let typedFile = ''
let draftNumber = 0
let playFromStart = false

function button(label, action) {
  const el = document.createElement('button')
  el.textContent = label
  el.onclick = action
  return el
}

function showError(message) {
  $('toast').hidden = false
  $('toast').textContent = message
  clearTimeout(errorTimer)
  errorTimer = setTimeout(() => $('toast').hidden = true, 5000)
}

function play(audio) {
  audio.play().catch(error => {
    if (error.name !== 'AbortError') showError('Could not play sound. Check audio access in your browser.')
  })
}

function replaceAudio(audio, samples) {
  audio.pause()
  if (audio.src) URL.revokeObjectURL(audio.src)
  audio.src = URL.createObjectURL(wav(samples))
}

function preview(move) {
  track.pause()
  replaceAudio(sample, render([move], $('instrument').value, move.from ? Number($('speed').value) : 1))
  play(sample)
}

function showMove() {
  if (!game.moves.length) {
    $('chord').replaceChildren(icon(AudioLines), 'Tap to hear a square')
    return
  }
  const { from, to } = game.moves[current]
  $('chord').replaceChildren(icon(AudioLines), from, icon(ArrowRight), to)
}

function describe(square) {
  return square + ' · ' + note(square)
}

function hearSquare(square) {
  preview({ to: square })
  clearTimeout(previewTimer)
  $('chord').replaceChildren(icon(AudioLines), describe(square))
  previewTimer = setTimeout(showMove, 2000)
}

function board() {
  const move = game.moves[current]
  const position = new Chess(move?.after)
  const names = { k: 'king', q: 'queen', b: 'bishop', r: 'rook', n: 'knight', p: 'pawn' }
  const buttons = $('board').children
  const squares = flipped ? SQUARES.toReversed() : SQUARES
  squares.forEach((square, i) => {
    const tile = buttons[i] || document.createElement('button')
    const piece = position.get(square)
    const label = piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${names[piece.type]}` : ''
    tile.dataset.square = square
    tile.className = (i + Math.floor(i / 8)) % 2 ? 'dark' : 'light'
    if (square === move?.from) tile.classList.add('from')
    if (square === move?.to) tile.classList.add('to')
    tile.setAttribute('aria-label', square + label)
    tile.title = describe(square)
    tile.dataset.rank = i % 8 === 0 ? square[1] : ''
    tile.dataset.file = i >= 56 ? square[0] : ''
    const key = piece ? piece.color + piece.type : ''
    if (tile.dataset.piece !== key) {
      tile.innerHTML = piece ? pieceSvg(piece) : ''
      tile.dataset.piece = key
    }
    if (!buttons[i]) $('board').append(tile)
  })
  clearTimeout(previewTimer)
  showMove()
  editorState()
}

function atLatestMove() {
  return Boolean(game.chess) && track.paused && current === game.moves.length - 1
}

function editorState() {
  const draft = Boolean(game.chess)
  const latest = atLatestMove()
  const empty = !game.moves.length
  enableBoard(latest && !game.finished ? game.chess : null)
  $('mode').textContent = latest ? 'Composer' : track.paused ? 'Game player' : 'Now playing'
  const details = latest ? game.status : draft ? 'Reviewing your game' : game.details.join('   ·   ')
  if ($('details').textContent !== details) $('details').textContent = details
  $('entry').hidden = !latest || game.finished
  $('resume').hidden = !draft || latest
  $('undo').hidden = $('exportOpen').hidden = !draft
  $('undo').disabled = !latest || empty
  $('exportOpen').disabled = empty
  $('replay').disabled = empty
  $('newGame').hidden = empty
  $('exampleRow').hidden = $('emptyHint').hidden = !empty
  $('moves').hidden = empty
  document.querySelector('.transport').hidden = empty
  document.querySelector('.time').hidden = empty
  $('seek').disabled = empty
  $('download').hidden = empty
}

function players() {
  for (const id of ['topName', 'bottomName']) {
    const black = (id === 'topName') !== flipped
    $(id).innerHTML = pieceSvg({ type: 'k', color: black ? 'b' : 'w' })
    const text = document.createElement('span')
    text.textContent = black ? game.black : game.white
    $(id).append(text)
    $(id).setAttribute('aria-label', (black ? 'Black, ' : 'White, ') + text.textContent)
  }
}

function makeScore() {
  $('moves').replaceChildren()
  for (const { number, w, b } of game.turns) {
    const turn = document.createElement('div')
    const num = document.createElement('span')
    num.textContent = number + '.'
    turn.append(num)
    for (const index of [w, b]) {
      if (index === undefined) {
        turn.append(document.createElement('span'))
        continue
      }
      const move = game.moves[index]
      const el = button(move.san, () => jump(index))
      el.id = 'move' + index
      el.title = `${move.from} → ${move.to}`
      el.setAttribute('aria-label', `${number}. ${move.color === 'w' ? 'White' : 'Black'} ${move.san}`)
      turn.append(el)
    }
    $('moves').append(turn)
  }
}

function selectMove(index) {
  if (current === index) return
  $('move' + current)?.removeAttribute('aria-current')
  current = index
  const selected = $('move' + index)
  selected.setAttribute('aria-current', 'step')
  const list = $('moves')
  if (selected.offsetTop < list.scrollTop || selected.offsetTop + selected.clientHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = selected.offsetTop - list.clientHeight / 2 + selected.clientHeight / 2
  }
  board()
}

function clock(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

let bars = []
function measureWave() {
  const dpr = window.devicePixelRatio || 1
  canvas.width = canvas.clientWidth * dpr
  canvas.height = canvas.clientHeight * dpr
  const count = Math.floor(canvas.clientWidth / 5)
  if (!signal.length) {
    bars = Array.from({ length: count }, (_, i) => {
      const x = i / count - .5
      return .045 + Math.exp(-48 * x * x) * (.16 + .7 * Math.cos(56 * x) ** 2)
    })
    drawWave()
    return
  }
  bars = Array.from({ length: count }, (_, i) => {
    // Use a short window at each bar so long games keep their transients.
    const center = Math.floor(signal.length * (i + .5) / count)
    const radius = Math.min(Math.floor(signal.length / count / 2), Math.round(sampleRate * .06))
    const start = center - radius
    const end = center + radius
    let power = 0
    for (let s = start; s < end; s += 4) power += signal[s] ** 2
    return Math.sqrt(power * 4 / (end - start))
  })
  const max = Math.max(...bars)
  bars = bars.map(v => .065 + .935 * (v / max) ** .85)
  drawWave()
}

function drawWave() {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const step = width / bars.length
  const progress = duration ? track.currentTime / duration : 0
  ctx.clearRect(0, 0, width, height)
  ctx.lineWidth = step * .6
  ctx.lineCap = 'round'
  bars.forEach((level, i) => {
    ctx.strokeStyle = i / bars.length < progress ? '#ffebcb' : '#ff753b'
    const half = level * (height - step) / 2
    const x = (i + .5) * step
    ctx.beginPath()
    ctx.moveTo(x, height / 2 - half)
    ctx.lineTo(x, height / 2 + half)
    ctx.stroke()
  })
}

function sync() {
  if (!game.moves.length) return
  const time = track.currentTime
  selectMove(Math.min(game.moves.length - 1, Math.floor(time / beat + .0001)))
  $('elapsed').textContent = clock(time)
  $('seek').value = time
  $('seek').setAttribute('aria-valuetext', `${clock(time)} · ${game.moves[current].san}`)
  drawWave()
}

function prepareAudio(index = 0) {
  const speed = Number($('speed').value)
  sample.pause()
  signal = render(game.moves, $('instrument').value, speed)
  duration = signal.length / sampleRate
  if (!duration) {
    track.pause()
    if (track.src) URL.revokeObjectURL(track.src)
    track.removeAttribute('src')
    track.load()
    $('download').removeAttribute('href')
    board()
    measureWave()
    return
  }
  beat = duration / game.moves.length
  replaceAudio(track, signal)
  track.currentTime = index * beat
  $('duration').textContent = clock(duration)
  $('seek').max = duration
  $('download').href = track.src
  $('download').download = game.title.replace(/[^\p{L}\p{N} -]/gu, '') + '.wav'
  measureWave()
  sync()
}

function loadGame(selected) {
  track.pause()
  game = selected
  current = -1
  playFromStart = Boolean(game.chess)
  $('notation').value = ''
  $('toast').hidden = true
  $('title').textContent = $('title').title = game.moves.length ? game.title : 'New game'
  players()
  makeScore()
  $('moves').scrollTop = 0
  prepareAudio(game.chess ? game.moves.length - 1 : 0)
}

function startGame() {
  let draft = library.find(item => item.chess && !item.moves.length)
  if (!draft) {
    draft = newDraft(++draftNumber)
    library.unshift(draft)
  }
  loadGame(draft)
}

function addMove(input) {
  if (!atLatestMove()) return
  let move
  try {
    move = recordMove(game, input)
  } catch {
    showError(`Illegal move. ${game.status}.`)
    $('notation').select()
    return
  }
  loadGame(game)
  preview(move)
}

function choosePromotion(from, to) {
  $('promotion').replaceChildren()
  for (const [promotion, name] of Object.entries({ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' })) {
    const choice = button(name, () => {
      modal.close()
      addMove({ from, to, promotion })
    })
    choice.insertAdjacentHTML('afterbegin', pieceSvg({ type: promotion, color: game.chess.turn() }))
    $('promotion').append(choice)
  }
  openDialog('promotion', 'Promote pawn')
}

// Each attempt gets its own object, so closing the dialog also cancels a
// microphone request that the browser has not answered yet.
let humming = null

function stopHumming() {
  humming?.stop?.()
  humming = null
}

function showHeard(notes, live) {
  const names = notes.map(value => noteName(Math.round(value)))
  if (live !== null && names.length < 2) names[names.length] = noteName(Math.round(live))
  $('heard').textContent = [names[0] || '–', names[1] || '–'].join(' → ')
}

function offerMoves(notes) {
  const moves = closestMoves(game.chess, notes)
  const close = moves.filter(move => move.close)
  $('humStatus').textContent = close.length ? 'Choose your move.' : 'No legal move matches. These are the nearest.'
  for (const { from, to, san, promotion } of close.length ? close : moves) {
    const choice = button('', () => {
      modal.close()
      if (promotion) choosePromotion(from, to)
      else addMove({ from, to })
    })
    const name = document.createElement('strong')
    name.textContent = san
    const detail = document.createElement('span')
    detail.textContent = `${from} → ${to} · ${note(from)} → ${note(to)}`
    choice.append(name, detail)
    $('humMoves').append(choice)
  }
  $('humAgain').hidden = false
}

async function hum() {
  stopHumming()
  track.pause()
  sample.pause()
  const attempt = humming = {}
  const tracker = noteTracker()
  $('humMoves').replaceChildren()
  $('humAgain').hidden = true
  $('humStatus').textContent = 'Waiting for the microphone…'
  showHeard([], null)
  try {
    const stop = await listen((live, time) => {
      if (humming !== attempt) return
      tracker.feed(live, time)
      const { notes } = tracker
      showHeard(notes, live)
      if (!tracker.done) {
        $('humStatus').textContent = notes.length ? 'Now the square to move to.' : 'Start with the square to move from.'
        return
      }
      stopHumming()
      offerMoves(notes)
    })
    if (humming === attempt) attempt.stop = stop
    else stop()
  } catch (error) {
    if (humming !== attempt) return
    humming = null
    $('humStatus').textContent = {
      NotAllowedError: 'Microphone access is blocked. Allow it in your browser, then try again.',
      NotFoundError: 'No microphone found.',
    }[error.name] || 'Could not open the microphone.'
    $('humAgain').hidden = false
  }
}

$('humOpen').onclick = () => {
  openDialog('hum', 'Sing a move')
  hum()
}
$('humAgain').onclick = hum
modal.addEventListener('close', stopHumming)

$('newGame').onclick = startGame
$('example').onclick = () => loadGame(demos[0])
$('entry').onsubmit = event => {
  event.preventDefault()
  addMove($('notation').value)
}
$('undo').onclick = () => {
  undoMove(game)
  loadGame(game)
}
$('resume').onclick = () => {
  track.pause()
  jump(game.moves.length - 1)
  playFromStart = true
  editorState()
}
$('exportOpen').onclick = () => {
  const pgn = game.chess.pgn()
  $('output').value = pgn
  $('copy').textContent = 'Copy PGN'
  $('save').href = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }))
  $('save').download = game.title + '.pgn'
  openDialog('export', 'Export PGN')
}
modal.addEventListener('close', () => {
  if ($('save').href) URL.revokeObjectURL($('save').href)
  $('save').removeAttribute('href')
})
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('output').value)
    $('copy').textContent = 'Copied!'
  } catch {
    $('output').select()
    $('copy').textContent = 'Copy selected text'
  }
}

function jump(index) {
  if (!game.moves.length) return
  playFromStart = false
  index = Math.max(0, Math.min(game.moves.length - 1, index))
  track.currentTime = index * beat
  sync()
  if (track.paused) preview(game.moves[index])
}

function toggle() {
  if (!game.moves.length) return
  sample.pause()
  if (!track.paused) return track.pause()
  if (playFromStart || track.ended || track.currentTime >= duration - .001) track.currentTime = 0
  playFromStart = false
  play(track)
}

function playingState() {
  editorState()
  const label = track.paused ? 'Play' : 'Pause'
  $('play').replaceChildren(icon(track.paused ? Play : Pause))
  $('play').setAttribute('aria-label', label)
  $('play').title = label + ' (Space)'
  cancelAnimationFrame(animation)
  function frame() {
    sync()
    if (!track.paused) animation = requestAnimationFrame(frame)
  }
  frame()
}

track.onplay = track.onpause = track.onended = playingState
track.ontimeupdate = sync
$('play').onclick = toggle
$('flip').onclick = () => {
  flipped = !flipped
  players()
  board()
}
$('prev').onclick = () => jump(current - 1)
$('next').onclick = () => jump(current + 1)
$('replay').onclick = () => {
  track.pause()
  jump(current)
}
$('loop').onclick = () => {
  track.loop = !track.loop
  $('loop').setAttribute('aria-pressed', String(track.loop))
}
$('seek').oninput = () => {
  playFromStart = false
  sample.pause()
  track.currentTime = Number($('seek').value)
  sync()
}
$('speed').onchange = $('instrument').onchange = () => {
  const playing = !track.paused
  $('rate').textContent = $('speed').selectedOptions[0].text
  $('instrumentName').textContent = $('instrument').selectedOptions[0].text
  if (!game.moves.length) return
  prepareAudio(current)
  if (playing) play(track)
  else preview(game.moves[current])
}

function volume() {
  const value = Number($('volume').value)
  if (value) lastVolume = value
  track.volume = sample.volume = value / 100
  track.muted = sample.muted = !value
  $('volume').style.setProperty('--level', value + '%')
  $('mute').replaceChildren(icon(value ? Volume2 : VolumeX))
  $('mute').setAttribute('aria-label', value ? 'Mute' : 'Unmute')
  $('mute').title = (value ? 'Mute' : 'Unmute') + ' (M)'
}
$('volume').oninput = volume
$('mute').onclick = () => {
  $('volume').value = Number($('volume').value) ? 0 : lastVolume
  volume()
}

function openDialog(id, title) {
  $('modalTitle').textContent = title
  for (const section of ['map', 'library', 'keys', 'import', 'promotion', 'export', 'hum']) $(section).hidden = section !== id
  modal.showModal()
}
$('close').onclick = () => modal.close()
modal.onclick = e => {
  if (e.target !== modal) return
  const box = modal.getBoundingClientRect()
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) modal.close()
}
$('libraryOpen').onclick = () => {
  $('gameList').replaceChildren()
  library.forEach(item => {
    const row = button('', () => {
      if (game !== item) loadGame(item)
      modal.close()
    })
    const name = document.createElement('strong')
    name.textContent = item.moves.length ? item.title : 'New game'
    const detail = document.createElement('span')
    detail.textContent = item.chess
      ? `Draft · ${item.turns.length} ${item.turns.length === 1 ? 'move' : 'moves'} · ${item.status}`
      : (demos.includes(item) ? 'Example · ' : '') + item.white + ' vs ' + item.black
    row.append(name, detail)
    if (item === game) row.append(icon(Check))
    $('gameList').append(row)
  })
  openDialog('library', 'Game library')
}
$('importOpen').onclick = () => {
  $('problem').textContent = ''
  openDialog('import', 'Import PGN')
  $('pgn').focus()
}
$('file').onchange = async () => {
  const file = $('file').files[0]
  if (!file) return
  try {
    $('pgn').value = await file.text()
    $('problem').textContent = ''
  } catch {
    $('problem').textContent = 'Could not read this file. Try pasting the moves.'
  }
  $('file').value = ''
}
$('import').onsubmit = e => {
  e.preventDefault()
  try {
    const games = parseCollection($('pgn').value)
    library.unshift(...games)
    loadGame(games[0])
    modal.close()
    $('pgn').value = ''
  } catch (error) {
    $('problem').textContent = error.message
  }
}

const shortcuts = [
  ['Play or pause', 'Space', toggle],
  ['Previous move', '←', () => jump(current - 1)],
  ['Next move', '→', () => jump(current + 1)],
  ['First move', 'Home', () => jump(0)],
  ['Replay move and pause', 'R', $('replay').onclick],
  ['Repeat game', 'L', $('loop').onclick],
  ['Mute or unmute', 'M', $('mute').onclick],
  ['Flip board', 'F', $('flip').onclick],
  ['Sing a move', 'H', () => $('entry').hidden || $('humOpen').click()],
  ['Open sound map', 'S', () => $('mapOpen').click()],
]
for (const [text, key] of shortcuts) {
  const line = document.createElement('div')
  line.className = 'row'
  const kbd = document.createElement('kbd')
  kbd.textContent = key
  line.append(text, kbd)
  $('keys').append(line)
}
$('keysOpen').onclick = () => openDialog('keys', 'Keyboard shortcuts')
document.addEventListener('keydown', e => {
  if (modal.open || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input, select, textarea')) return
  const key = ({ ' ': 'Space', ArrowRight: '→', ArrowLeft: '←' })[e.key] || e.key
  if (key === 'Space' && e.target.matches('button:focus-visible') && e.target !== $('play')) return
  const shortcut = shortcuts.find(([, k]) => key.toUpperCase() === k.toUpperCase())
  if (shortcut) {
    e.preventDefault()
    shortcut[2]()
  }
})

function padMessage(message) {
  $('answer').textContent = message
  $('pads').querySelector('.chosen')?.classList.remove('chosen')
}
function reveal(square, correct) {
  padMessage((correct ? 'Correct! ' : '') + describe(square))
  challenge = null
  $('listenAgain').hidden = true
  $('quiz').textContent = 'Practice'
  $('pads').children[SQUARES.indexOf(square)].classList.add('chosen')
  preview({ to: square })
}
SQUARES.forEach(square => {
  const pad = button(square, () => {
    if (challenge && challenge !== square) {
      padMessage('Try again. Listen closely…')
      preview({ to: challenge })
      return
    }
    reveal(square, Boolean(challenge))
  })
  $('pads').append(pad)
})
$('mapOpen').onclick = () => {
  track.pause()
  sample.pause()
  challenge = null
  typedFile = ''
  $('listenAgain').hidden = true
  padMessage('Select or type a square, like e4.')
  $('quiz').textContent = 'Practice'
  openDialog('map', 'Sound map')
}
$('listenAgain').onclick = () => preview({ to: challenge })
$('quiz').onclick = () => {
  if (challenge) return reveal(challenge, false)
  challenge = SQUARES[Math.floor(Math.random() * 64)]
  $('listenAgain').hidden = false
  padMessage('Which square did you hear?')
  preview({ to: challenge })
  $('quiz').textContent = 'Reveal'
}
modal.addEventListener('keydown', event => {
  if ($('map').hidden || event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key.toLowerCase()
  if (/^[a-h]$/.test(key)) {
    typedFile = key
  } else if (typedFile && /^[1-8]$/.test(key)) {
    $('pads').children[SQUARES.indexOf(typedFile + key)].click()
    typedFile = ''
  } else if (key === 'p') {
    $('quiz').click()
  } else if (key === 'r' && challenge) {
    $('listenAgain').click()
  }
})

volume()
startGame()
new ResizeObserver(measureWave).observe(canvas)

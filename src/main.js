import '@fontsource-variable/dm-sans'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { Chess, SQUARES } from 'chess.js'
import {
  createElement, Grid2X2, Keyboard, Upload, ArrowDownUp, AudioLines, Library, ChevronDown,
  Repeat2, SkipBack, Play, Pause, SkipForward, Volume2, VolumeX, Piano, Download, RotateCcw,
  X, FileUp, ArrowRight, Check,
} from 'lucide'
import { examples, parseCollection, parseGame } from './games.js'
import { render, wav, notes, sampleRate } from './audio.js'
import { pieceSvg } from './pieces.js'

const $ = id => document.getElementById(id)
const icon = node => createElement(node, { 'aria-hidden': 'true', width: 20, height: 20 })
const icons = { Grid2X2, Keyboard, Upload, ArrowDownUp, AudioLines, Library, ChevronDown,
  Repeat2, SkipBack, Play, SkipForward, Volume2, Piano, Download, RotateCcw, X, FileUp }
for (const el of document.querySelectorAll('[data-icon]')) el.replaceWith(icon(icons[el.dataset.icon]))

const library = examples.map(parseGame)
const track = $('track')
const sample = $('sample')
const canvas = document.querySelector('canvas')
const modal = $('modal')
let game, current, duration, signal, beat, animation, previewTimer, errorTimer
let flipped = false
let lastVolume = 75
let challenge = null
let typedFile = ''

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
  const { from, to } = game.moves[current]
  $('chord').replaceChildren(icon(AudioLines), from, icon(ArrowRight), to)
}

function hearSquare(square) {
  preview({ to: square })
  clearTimeout(previewTimer)
  $('chord').replaceChildren(icon(AudioLines), square + ' · ' + notes(square).join(' + '))
  previewTimer = setTimeout(showMove, 2000)
}

function board() {
  const move = game.moves[current]
  const position = new Chess(move.after)
  const names = { k: 'king', q: 'queen', b: 'bishop', r: 'rook', n: 'knight', p: 'pawn' }
  const buttons = $('board').children
  const squares = flipped ? SQUARES.toReversed() : SQUARES
  squares.forEach((square, i) => {
    const tile = buttons[i] || button('', () => hearSquare(tile.dataset.square))
    const piece = position.get(square)
    const label = piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${names[piece.type]}` : ''
    tile.dataset.square = square
    tile.className = (i + Math.floor(i / 8)) % 2 ? 'dark' : 'light'
    if (square === move.from) tile.classList.add('from')
    if (square === move.to) tile.classList.add('to')
    tile.setAttribute('aria-label', `Hear ${square}${label}`)
    tile.title = square + ' · ' + notes(square).join(' + ')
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
  const progress = track.currentTime / duration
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
  game = selected
  current = -1
  $('title').textContent = game.title
  $('title').title = game.title
  $('details').textContent = game.details.join('   ·   ')
  players()
  makeScore()
  $('moves').scrollTop = 0
  prepareAudio()
}

function jump(index) {
  index = Math.max(0, Math.min(game.moves.length - 1, index))
  track.currentTime = index * beat
  sync()
  if (track.paused) preview(game.moves[index])
}

function toggle() {
  sample.pause()
  if (!track.paused) return track.pause()
  if (track.ended || track.currentTime >= duration - .001) track.currentTime = 0
  play(track)
}

function playingState() {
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
  sample.pause()
  track.currentTime = Number($('seek').value)
  sync()
}
$('speed').onchange = $('instrument').onchange = () => {
  const playing = !track.paused
  $('rate').textContent = $('speed').selectedOptions[0].text
  $('instrumentName').textContent = $('instrument').selectedOptions[0].text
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
  for (const section of ['map', 'library', 'keys', 'import']) $(section).hidden = section !== id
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
    name.textContent = item.title
    const detail = document.createElement('span')
    detail.textContent = item.white + ' vs ' + item.black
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
  padMessage((correct ? 'Correct! ' : '') + square + ' · ' + notes(square).join(' + '))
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
loadGame(library[0])
new ResizeObserver(measureWave).observe(canvas)

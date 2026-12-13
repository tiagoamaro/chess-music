// Both taps and drags use the legal moves of the selected square.
export function boardInput(board, { hear, move, promote }) {
  let selected
  let choices = []
  let position
  let drag
  let ignoreClick = false

  function clearSelection() {
    selected = null
    choices = []
    for (const tile of board.children) {
      tile.classList.remove('selected', 'target', 'over', 'lifted')
      tile.removeAttribute('aria-pressed')
    }
  }

  function clear() {
    clearSelection()
    drag?.ghost?.remove()
    drag = null
  }

  function select(tile) {
    clearSelection()
    if (!tile.classList.contains('movable')) return
    selected = tile
    tile.classList.add('selected')
    tile.setAttribute('aria-pressed', 'true')
    choices = position.moves({ square: tile.dataset.square, verbose: true })
    for (const target of board.children) {
      if (choices.some(option => option.to === target.dataset.square)) target.classList.add('target')
    }
  }

  function drop(tile) {
    const destination = choices.find(option => option.to === tile?.dataset.square)
    clear()
    if (!destination) return
    const { from, to, promotion } = destination
    if (promotion) promote(from, to)
    else move({ from, to })
  }

  function refresh(chess) {
    clear()
    position = chess
    for (const tile of board.children) {
      tile.classList.toggle('movable', Boolean(chess && tile.dataset.piece[0] === chess.turn()))
    }
  }

  board.onclick = event => {
    if (ignoreClick && event.detail) return
    const tile = event.target.closest('button')
    if (!tile) return
    if (tile.classList.contains('target')) return drop(tile)
    hear(tile.dataset.square)
    if (tile === selected) clear()
    else select(tile)
  }

  board.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    ignoreClick = false
    const tile = event.target.closest('.movable')
    if (!tile) return
    tile.setPointerCapture(event.pointerId)
    drag = { tile, id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function underPointer(event) {
    const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest('button')
    return tile?.parentNode === board ? tile : null
  }

  board.onpointermove = event => {
    if (event.pointerId !== drag?.id) return
    const { tile, x, y } = drag
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - x, event.clientY - y) < 5) return
      select(tile)
      ignoreClick = true
      tile.classList.add('lifted')
      const ghost = tile.firstElementChild.cloneNode(true)
      ghost.classList.add('dragPiece')
      ghost.style.width = tile.offsetWidth + 'px'
      document.body.append(ghost)
      drag.ghost = ghost
    }
    drag.ghost.style.left = event.clientX + 'px'
    drag.ghost.style.top = event.clientY + 'px'
    board.querySelector('.over')?.classList.remove('over')
    underPointer(event)?.classList.add('over')
  }

  board.onpointerup = event => {
    if (event.pointerId !== drag?.id) return
    if (drag.ghost) drop(underPointer(event))
    else drag = null
  }
  board.onpointercancel = board.onlostpointercapture = event => {
    if (event.pointerId === drag?.id) clear()
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') clear()
  })
  return refresh
}

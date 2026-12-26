import './app.css'

const app = document.querySelector('#app')
const boardRowLengths = [12, 14, 14, 12]

const state = {
  phase: 'setup',
  players: [{ name: 'Squadra 1', score: 0 }, { name: 'Squadra 2', score: 0 }],
  currentPlayer: 0,
  category: '',
  puzzle: '',
  wordStarts: [],
  roundMode: 'fast',
  revealed: new Set(),
  revealedTiles: new Set(),
  guessed: new Set(),
  revealing: false,
}

const normalize = (value) => value
  .toUpperCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')

const esc = (value) => value.replace(/[&<>'"]/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
}[char]))

function setRoundTheme(roundMode) {
  document.body.dataset.roundMode = roundMode
}

function renderSetup() {
  state.roundMode = 'fast'
  setRoundTheme(state.roundMode)
  app.innerHTML = `
    <main class="setup-shell">
      <section class="setup-card">
        <div class="brand"><span>LA RUOTA</span><strong>DELLA FORTUNA</strong></div>
        <h1>Prepara la partita</h1>
        <p class="subtitle">Chi ha scelto la frase la inserisce in segreto.</p>

        <form id="setup-form">
          <div class="field-row">
            <label>
              Categoria
              <input id="category" type="text" maxlength="30" placeholder="Es. Proverbio" required />
            </label>
            <label>
              Squadre
              <select id="player-count">
                <option value="2">2 squadre</option>
                <option value="3">3 squadre</option>
                <option value="4">4 squadre</option>
              </select>
            </label>
          </div>

          <label class="puzzle-field">
            Frase segreta
            <input id="puzzle" type="text" maxlength="50" placeholder="Es. CHI DORME NON PIGLIA PESCI" autocomplete="off" required />
          </label>

          <label class="puzzle-field">
            Inizio caselle delle parole
            <input id="word-starts" type="text" maxlength="160" placeholder="Es. 13, 23, 27" aria-describedby="word-starts-help" autocomplete="off" />
            <small class="field-hint" id="word-starts-help">Inserisci un numero per ogni parola, nello stesso ordine e separato da virgole. Lascia vuoto per disporle automaticamente.</small>
          </label>

          <label class="round-mode-field">
            Tipo di round
            <select id="round-mode">
              <option value="fast" selected>Rapido</option>
              <option value="normal">Normale</option>
            </select>
          </label>

          <button class="primary-button" type="submit">Inizia il gioco</button>
        </form>
      </section>
    </main>
  `

  const playerCount = document.querySelector('#player-count')
  const startsInput = document.querySelector('#word-starts')
  const roundMode = document.querySelector('#round-mode')

  startsInput.addEventListener('input', () => startsInput.setCustomValidity(''))
  roundMode.addEventListener('change', () => setRoundTheme(roundMode.value))

  document.querySelector('#setup-form').onsubmit = (event) => {
    event.preventDefault()
    const category = document.querySelector('#category').value.trim()
    const puzzle = normalize(document.querySelector('#puzzle').value.trim())
      .replace(/[^A-Z ]/g, '')
      .replace(/\s+/g, ' ')
    if (!puzzle) return

    const words = puzzle.split(' ')
    const rawStarts = startsInput.value.trim()
    let wordStarts

    if (rawStarts) {
      const values = rawStarts.split(',').map((value) => value.trim())
      let error = ''
      if (values.length !== words.length || values.some((value) => !/^\d+$/.test(value))) {
        error = `Inserisci ${words.length} numeri, uno per ogni parola.`
      } else {
        wordStarts = values.map(Number)
        let previousEnd = 0
        for (let index = 0; index < words.length; index += 1) {
          const start = wordStarts[index]
          const end = start + words[index].length - 1
          if (start < 1 || start <= previousEnd || end > 52) {
            error = 'Le parole devono stare nelle caselle da 1 a 52, in ordine e senza sovrapporsi.'
            break
          }
          previousEnd = end
        }
      }

      if (error) {
        startsInput.setCustomValidity(error)
        startsInput.reportValidity()
        return
      }
    } else {
      let nextStart = 1
      wordStarts = words.map((word) => {
        const start = nextStart
        nextStart += word.length + 1
        return start
      })
    }

    startsInput.setCustomValidity('')
    state.category = category
    state.puzzle = puzzle
    state.wordStarts = wordStarts
    state.roundMode = roundMode.value
    setRoundTheme(state.roundMode)
    state.revealed = new Set()
    state.revealedTiles = new Set()
    state.guessed = new Set()
    state.currentPlayer = 0
    state.players = Array.from({ length: Number(playerCount.value) }, (_, index) => ({
      name: `Squadra ${index + 1}`,
      score: 0,
    }))
    state.phase = 'playing'
    renderGame()
  }
}

function getPuzzleTiles() {
  const puzzleTiles = Array(52).fill(null)
  state.puzzle.split(' ').forEach((word, wordIndex) => {
    [...word].forEach((character, letterIndex) => {
      const position = state.wordStarts[wordIndex] + letterIndex - 1
      puzzleTiles[position] = {
        letter: normalize(character),
        startsWord: letterIndex === 0,
      }
    })
  })
  return puzzleTiles
}

function renderGame() {
  const fastRound = state.roundMode === 'fast'
  setRoundTheme(state.roundMode)
  const puzzleTiles = getPuzzleTiles()
  let tileNumber = 0
  const rows = boardRowLengths.map((rowLength) => {
    const cells = Array.from({ length: rowLength }, () => {
      tileNumber += 1
      const puzzleTile = puzzleTiles[tileNumber - 1]
      if (!puzzleTile) {
        return `<div class="tile empty" role="gridcell" data-position="${tileNumber}" aria-label="Casella ${tileNumber} vuota"></div>`
      }

      const { letter, startsWord: wordStart } = puzzleTile
      const revealed = fastRound
        ? state.revealedTiles.has(tileNumber)
        : state.revealed.has(letter)
      return `<div class="tile ${revealed ? 'revealed' : ''} ${wordStart ? 'word-start' : ''}" role="gridcell" data-position="${tileNumber}" data-letter="${letter}">${revealed ? `<span class="tile-letter">${letter}</span>` : `<span class="tile-number">${tileNumber}</span>`}</div>`
    }).join('')
    const spacers = rowLength === 12
      ? '<span class="board-row-spacer" aria-hidden="true"></span>'
      : ''
    return `<div class="board-row" role="row">${spacers}${cells}${spacers}</div>`
  }).join('')

  app.innerHTML = `
    <main class="game-shell ${fastRound ? 'fast-round' : ''}">
      <header class="game-header">
        <div class="brand small"><span>LA RUOTA</span><strong>DELLA FORTUNA</strong></div>
        <div class="category"><span>CATEGORIA</span><strong>${esc(state.category)}</strong></div>
        <button id="new-game" class="icon-button" title="Nuova partita" aria-label="Nuova partita">↻</button>
      </header>

      <section class="scoreboard" aria-label="Giocatori">
        ${state.players.map((player, index) => `
          <article class="player ${index === state.currentPlayer ? 'active' : ''}">
            <span class="turn-dot"></span>
            <div><small>SQUADRA ${index + 1}</small><strong>${esc(player.name)}</strong></div>
          </article>
        `).join('')}
      </section>

      <section class="board-area">
        <div class="board" role="grid" aria-label="Tabellone della frase, 52 caselle">${rows}</div>
      </section>

      <footer class="game-footer">
        <div class="turn-message" id="turn-message">
          <span>TOCCA A</span>
          <strong>${esc(state.players[state.currentPlayer].name)}</strong>
        </div>

        <div class="letter-control">
          ${fastRound ? `
            <label for="tile-input">Scegli una casella</label>
            <div class="input-wrap number-wrap">
              <input id="tile-input" type="number" min="1" max="52" step="1" autocomplete="off" aria-label="Numero della casella da girare" ${state.revealing ? 'disabled' : ''} />
              <button id="tile-button" ${state.revealing ? 'disabled' : ''}>Gira casella</button>
            </div>
          ` : `
            <label for="letter-input">Dì una lettera</label>
            <div class="input-wrap">
              <input id="letter-input" maxlength="1" autocomplete="off" aria-label="Inserisci una lettera" ${state.revealing ? 'disabled' : ''} />
              <button id="guess-button" ${state.revealing ? 'disabled' : ''}>Conferma</button>
            </div>
          `}
        </div>

        <button id="solve-button" class="solve-button" ${state.revealing ? 'disabled' : ''}>Risolvere</button>
      </footer>

      ${fastRound ? '' : `
        <section class="keyboard" aria-label="Tastiera delle lettere">
          ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => `
            <button class="key ${state.guessed.has(letter) ? 'used' : ''}" data-letter="${letter}" ${state.guessed.has(letter) || state.revealing ? 'disabled' : ''}>${letter}</button>
          `).join('')}
        </section>
      `}
    </main>
  `

  document.querySelector('#new-game').addEventListener('click', renderSetup)
  document.querySelector('#solve-button').addEventListener('click', openSolveDialog)

  if (fastRound) {
    const input = document.querySelector('#tile-input')
    input.focus()
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') guessTile(input.value)
    })
    document.querySelector('#tile-button').addEventListener('click', () => guessTile(input.value))
    return
  }

  const input = document.querySelector('#letter-input')
  input.focus()
  input.addEventListener('input', () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1)
  })
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') guessLetter(input.value)
  })
  document.querySelector('#guess-button').addEventListener('click', () => guessLetter(input.value))
  document.querySelectorAll('.key').forEach((button) => {
    button.addEventListener('click', () => guessLetter(button.dataset.letter))
  })
}

function showTileError(message, tileNumber = '') {
  document.querySelector('#turn-message').innerHTML = `<span>${esc(message)}</span><strong>${esc(tileNumber)}</strong>`
}

function guessTile(rawNumber) {
  if (state.revealing) return
  const tileNumber = Number(rawNumber)
  if (!Number.isInteger(tileNumber) || tileNumber < 1 || tileNumber > 52) {
    showTileError('NUMERO NON VALIDO', 'SCEGLI DA 1 A 52')
    return
  }

  if (!getPuzzleTiles()[tileNumber - 1]) {
    showTileError('CASELLA VUOTA', `N. ${tileNumber}`)
    return
  }
  if (state.revealedTiles.has(tileNumber)) {
    showTileError('CASELLA GIÀ GIRATA', `N. ${tileNumber}`)
    return
  }

  state.revealing = true
  renderGame()
  document.querySelector(`.tile[data-position="${tileNumber}"]`).classList.add('turning')

  setTimeout(() => {
    state.revealedTiles.add(tileNumber)
    state.revealing = false
    const letterTileCount = getPuzzleTiles().filter(Boolean).length
    if (state.revealedTiles.size === letterTileCount) {
      renderGame()
      return
    }

    state.currentPlayer = (state.currentPlayer + 1) % state.players.length
    renderGame()
  }, 1800)
}

function guessLetter(rawLetter) {
  if (state.revealing) return
  const letter = normalize(rawLetter)
  if (!letter || state.guessed.has(letter)) return

  state.guessed.add(letter)
  const matchingTiles = [...state.puzzle].some((character) => normalize(character) === letter)

  if (!matchingTiles) {
    renderGame()
    const message = document.querySelector('#turn-message')
    message.innerHTML = `<span>NON C'È LA</span><strong>${letter}</strong>`
    setTimeout(() => {
      state.currentPlayer = (state.currentPlayer + 1) % state.players.length
      renderGame()
    }, 900)
    return
  }

  state.revealing = true
  renderGame()
  const tiles = [...document.querySelectorAll('.tile[data-letter="' + letter + '"]')]
  tiles.forEach((tile) => tile.classList.add('turning'))

  setTimeout(() => {
    state.revealed.add(letter)
    state.revealing = false
    renderGame()
  }, 1800)
}

function openSolveDialog() {
  if (state.revealing) return
  if (!window.confirm('Vuoi rivelare tutta la frase?')) return

  if (state.roundMode === 'fast') {
    state.revealedTiles = new Set(getPuzzleTiles().flatMap((tile, index) => tile ? [index + 1] : []))
  } else {
    state.revealed = new Set([...state.puzzle].filter((character) => character !== ' ').map(normalize))
  }
  renderGame()
}

renderSetup()

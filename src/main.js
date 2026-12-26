import './app.css'

const app = document.querySelector('#app')

const state = {
  phase: 'setup',
  players: [{ name: 'Giocatore 1', score: 0 }, { name: 'Giocatore 2', score: 0 }],
  currentPlayer: 0,
  category: '',
  puzzle: '',
  revealed: new Set(),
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

function renderSetup() {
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
              Giocatori
              <select id="player-count">
                <option value="2">2 giocatori</option>
                <option value="3">3 giocatori</option>
              </select>
            </label>
          </div>

          <div class="players-grid" id="players-fields">
            <label>Giocatore 1<input class="player-name" maxlength="18" value="Giocatore 1" required /></label>
            <label>Giocatore 2<input class="player-name" maxlength="18" value="Giocatore 2" required /></label>
          </div>

          <label class="puzzle-field">
            Frase segreta
            <input id="puzzle" type="text" maxlength="50" placeholder="Es. CHI DORME NON PIGLIA PESCI" autocomplete="off" required />
          </label>

          <button class="primary-button" type="submit">Inizia il gioco</button>
        </form>
      </section>
    </main>
  `

  const playerCount = document.querySelector('#player-count')
  const playersFields = document.querySelector('#players-fields')

  playerCount.addEventListener('change', () => {
    const count = Number(playerCount.value)
    playersFields.innerHTML = Array.from({ length: count }, (_, index) => `
      <label>Giocatore ${index + 1}
        <input class="player-name" maxlength="18" value="Giocatore ${index + 1}" required />
      </label>
    `).join('')
  })

  document.querySelector('#setup-form').onsubmit = (event) => {
    event.preventDefault()
    const category = document.querySelector('#category').value.trim()
    const puzzle = normalize(document.querySelector('#puzzle').value.trim()).replace(/[^A-Z ]/g, '')
    if (!puzzle) return

    state.category = category
    state.puzzle = puzzle
    state.revealed = new Set()
    state.guessed = new Set()
    state.currentPlayer = 0
    state.players = [...document.querySelectorAll('.player-name')].map((input, index) => ({
      name: input.value.trim() || `Giocatore ${index + 1}`,
      score: 0,
    }))
    state.phase = 'playing'
    renderGame()
  }
}

function renderGame() {
  let tileNumber = 0
  const words = state.puzzle.split(' ').map((word) => {
    const tiles = [...word].map((character) => {
      tileNumber += 1
      const letter = normalize(character)
      const revealed = state.revealed.has(letter)
      return `<div class="tile ${revealed ? 'revealed' : ''}" data-letter="${letter}">${revealed ? `<span class="tile-letter">${letter}</span>` : `<span class="tile-number">${tileNumber}</span>`}</div>`
    }).join('')
    return `<div class="word">${tiles}</div>`
  }).join('<div class="word-separator"></div>')

  app.innerHTML = `
    <main class="game-shell">
      <header class="game-header">
        <div class="brand small"><span>LA RUOTA</span><strong>DELLA FORTUNA</strong></div>
        <div class="category"><span>CATEGORIA</span><strong>${esc(state.category)}</strong></div>
        <button id="new-game" class="icon-button" title="Nuova partita" aria-label="Nuova partita">↻</button>
      </header>

      <section class="scoreboard" aria-label="Giocatori">
        ${state.players.map((player, index) => `
          <article class="player ${index === state.currentPlayer ? 'active' : ''}">
            <span class="turn-dot"></span>
            <div><small>GIOCATORE ${index + 1}</small><strong>${esc(player.name)}</strong></div>
          </article>
        `).join('')}
      </section>

      <section class="board-area">
        <div class="board" aria-label="Tabellone della frase">${words}</div>
      </section>

      <footer class="game-footer">
        <div class="turn-message" id="turn-message">
          <span>TOCCA A</span>
          <strong>${esc(state.players[state.currentPlayer].name)}</strong>
        </div>

        <div class="letter-control">
          <label for="letter-input">Dì una lettera</label>
          <div class="input-wrap">
            <input id="letter-input" maxlength="1" autocomplete="off" aria-label="Inserisci una lettera" ${state.revealing ? 'disabled' : ''} />
            <button id="guess-button" ${state.revealing ? 'disabled' : ''}>Conferma</button>
          </div>
        </div>

        <button id="solve-button" class="solve-button" ${state.revealing ? 'disabled' : ''}>Risolvere</button>
      </footer>

      <section class="keyboard" aria-label="Tastiera delle lettere">
        ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => `
          <button class="key ${state.guessed.has(letter) ? 'used' : ''}" data-letter="${letter}" ${state.guessed.has(letter) || state.revealing ? 'disabled' : ''}>${letter}</button>
        `).join('')}
      </section>
    </main>
  `

  document.querySelector('#new-game').addEventListener('click', renderSetup)
  document.querySelector('#solve-button').addEventListener('click', openSolveDialog)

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

    if ([...state.puzzle].every((character) => character === ' ' || state.revealed.has(normalize(character)))) {
      finishGame()
    }
  }, 1800)
}

function openSolveDialog() {
  if (state.revealing) return
  const answer = window.prompt('Scrivi la soluzione completa')
  if (answer === null) return

  if (normalize(answer.trim()) === normalize(state.puzzle)) {
    state.revealed = new Set([...state.puzzle].filter((character) => character !== ' ').map(normalize))
    renderGame()
    finishGame()
  } else {
    const message = document.querySelector('#turn-message')
    message.innerHTML = '<span>SOLUZIONE</span><strong>NON ESATTA</strong>'
    setTimeout(() => {
      state.currentPlayer = (state.currentPlayer + 1) % state.players.length
      renderGame()
    }, 1100)
  }
}

function finishGame() {
  const player = state.players[state.currentPlayer]
  setTimeout(() => {
    app.insertAdjacentHTML('beforeend', `
      <div class="win-overlay">
        <section class="win-card">
          <span class="win-label">PAROLA COMPLETATA</span>
          <h2>${esc(player.name)} vince questa manche!</h2>
          <button id="play-again">Nuova frase</button>
        </section>
      </div>
    `)
    document.querySelector('#play-again').addEventListener('click', renderSetup)
  }, 500)
}

renderSetup()

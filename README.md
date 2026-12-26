# La Ruota della Fortuna — assistente da tavolo

Applicazione web base per accompagnare una partita del gioco da tavolo.

## Avvio

```bash
npm install
npm run dev
```

Apri l'indirizzo mostrato da Vite (in genere http://localhost:5173).

## MVP

- Inserimento segreto di categoria e frase
- Scelta da 2 a 4 squadre, con nomi automatici
- Tabellone fisso di 52 caselle (4 righe: 12, 14, 14 e 12), con posizioni delle parole personalizzabili
- Inserimento lettere da tastiera o pulsanti su schermo
- Round rapido predefinito: scelta di una singola casella numerata (1–52) per turno
- Tema arancione per il round rapido e blu scuro per il round normale
- Rivelazione delle lettere con effetto da 2 secondi
- Passaggio del turno sulla lettera assente
- Rivelazione dell'intera frase dopo conferma
- Avvio di una nuova partita dalla freccia in alto a destra

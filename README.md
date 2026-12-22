# ![Chess Music](public/chess-music-banner.png)

Listen to a chess game as a sequence of musical gestures. The player runs in your browser, parses PGN with chess.js, and synthesizes audio locally.

**[Open Chess Music on GitHub Pages](https://tiagoamaro.github.io/chess-music/)**

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The board starts in the standard position with an empty score.

## Create a game

Play both sides, starting with White. Drag a piece to a legal destination or tap its starting square and then its destination. You can also type one move at a time below **Moves** and press Enter. Both standard notation (`Nf3`, `O-O`, `exd5`) and coordinates (`g1f3`, `e7e8q`) work.

To sing a move, press the microphone button or **H** and allow microphone access. You can hum, sing or play an instrument. Give the note of the starting square, pause, then give the note of the destination, one note at a time. Any octave works, because most voices cannot reach all 64 notes. Squares in different octaves can share a note name, so the player lists the closest legal moves for you to choose from. Your browser analyzes the sound locally and turns the microphone off after the second note.

Each move plays its sound immediately. **Undo** takes back the last move. **Play** starts the whole game after an edit. If you pause at an earlier position, choose **Return to latest move** to keep adding moves.

Use **Export PGN** to copy the score or download a PGN file. **New game** starts a fresh board and keeps your previous games in **Library** for this session. Export anything you want to keep before reloading or closing the page.

## Listen to an existing game

Choose **Load example** for The Immortal Game, browse **Library**, or use **Import PGN** to paste moves or choose a file. Try this short score.

```pgn
1. e4 e5 2. Nf3 Nc6 3. Bb5 a6
```

Imports stay in memory until you reload or close the page. For collections, start each game with PGN headers. The player follows the main line, skips comments and alternate variations, and supports standard chess positions supplied via FEN.

## Learn the 64 notes

Every square plays its own note. Notes climb one semitone per square from a to h, and each rank continues where the rank below ends.

| Rank | a | b | c | d | e | f | g | h |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **8** | G#7 | A7 | A#7 | B7 | C8 | C#8 | D8 | D#8 |
| **7** | C7 | C#7 | D7 | D#7 | E7 | F7 | F#7 | G7 |
| **6** | E6 | F6 | F#6 | G6 | G#6 | A6 | A#6 | B6 |
| **5** | G#5 | A5 | A#5 | B5 | C6 | C#6 | D6 | D#6 |
| **4** | C5 | C#5 | D5 | D#5 | E5 | F5 | F#5 | G5 |
| **3** | E4 | F4 | F#4 | G4 | G#4 | A4 | A#4 | B4 |
| **2** | G#3 | A3 | A#3 | B3 | C4 | C#4 | D4 | D#4 |
| **1** | C3 | C#3 | D3 | D#3 | E3 | F3 | F#3 | G3 |

Each move plays the source briefly and then lets the destination ring. Try **e2 → e4**, which plays C4 and then E5.

Castling plays the king's move. Captures, checks and piece types use the same square notes. Promotions add a final chime for knight (C5), bishop (E5), rook (G5) or queen (C6).

Select any square on the main board to pause and hear it. In **Sound map**, click or type coordinates to compare squares. Press **P** for a mystery square, **R** to hear it again, then type your guess or press **P** to reveal it.

## Listen without watching

| Key | Action |
| --- | --- |
| Space | Play or pause |
| ← / → | Step one move, sounding it even when paused |
| R | Pause and replay the selected move |
| Home | Return to the first move |
| L | Toggle game repeat |
| M | Mute or unmute |
| H | Sing a move |
| S / Escape | Open or close the sound map |
| F | Flip the board |

Choose a slower speed for practice. Pitch stays fixed at every speed. Click the download icon to save the full game as a mono WAV with the selected instrument and speed.

## Local production preview

Run these commands after installing dependencies.

```sh
npm test
npm run build
npm run preview
```

Open [the compiled app](http://localhost:4173/chess-music/) or use the port printed by Vite.

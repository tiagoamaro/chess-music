# ![Chessonic](public/chessonic-banner.png)

Listen to a chess game as a sequence of musical gestures. The player runs in your browser, parses PGN with chess.js, and synthesizes audio locally.

## Run

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The board starts in the standard position with an empty score.

## Create a game

Play both sides, starting with White. Drag a piece to a legal destination or tap its starting square and then its destination. You can also type one move at a time below **Moves** and press Enter. Both standard notation (`Nf3`, `O-O`, `exd5`) and coordinates (`g1f3`, `e7e8q`) work.

Each move plays its sound immediately. **Undo** takes back the last move. **Play** starts the whole game after an edit. If you pause at an earlier position, choose **Return to latest move** to keep adding moves.

Use **Export PGN** to copy the score or download a PGN file. **New game** starts a fresh board and keeps your previous games in **Library** for this session. Export anything you want to keep before reloading or closing the page.

## Listen to an existing game

Choose **Load example** for The Immortal Game, browse **Library**, or use **Import PGN** to paste moves or choose a file. Try this short score.

```pgn
1. e4 e5 2. Nf3 Nc6 3. Bb5 a6
```

Imports stay in memory until you reload or close the page. For collections, start each game with PGN headers. The player follows the main line, skips comments and alternate variations, and supports standard chess positions supplied via FEN.

## Learn the 64 sounds

Every square has a two-note signature. The lower note identifies the file. The higher note joins 55 milliseconds later and identifies the rank.

| File | a | b | c | d | e | f | g | h |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low note | C3 | D3 | E3 | G3 | A3 | C4 | D4 | E4 |
| **Rank** | **1** | **2** | **3** | **4** | **5** | **6** | **7** | **8** |
| High note | G4 | A4 | C5 | D5 | E5 | G5 | A5 | C6 |

Each move plays the source briefly and then lets the destination ring. Try **e2 → e4**. The low A3 stays the same while the upper note changes from A4 to D5. Compare that with **e2 → f2**, where only the bass changes.

Castling plays the king's move. Captures, checks and piece types use the same square sounds. Promotions add a final chime for knight (C5), bishop (E5), rook (G5) or queen (C6).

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
| S / Escape | Open or close the sound map |
| F | Flip the board |

Choose a slower speed for practice. Pitch stays fixed at every speed. Click the download icon to save the full game as a mono WAV with the selected instrument and speed.

## Production preview and GitHub Pages

Run these commands after installing dependencies.

```sh
npm test
npm run build
npm run preview
```

Open [the compiled app](http://localhost:4173/chess-music/) or use the port printed by Vite. The production site uses the repository path `/chess-music/`. The development server still runs at `/`.

For the first deployment, push the generated `docs/` directory with the source and select **Settings → Pages → Deploy from a branch → main → /docs**. GitHub Pages serves the committed files directly. The build replaces the contents of `docs/`, so edit the source files and rebuild before pushing updates.

For subsequent releases, run `npm version patch --no-git-tag-version` before building. Commit the updated package files and `docs/` together, then tag that commit with the matching version. Check `/chess-music/version.json` on the site to verify which version is live.

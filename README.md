# The Oregon Trail (from scratch)

A from-scratch web recreation of the classic MECC game **The Oregon Trail**,
built as a dependency-free HTML/CSS/JavaScript app.

## Play it

Serve the folder with any static server and open it in a browser (desktop or
phone — the UI is touch-first):

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

No build step, no dependencies. Deployable as-is to GitHub Pages.

## What's in the game (v1)

- Occupation, party names, and departure month selection
- Matt's General Store and fort trading posts with rising prices out west
- Day-by-day travel with pace & rations, weather by climate zone, and a
  hidden health ("misery") model — good/fair/poor/very poor
- Random events: disease (yes, dysentery), broken parts, thieves, blizzards…
- River crossings: ford, caulk, ferry, Shoshone guide, or wait
- Route branches at South Pass and the Blue Mountains, plus the final
  raft-the-Columbia vs. Barlow Toll Road choice
- Tap/click hunting mini-game with the classic 100-lb carry limit
- Scoring with occupation multipliers and a local Top Ten (localStorage)

## Project layout

| Path | Purpose |
|---|---|
| `js/data.js` | All game data: landmarks, prices, events, weather tables |
| `js/engine.js` | Pure game logic (no DOM) — testable in isolation |
| `js/hunting.js` | Canvas hunting mini-game |
| `js/ui.js` | Screens, travel ticker, canvas scenes |
| `docs/RESEARCH.md` | Research on the original game's mechanics & sources |
| `docs/reference/oregon-trail-1978.bas` | The original 1978 BASIC source |

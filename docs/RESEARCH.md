# The Oregon Trail — Research & Design Reference

Research compiled to support building a from-scratch web version of the classic
Oregon Trail game. This documents the game's history, its known mechanics and
data tables, and open questions to verify during implementation.

---

## 1. Which "Oregon Trail" are we building?

There are three distinct classic generations:

| Version | Year | Platform | Notes |
|---|---|---|---|
| Original text game | 1971 / 1975 / 1978 | HP time-shared BASIC, then CDC Cyber | Written by Don Rawitsch, Bill Heinemann, Paul Dillenberger at Carleton College; distributed by MECC. Source code published in *Creative Computing* May–June 1978. A copy is in [`docs/reference/oregon-trail-1978.bas`](reference/oregon-trail-1978.bas). |
| The Oregon Trail | 1985 | Apple II (MECC) | Full redesign by Philip Bouchard. This is "the" Oregon Trail people remember: Matt's General Store, landmarks, hunting mini-game, "You have died of dysentery." |
| The Oregon Trail (DOS) | 1990 | MS-DOS (MECC) | Port/refresh of the 1985 design with VGA graphics. Playable at the Internet Archive. |

**Recommendation:** model the gameplay on the **1985/1990 MECC version** (the one
everyone remembers), and borrow flavor from the 1978 text original where fun
(e.g., its event table is fully documented in source code).

---

## 2. The 1978 BASIC original — decoded from source

From `docs/reference/oregon-trail-1978.bas` (735 lines):

- Turn = **2 weeks**; date runs March 29 → December 20, 1847.
- Variables: food `F`, ammunition `B`, clothing `C`, misc supplies `M1`, cash `T`,
  oxen spend `A` ($200–$300), mileage `M` toward a **2040-mile** goal.
- Mileage per turn: `M = M + 200 + (A - 220)/5 + 10*RND()` — better oxen = faster.
- Mountains begin at mile 950 and add hazards.
- Random events chosen against a cumulative-probability table:
  `DATA 6, 11, 13, 15, 17, 22, 32, 35, 37, 42, 44, 54, 64, 69, 95`
  (15 events: broken wagon, ox injury, bandits, fire, illness, blizzard, etc.).
- Hunting/defense: type "BANG" / "BLAM" / "POW" / "WHAM" under time pressure;
  speed determines success, adjusted by chosen marksmanship level (1–5).
- Lose: starvation, illness, injury, blizzard → mock eulogy. Win: reach mile 2040
  → congratulations from President James K. Polk.

---

## 3. The 1985/1990 MECC game — mechanics

### 3.1 Setup

Occupations (choice affects starting cash and final-score multiplier):

| Occupation | Starting cash | Score multiplier |
|---|---|---|
| Banker from Boston | $1,600 | ×1 |
| Carpenter from Ohio | $800 | ×2 |
| Farmer from Illinois | $400 | ×3 |

Party: the player + 4 named companions. Departure month is chosen (March–July;
April is the classic sweet spot — leave too early and there's no grass, too
late and you hit winter in the mountains).

### 3.2 Matt's General Store (Independence, MO)

| Item | Price at Matt's | Notes |
|---|---|---|
| Oxen | ~$20 per yoke (2 oxen) | Minimum 1 yoke to leave; 3 yoke recommended. **Verify: some sources say $40/yoke.** |
| Food | $0.20 / lb | ~200 lbs per person recommended |
| Clothing | $10 / set | 1 set per person per season |
| Ammunition | $2 / box | **Verify box size: 20 vs 100 bullets.** |
| Wagon parts (wheel, axle, tongue) | $10 each | Spares for breakdowns |

Prices rise arithmetically at each fort heading west (roughly: oxen +$5/fort,
clothing & parts +$2.50, bullets +$2.50 (per-box), food +$0.10/lb).
Forts also allow trading.

### 3.3 Landmarks & route

16 landmarks / 15 trail segments, Independence → Willamette Valley (~2,000+ mi).
Confirmed cumulative mileages (first legs):

| # | Landmark | Cumulative miles | Leg |
|---|---|---|---|
| 0 | Independence, MO | 0 | — |
| 1 | Kansas River crossing | 102 | 102 |
| 2 | Big Blue River crossing | 185 | 83 |
| 3 | Fort Kearney | 304 | 119 |
| 4 | Chimney Rock | 554 | 250 |
| 5 | Fort Laramie | 640 | 86 |
| 6 | Independence Rock | 830 | 190 |
| 7 | South Pass | 932 | 102 |
| 8a | Fort Bridger (long route) *or* | | |
| 8b | Green River shortcut | | shortcut saves ~2 legs of supplies but skips a fort |
| 9 | Soda Springs | | |
| 10 | Fort Hall | | |
| 11 | Snake River crossing | | |
| 12 | Fort Boise | | |
| 13 | Blue Mountains (Grande Ronde) | | route choice: Fort Walla Walla *or* straight to The Dalles |
| 14 | Fort Walla Walla | | |
| 15 | The Dalles | | final choice: raft the Columbia River *or* Barlow Toll Road |
| 16 | Willamette Valley | ~2,040–2,100 | **Verify exact remaining mileages in-game.** |

There are two route-branch decisions (after South Pass, and in the Blue
Mountains) plus the final Columbia River rafting/Barlow Road choice.

### 3.4 Travel loop (per day)

Each travel day the game advances: date, weather, health, food remaining,
miles traveled. Player-adjustable at any time:

- **Pace:** steady / strenuous / grueling → 50% / 75% / 100% of max speed.
  Max daily mileage scales with healthy oxen (~20 mi/day baseline flat ground;
  slower in mountains).
- **Rations:** filling = 3 lbs / person / day, meager = 2, bare-bones = 1.
- Actions at any stop: continue, check supplies, look at map, change pace/rations,
  rest (1–9 days), attempt to trade, hunt, (at forts) buy supplies.

### 3.5 Health model

Party health is a hidden cumulative "misery" score; the displayed label maps to
ranges — good 0–34, fair 35–69, poor 70–104, very poor 105–139, beyond = death
risk. Daily additions come from:

- Bad weather / temperature (cold with too little clothing)
- Food factor: `2 × (rations_level - 1)`, or 8 if out of food
- Pace factor (grueling adds more)
- Rough trail (+10), a recent death in the party (+20)
- Diseases and injuries add lump amounts

The score decays toward zero (recovery) when conditions are good or resting.

### 3.6 Random events

- **Diseases:** dysentery, cholera, typhoid, measles, diphtheria; also exhaustion,
  snakebite, broken arm/leg. Illness probability rises as party health worsens.
- **Wagon:** broken wheel / axle / tongue (repair with spare part or chance-fix),
  ox wanders off or dies, getting lost (lose days), wrong trail, impassable trail.
- **Weather:** thunderstorms, blizzards, heavy fog, hail — lose time and supplies.
- **Other:** thief steals supplies at night, fire in the wagon, bad water / no water,
  no grass for oxen, abandoned wagon (free supplies), wild fruit found.

### 3.7 River crossings

Each river has randomized **depth** and **swiftness** influenced by recent
weather. Options:

- **Ford:** safe when depth ≲ 2.5–3 ft; deeper risks swamping (lose supplies)
  or drowning.
- **Caulk & float:** works in deeper water; success depends on depth/current;
  can still tip.
- **Ferry:** where available (e.g., Kansas River) ~$5 plus days of waiting.
- **Hire a Shoshone guide** at the Snake River crossing for 3 sets of clothing —
  safest option there.
- **Wait a day** to see if conditions improve.

### 3.8 Hunting mini-game

Real-time mini-game: aim/shoot animals (squirrel, rabbit, deer, elk, bear,
buffalo — buffalo yield the most meat). Each shot costs bullets. However much
you kill, **you can only carry 100 lbs of meat back to the wagon**. In the
original it's keyboard-aim; a web version can use mouse aim.

### 3.9 Scoring (on arrival at Willamette Valley)

Sum of:
- Each surviving person, scaled by arrival health (e.g., fair health = 400 pts each)
- Wagon ×50, each ox ×4, each spare part ×2, each clothing set ×2
- Bullets ÷ 50, food lbs ÷ 25, cash ÷ 5

…then multiplied by the occupation multiplier (banker ×1, carpenter ×2, farmer ×3).
A "Top Ten" high-score list is kept.

---

## 4. Open questions to verify during implementation

1. Oxen price at Matt's: $20/yoke vs $40/yoke (sources conflict).
2. Bullets per box: 20 vs 100.
3. Exact cumulative mileages for landmarks past South Pass.
4. Exact per-person point values by arrival health (good/fair/poor).
5. Exact daily max speed and mountain speed reduction.

**How to verify:** play the 1990 DOS version in-browser at the Internet Archive
([archive.org/details/msdos_Oregon_Trail_The_1990](https://archive.org/details/msdos_Oregon_Trail_The_1990))
and record values, and/or consult the GameFAQs walkthrough by ASchultz and the
reverse-engineering write-up at moral.net.au (both block automated fetching but
open fine in a normal browser).

---

## 5. Key sources

**Primary / code:**
- 1978 BASIC source (this repo: `docs/reference/oregon-trail-1978.bas`), from
  [LiquidFox1776/oregon-trail-1978-basic](https://github.com/LiquidFox1776/oregon-trail-1978-basic);
  see also [fortran-gaming/oregon-trail-1975](https://github.com/fortran-gaming/oregon-trail-1975)
- Playable 1990 DOS version: [Internet Archive](https://archive.org/details/msdos_Oregon_Trail_The_1990)

**Design & mechanics:**
- Philip Bouchard (1985 designer) essays: [philipbouchard.com/oregon-trail](https://www.philipbouchard.com/oregon-trail/real-geography.html)
  (geography, [river crossings](https://www.philipbouchard.com/oregon-trail/crossing-rivers.html), and more)
- [StrategyWiki: Gameplay](https://strategywiki.org/wiki/The_Oregon_Trail/Gameplay),
  [Walkthrough](https://strategywiki.org/wiki/The_Oregon_Trail/Walkthrough),
  [Scoring](https://strategywiki.org/wiki/The_Oregon_Trail/Scoring)
- [GameFAQs guide by ASchultz](https://gamefaqs.gamespot.com/appleii/579985-the-oregon-trail/faqs/9660) (health formulas)
- [Reverse-engineering study (moral.net.au)](https://moral.net.au/writing/2025/01/11/waiting_for_oregon/)
- [Data Driven Gamer analysis](https://datadrivengamer.blogspot.com/2024/05/game-412-oregon-trail.html)
- [died-of-dysentery.com — Matt's Store](https://died-of-dysentery.com/stories/matts-store.html),
  [Crossing Rivers](https://www.died-of-dysentery.com/stories/crossing-rivers.html)
- [Wikipedia: The Oregon Trail (1985 video game)](https://en.wikipedia.org/wiki/The_Oregon_Trail_(1985_video_game)),
  [series history](https://en.wikipedia.org/wiki/The_Oregon_Trail_(series))

**Existing web remakes (for reference, not copying):**
- [CodingTrain/Oregon-Trail](https://github.com/CodingTrain/Oregon-Trail) (p5.js, with YouTube build-along videos)
- [nsafai/Oregon-Trail-Game](https://github.com/nsafai/Oregon-Trail-Game),
  [warnock/oregon-trail-game](https://github.com/warnock/oregon-trail-game),
  [ayebear/oregon-trail](https://github.com/ayebear/oregon-trail) (vanilla JS)

---

## 6. Proposed web-app architecture

Keep it dependency-free and deployable on GitHub Pages:

- **Stack:** vanilla HTML/CSS/JavaScript (ES modules), no build step.
- **Structure:**
  - `data/` — JSON tables: landmarks, prices, events, occupations, weather (data-driven so tuning ≠ code changes)
  - `src/engine/` — pure game logic: state machine, day simulation, health model, events, rivers, scoring (unit-testable, no DOM)
  - `src/ui/` — screens: title → setup (occupation, names, month) → store → travel loop → landmark/fort/river screens → hunting → end/score
  - Hunting mini-game on `<canvas>`
- **Style:** retro green-phosphor / Apple II aesthetic (monospace font, dithered art), or 1990 VGA look.
- **Saves & high scores:** `localStorage`.
- **Testing:** engine unit tests (e.g., Node's built-in test runner).

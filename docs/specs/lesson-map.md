# lesson map / course trajectory design spec

Status: **owner-approved design spec (ready for implementation)**
Target app: `learn-hub` portrait OLED WebAPK (`411×816` Pixel 11 Pro standalone, `360×800` narrow, `411×740` short resize)
Visual reference: interactive session mockup `lesson-map-final-design.html` (symmetric 3-facet 2.5D skyscrapers + `26 px` multi-lane `45°` PCB circuit-bus expressway roads)

> Spoiler policy: this spec references only public unit/lesson/concept titles and one-line summaries from `curricula/drum-sequencing/course.yaml` and Section 5 of `curricula/drum-sequencing/blueprint.md`. Do not add lesson answers, target drum step patterns, or solution strings.

---

## 1. purpose, signed-off decisions & non-goals

### purpose

Replace the single-lesson card on Home (`#/`) with a map-first **2.5D Cyberpunk Synth-City** Lesson Map / Course Trajectory view (`Tron: Legacy × ReBoot` aesthetic). The view gives immediate portrait-screen awareness of:

- where the learner is right now in the course,
- which branching prerequisite paths unlock upcoming lessons,
- Track 1 Leitner mastery states (`box 0–5`, `due now`, consolidating until `4:00 am`, `drilled today`, and `#/practice` weak-spot drills), and
- future planned blueprint units ahead without cluttering the map with unplayable stubs.

### signed-off ux decisions

1. **Spatial metaphor — Neon Grid Circuit (2.5D Cyberpunk Synth-City):** Symmetric 3-facet chamfered extruded skyscrapers connected by `26 px` wide multi-lane `45°` PCB circuit-bus expressway roads over a 2:1 pixel-isometric diamond street grid.
2. **Navigation integration — Map-first Home screen (`#/`):** The map lives directly on Home inside the existing shell, keeping the **4-tab bottom nav** (`home`, `sandbox`, `what's new`, `settings`) untouched.
3. **Future units (Units 2–5) — Horizon district blocks:** Unauthored units appear as dimmed unit-level horizon blocks driven by `upcomingUnits` in `course.yaml`, flipping automatically to live districts once authored in `units`.
4. **Node tap interaction — Slide-up Node Inspector Sheet (`map-node-sheet`):** Tapping any live tower dims unrelated towers/roads, lights up connected upstream/downstream local buses plus outer violet perimeter side-rail beams, and opens a slide-up sheet with mastery, tappable prerequisite jump chips, and contextual actions. The pinned resting bottom dock always remains anchored to `selectHomeLesson`.
5. **Per-node review & practice actions:** `● due now` towers launch single-concept due review via `#/review?concepts=<conceptId>`; consolidating/solid/mastered towers offer `#/practice?concepts=<conceptId>` plus `↺ replay lesson`; the top HUD runs the full batch review queue (`#/review`).
6. **Scaling across 5 units / 22 lessons:** Continuous vertical scrolling metropolis + sticky `01–05` **Sector Jump Strip** + auto-center on the active frontier tower on load + floating `◎ active` recenter pill when scrolled away + glow-on-tap perimeter side-rails with `+N ↗` uplink badges on towers that have hidden skip-row or cross-unit edges.
7. **Ambient motion — High-energy rave pulse:** ~124 BPM CSS keyframes (`968 ms` window-tier pulse, `1.4 s` / `1.65 s` staggered light-cycle road traffic), pure CSS/SVG with zero Web Audio on Home, and completely disabled under `@media (prefers-reduced-motion: reduce)`.

### non-goals & constraints

- **Zero new npm dependencies:** Pure deterministic TypeScript + SVG + CSS only (no WebGL, Three.js, D3, or dagre; `.github/dependency-allowlist.json` stays untouched).
- **Zero protected-path edits:** Do not modify `tests/smoke/**`, `playwright.config.ts`, `.github/**`, or `.github/CODEOWNERS`.
- **Zero Web Audio on Home:** Ambient rhythm is visual only.
- **No width-stealing side decor:** Do not add decorative side equalizer buildings or skewed side parallelograms that narrow lesson towers or confuse top-down scrolling geometry.
- **Node 24 strip-mode TypeScript rules:** Keep relative imports ending in `.ts`/`.tsx`, use `import type` for type-only imports, and avoid `enum`, `namespace`, and parameter properties.
- **Owner conventions:** Lowercase UI labels/headings/buttons everywhere; never use red vs green alone (blue/cyan = good, red = bad, amber/yellow = warning, gray/white = neutral, always paired with shape, stroke, size, brightness, or glyph).

---

## 2. visual & spatial identity

### viewport & coordinate system

- SVG coordinate space: `viewBox="0 0 360 <totalHeight>"`, styled `width: 100%; height: auto; display: block`.
- Horizontal overflow invariant: `document.documentElement.scrollWidth <= window.innerWidth` across `411×816`, `360×800`, and `411×740`.
- Minimum rendered text size: **`>= 12 px`** everywhere, including SVG `<text>` elements.
- All user-facing UI labels, badges, sheet copy, and tower titles render lowercase.

### background city floor plane

- **2:1 pixel-isometric diamond street grid:** Layered `<pattern>` fills across the full SVG backdrop:
  - minor diamond tile `64×32` (`M 0 16 L 32 0 L 64 16 L 32 32 Z`) using `--map-iso-line`;
  - major diamond tile `128×64` (`M 0 32 L 64 0 L 128 32 L 64 64 Z`) using `--map-iso-major`.
- **Recessed sub-blocks:** Low-contrast isometric diamond plinths (`opacity: 0.56`, `--map-subblock` top, `--map-wall-front-dim` / `--map-wall-side-dim` skirts, `--map-subblock-edge` stroke) embedded directly beneath open highway plazas between tower rows. They never overlap text or consume horizontal lane width.
- **Outer perimeter side-rail guide tracks:** Vertical dashed lines (`stroke-dasharray: 3 6`, `--border-subtle`, `stroke-width: 1`) along `x = 8` (left rail) and `x = 352` (right rail) spanning the live sector range.

### symmetric 3-facet extruded skyscrapers

Every live lesson node is a symmetric, head-on **3-facet chamfered 2.5D skyscraper** (no right-side skewed parallelogram flap). Viewed slightly from above, rooftop decks stay horizontal and un-skewed for crisp typography.

- **Footprints:**
  - Single-lane (`lane: 'single'`): `l = 24`, `w = 312`, `h = 56`, corner chamfer `c = 9` (`x: 24..336`, center `180`).
  - Dual-lane (`lane: 'left' | 'right'`): left `l = 20, w = 152, h = 62` (`x: 20..172`, center `96`); right `l = 188, w = 152, h = 62` (`x: 188..340`, center `264`); `16 px` center gap, corner chamfer `c = 9`.
- **Extrusion depth (`ext`) encodes Leitner mastery height:**
  - `box >= 5`: `30 px`
  - `box === 4`: `26 px`
  - `box === 3`: `22 px`
  - `box === 2`: `18 px`
  - `box === 1`: `15 px`
  - `ready` or `zeroHearts`: `16 px`
  - `locked` (uncompleted): `10 px`
  - `relocked` (completed lesson whose prereq dropped below box 2): `Math.max(15, boxHeight)`
- **3 symmetric front polygons (`frontBaseY = t + h + ext`):**
  - `leftBevelPoly`: `${l},${t + h - c} ${l + c},${t + h} ${l + c},${frontBaseY} ${l},${frontBaseY - c}` filled with `--map-wall-side` (or `--map-wall-side-dim`)
  - `rightBevelPoly`: `${l + w - c},${t + h} ${l + w},${t + h - c} ${l + w},${frontBaseY - c} ${l + w - c},${frontBaseY}` filled with `--map-wall-side` (or `--map-wall-side-dim`)
  - `centerWallPoly`: `${l + c},${t + h} ${l + w - c},${t + h} ${l + w - c},${frontBaseY} ${l + c},${frontBaseY}` filled with `--map-wall-front` (or `--map-wall-front-dim`)
- **Facade window tiers & corner ribs:**
  - `box 1..5`: render `box` horizontal rows of glowing window segments on `centerWallPoly` (`6` columns on single-lane, `3` columns on dual-lane, `padX = c + 8`, `segGap = 6`, row height clamped `2.2–3.5 px`). Segment fill is `--good` for `box >= 2` (`due` / `solid` / `mastered`) and `--warn` for `box === 1` (`consolidating`). Add `floor-pulse` class when `box >= 2` (staggered `animation-delay: (f * 130 + col * 80) % 968 ms`). Draw symmetric glowing vertical corner ribs along `x = l + c` and `x = l + w - c` (`t + h` to `frontBaseY`, `stroke-width: 1.8`).
  - `ready`: single horizontal `--neon-magenta` foundation glow strip (`height: 3.5`, `floor-pulse`) + symmetric `--good` corner ribs + corner lock-on brackets around the rooftop + vertical holographic spotlight beam rising above the rooftop in dark theme.
  - `due`: pulsing chamfered radar frame (`due-radar`) around the rooftop + vertical `--good` skyline beam in dark theme.
  - `zeroHearts`: static `--bad` foundation strip (`opacity: 0.78`) + dashed `--bad` border.
- **Horizontal rooftop deck (`roofPoly`):**
  - Octagonal chamfered rectangle: `${l + c},${t} ${l + w - c},${t} ${l + w},${t + c} ${l + w},${t + h - c} ${l + w - c},${t + h} ${l + c},${t + h} ${l},${t + h - c} ${l},${t + c}`.
  - Mastered double rim: inner recessed outline inset `4.5 px` in `--good` (`opacity: 0.5`).
  - Single-lane typography: lesson title (`13.5 px` bold left, `x = l + 14, y = t + 23`), status badge (`12 px` mono bold right, `x = l + w - 14, y = t + 23`), 5 rooftop Leitner pips (`14×6 px`, `4 px` gap, `x = l + 14, y = t + 37`), due/status label (`12 px` mono right, `x = l + w - 14, y = t + 44`).
  - Dual-lane typography: concise lesson title (`13 px` bold left, `x = l + 12, y = t + 24`, cleanly truncated with ellipsis if needed so it never clips the border), 5 compact rooftop pips (`9×5 px`, `3 px` gap, `x = l + 12, y = t + 41`), status badge (`12 px` mono bold right, `x = l + w - 11, y = t + 47`).
  - Optional floating rooftop chips (`18 px` tall, `12 px` mono, `y = t - 13`, dark `--bg` fill):
    - top-left `✓ drilled` (`--good` border/text) when `drilledToday === true`;
    - top-right `+${hiddenSideRailCount} ↗` (`--neon-violet` border/text) when `hiddenSideRailCount > 0`.
- **Street glow pool:** Centered ellipse at `(l + w / 2, frontBaseY + 4)`, `rx = w * 0.52`, `ry = 14` (`street-pulse` on `ready` and `due`) filled with state accent at `opacity: 0.22` + `softGlow` blur in dark theme; neutral `--map-road-shadow` ellipse (`ry = 10`) in light theme and for `locked` plinths.
- **Sector Overpass Headers & Upcoming Horizon District Blocks:**
  - Sector header: `l = 24, w = 312, h = 44, ext = 10, c = 8`, symmetric 3-facet extruded base, `sector 0N // <unit title>`, `completed/total`, and real cyan conduit progress bar (`288×5.5 px`).
  - Upcoming horizon block: `l = 24, w = 312, h = 72, ext = 11, c = 8`, symmetric 3-facet extruded dim base, dashed `--border` outline, `sector 0N // upcoming`, `<lessonCount> lessons`, unit title (`13.5 px` bold), and one-line truncated focus summary (`12 px` `--muted`).

### wide `26 px` multi-lane `45°` pcb circuit-bus expressway roads

Connectors between adjacent rows render as `26 px` wide multi-lane chip buses routed at exact `45°` bends.

- **Anchor ports:**
  - Single-lane to single-lane: `startX = 180`, `endX = 180`.
  - Single-lane splitting to dual-lane row: left branch uses `startX = 132`, right branch uses `startX = 228`.
  - Dual-lane merging to single-lane row: left branch uses `endX = 132`, right branch uses `endX = 228`.
  - Dual-lane towers always attach at their own center `cx` (`96` for left, `264` for right).
  - `startY = upstream.t + upstream.h + upstream.ext`, `endY = downstream.t`.
- **Exact offset parallel-path helper `buildParallelBusPath(x1, y1, x2, y2, offset)`:**
  - When `Math.abs(x2 - x1) < 0.5`: return `M ${x1 + offset} ${y1} L ${x2 + offset} ${y2}`.
  - Otherwise:
    - `dir = x2 > x1 ? 1 : -1`
    - `spanY = Math.max(0, y2 - y1)`
    - `diag = Math.min(Math.abs(x2 - x1), Math.max(0, spanY - 24))` (preserves `>= 12 px` vertical lead-in at both tower joints)
    - `midY = (y1 + y2) / 2`
    - `m1 = midY - diag / 2`, `m2 = midY + diag / 2`
    - `miterY = -dir * offset * (Math.SQRT2 - 1)` (`tan(22.5°) ≈ 0.41421356`)
    - Return `M ${x1 + offset} ${y1} L ${x1 + offset} ${m1 + miterY} L ${x2 + offset} ${m2 + miterY} L ${x2 + offset} ${y2}`.
  - Keeping `m2 - m1 === diag` ensures every offset lane stays mathematically equidistant across the entire bend when `diag === Math.abs(x2 - x1)` (45° miter). If `spanY` ever forces `diag < Math.abs(x2 - x1)`, increase the row plaza gap so bends stay true `45°`.
- **Composite road layers (`roadW = 26`):**
  1. Ground shadow: `centerD`, `transform="translate(0, 4)"`, `stroke-width: 30`, `--map-road-shadow`.
  2. Recessed road bed: `centerD`, `stroke-width: 26`, `--map-road-deck`.
  3. Outer curbs: `offset = -13` and `+13`, `stroke-width: 1.2–1.4`.
  4. Twin parallel circuit trace lanes: `offset = -6` and `+6`, `stroke-width: 1.8–2.4`.
  5. Center road divider: `offset = 0`, `stroke-dasharray: 4 6`, `stroke-width: 1.15`.
  6. Terminal PCB crosswalk pads: `5 px` tall rounded rectangles at offsets `[-6, 0, +6]` (widths `4, 3, 4`), centered at `(startX, startY + 2)` and `(endX, endY - 2)`.
  7. Animated overlay: energized roads run staggered white/text light-cycle dashes along `-6` (`traffic-a`, `1.4 s`) and `+6` (`traffic-b`, `1.65 s`, `animation-delay: -0.7s`); blocking roads scroll `--warn` dashes (`barrier-flow`, `1.15 s`) and mount a chamfered `! box 2` toll gate at `((startX + endX) / 2, (startY + endY) / 2)`.

### theme tokens (`src/app/styles.css`)

Extend existing `[data-theme='dark']` and `[data-theme='light']` blocks with map surface tokens. Disable SVG Gaussian bloom filters (`neonBloom`) in light theme so crisp daytime architectural contrast stays sharp.

| token | `[data-theme='dark']` (oled rave) | `[data-theme='light']` (crisp sunlit) |
| :--- | :--- | :--- |
| `--map-rooftop` | `#0c1324` | `#ffffff` |
| `--map-rooftop-hi` | `#111b33` | `#f5faff` |
| `--map-rooftop-dim` | `#070b14` | `#f1f5f9` |
| `--map-wall-front` | `#0a1328` | `#d6e4f4` |
| `--map-wall-front-dim` | `#060a14` | `#e2e8f0` |
| `--map-wall-side` | `#050a18` | `#b6cbe3` |
| `--map-wall-side-dim` | `#04070e` | `#cbd5e1` |
| `--map-subblock` | `#060a14` | `#e6eef7` |
| `--map-subblock-edge` | `#17233f` | `#cbd5e1` |
| `--map-road-deck` | `#090f1d` | `#d3deec` |
| `--map-road-shadow` | `rgba(0, 0, 0, 0.78)` | `rgba(15, 23, 42, 0.15)` |
| `--map-iso-line` | `rgba(59, 130, 246, 0.16)` | `rgba(37, 99, 235, 0.10)` |
| `--map-iso-major` | `rgba(0, 229, 255, 0.13)` | `rgba(3, 105, 161, 0.12)` |
| `--map-backdrop` | `rgba(0, 0, 0, 0.64)` | `rgba(15, 23, 42, 0.38)` |

### motion budget & reduced motion

| class | keyframe | duration | role |
| :--- | :--- | :--- | :--- |
| `.floor-pulse` | `floorPulse` (`0.68 -> 1 -> 0.82`) | `968 ms` (~124 BPM) | lit facade tiers (`box >= 2`) & `ready` strip |
| `.traffic-a` | `trafficRunA` (`stroke-dashoffset: 140 -> 0`) | `1.4 s` linear | left lane light-cycle traffic & side-rail beam |
| `.traffic-b` | `trafficRunB` (`stroke-dashoffset: 168 -> 0`) | `1.65 s` linear | right lane staggered light-cycle traffic |
| `.barrier-flow` | `barrierScroll` (`stroke-dashoffset: -24`) | `1.15 s` linear | amber blocking highway warning lanes |
| `.beacon-float` | `beaconFloat` (`translateY(0 -> -3px)`) | `1.45 s` ease-in-out | vertical holographic rooftop beams |
| `.due-radar` | `dueRadar` (`scale(1 -> 1.03)`) | `1.45 s` ease-in-out | pulsing radar frame on `due` rooftop |
| `.street-pulse` | `streetPulse` (`opacity: 0.18 -> 0.42`) | `1.93 s` ease-in-out | street glow pool under `ready` & `due` towers |

Under `@media (prefers-reduced-motion: reduce)`, force `animation: none !important; transform: none !important;` on all classes above and switch programmatic viewport scrolls from `behavior: 'smooth'` to `behavior: 'auto'`.

---

## 3. colorblind-safe state grammar

Every state pairs color with at least two non-color cues (extrusion height, stroke dash pattern, shape/brackets/radar frame, glyph, and animation).

### tower states (9)

| state | condition | color token | border / stroke style | extrusion / silhouette | glyph & badge | animation (dark) | grayscale distinguishability |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `mastered` | completed, unlocked, min taught box `>= 5`, not due | `--good` | solid `2.2 px` + inner double rim | `30 px` tallest facade, 5 lit window rows, 5 filled pips | `◆ 5/5` | `floor-pulse` (all 5 rows) | tallest building, double border, `◆`, 5/5 solid pips |
| `solid` | completed, unlocked, min taught box `2–4`, not due | `--good` | solid `1.5 px` | `18 / 22 / 26 px` scaled by box, 2–4 lit window rows | `✓ N/5` | `floor-pulse` | mid-rise height, `✓`, filled pip count |
| `due` | completed, unlocked, any taught concept has `dueAt <= nowIso` | `--good` | solid `2.2 px` + outer radar ring | box height (`15–30 px`), vertical skyline beam | `● due` | `due-radar`, `beacon-float`, `street-pulse` | outer pulsing chamfered ring + spotlight beam + `●` |
| `consolidating` | completed, unlocked, min taught box `=== 1`, not due yet | `--warn` | dashed `6 3`, `1.5 px` | `15 px` low substation, 1 window row, 1 filled pip | `◷ 4am` | static (optional `✓ drilled` chip) | dashed border, low height, 1 pip, `◷` |
| `ready` | uncompleted, unlocked, `hearts > 0` | `--neon-magenta` / `--good` | solid `2.2 px` + corner lock-on brackets | `16 px` rising plinth, foundation strip + spotlight beam | `▶ run` | `floor-pulse`, `beacon-float`, `street-pulse` | 4 corner target brackets + `▶` + tall vertical beam |
| `zeroHearts` | uncompleted, unlocked, `hearts === 0` | `--bad` | dashed `6 3`, `1.5 px` | `16 px` dim plinth, static foundation strip | `× 0♥` | static | dashed outline + `× 0♥` + static low contrast |
| `locked` | uncompleted, prereq below box 2 | `--border` | dotted `3 3`, `1.5 px` | `10 px` flat dark foundation plinth, 0 pips | `! locked` | static | shortest plinth, dotted outline, `! locked` |
| `relocked` | completed earlier, prereq currently `< box 2` (e.g. lapsed) | `--warn` | dashed `6 3`, `1.5 px` | `Math.max(15, boxHeight)` with warning border | `! box N/5` | static | dashed outline + `!` warning prefix + height preserved |
| `upcoming` | unit listed in `upcomingUnits` (not yet authored) | `--border` / `--muted` | dashed `5 4`, `1.3 px` | `11 px` dimmed horizon district block (`312×72`) | `sector 0N // upcoming` | static | muted wide blueprint block, dashed outline, lesson count |

**Multi-concept lesson aggregation rule:** For lessons with `lesson.teaches.length > 1`, derive the tower summary from all taught concepts:
- `box = Math.min(...taughtBoxes)`
- `isDueNow = taught.some((c) => c.isDueNow)`
- `drilledToday = taught.some((c) => c.practicedToday)`
- `earliestDueAt = min(taught.dueAt)` (if any concept has been started)
- If a lesson is completed, unlocked, and `isDueNow` is true, `due` takes priority over `solid`/`mastered`/`consolidating`.
- The slide-up Node Inspector Sheet displays each individual taught concept row with its own box and due label.

### road / edge states (5)

| road state | condition | color token | geometry & stroke | animated overlay |
| :--- | :--- | :--- | :--- | :--- |
| `energized` | upstream lesson `box >= 2` | `--good` | solid `±13 px` curbs, solid `±6 px` twin trace lanes, dashed `0 px` center divider, cyan terminal pads | `traffic-a` (`1.4 s`) & `traffic-b` (`1.65 s`) light-cycle dashes |
| `blocking` | upstream lesson `box === 1` | `--warn` | dashed `±13 px` curbs, dashed `±6 px` warning lanes, dashed `0 px` center divider, amber terminal pads, chamfered `! box 2` toll gate | `barrier-flow` (`1.15 s`) scrolling dashes |
| `unstarted` | upstream lesson `box === 0` | `--border` | solid dim `±13 px` curbs, dashed `±6 px` lanes, dim center divider, muted terminal pads | static |
| `side-rail at rest` | skip-row or cross-unit edge not currently inspected | `--border-subtle` | collapsed into perimeter guide rail (`x = 8` or `352`); target tower shows `+N ↗` violet chip | static |
| `side-rail active` | either endpoint is currently inspected in `map-node-sheet` | `--neon-violet` | `9 px` road-deck backing + `3 px` dashed violet beam routed along perimeter rail with chamfered `6 px` corners | `traffic-a` light-cycle tracer |

---

## 4. map-first home screen layout & protected test compatibility

Inside `<main className="screen screen-with-nav home-map-screen" data-testid="home-screen">`, Home becomes a fixed-height flex column (`height: 100%; overflow: hidden`) so the document itself never scrolls (`document.documentElement.scrollHeight <= window.innerHeight`) and `bottom-nav` remains pinned flush to `--app-height`:

1. **Compact Top HUD (`flex-shrink: 0`):**
   - Header row: `ready to drum` (`h1`) + `v<WHATS_NEW.appVersion>` badge.
   - Compact stats bar (`aria-label="practice stats"`):
     - hearts (`♥ ${progress.hearts}` / `× 0`),
     - total XP (`${progress.xp}`),
     - daily goal (`data-testid="home-daily-goal"` preserving exact copy `✓ ${dailyGoal.earnedXp}/${dailyGoal.goalXp} xp` when reached or `xp (${dailyGoal.earnedXp}/${dailyGoal.goalXp})` when not reached),
     - streak days (`${progress.streakDays}d`).
   - Optional compact banners when active (each interactive button `min-height: 48 px`):
     - unread What's New link (`hasUnreadWhatsNew`),
     - weekly backup nudge (`data-testid="home-backup-nudge"` with `home-backup-export-btn` and `home-backup-dismiss-btn`).
   - Slim Reviews Strip (`data-testid="home-reviews-card"`, `aria-label="reviews"`):
     - left block: `reviews due (${dueReviewCount})` + status line/badge (`● ready` when due, `◷ ${formatReviewDueLabel(...)}` preserving `tomorrow 4:00 am` when consolidating or next upcoming review).
     - right CTA (`min-height: 48 px`):
       - render `data-testid="start-review-cta"` (`start reviews (${dueReviewCount})`) when `dueReviewCount > 0` (omitted when `0`);
       - render `data-testid="start-practice-cta"` when `dueReviewCount === 0 && canPractice`, keeping exact copy containing `earn ♥` when `progress.hearts === 0`, `◇ practice weak spots` when `blockingWaitingPrereqs.length > 0`, else `◇ extra practice`.
2. **Sticky Sector Jump Strip (`flex-shrink: 0`, `data-testid="map-sector-strip"`):**
   - Equal-width grid of buttons (`data-testid="map-sector-jump-<unitId>"`, `min-height: 48 px`), labeled `01`, `02`, …, `0N` (plus `●` when a live sector has `dueCount > 0`).
   - Live sectors styled with `--good` accent; upcoming sectors styled muted dashed. Tapping scrolls `course-map-viewport` to that sector header `y`.
3. **Scrollable 2.5D Synth-City Viewport (`flex: 1; min-height: 180px; overflow-y: auto; overflow-x: hidden; position: relative`, `data-testid="course-map-viewport"`):**
   - Renders the SVG city (`aria-hidden="true"`) underneath a synchronized overlay container of real accessible `<button type="button" data-testid="map-node-<lessonId>">` hit targets positioned with percentage coordinates derived from `viewBox` (`min-height: 48 px`, native keyboard focus outline, descriptive `aria-label` containing title, status, box, and due timing).
   - **Auto-center:** On initial hydrated mount (and whenever `focusLessonId` changes after completing a lesson or review), scroll the viewport so the `focusLessonId` tower sits near vertical center.
   - **Floating recenter pill:** When the `focusLessonId` tower leaves the viewport bounds, show sticky `data-testid="map-recenter-btn"` (`◎ active`, `min-height: 48 px`); tapping scrolls back to `focusLessonId` (smooth or instant under reduced motion).
4. **Pinned Thumb-Zone Bottom Dock (`flex-shrink: 0`, `data-testid="home-lesson-dock"`):**
   - Always reflects `selectHomeLesson(primaryCourse, progress, nowIso)` regardless of which map tower is currently inspected.
   - Header line: recommended lesson title + compact status pill (`▶ ready` / `! locked` / `× 0♥` / `✓ completed`).
   - When `!homeSelection.unlocked && missingPrereqs.length > 0`: render compact `data-testid="home-prereq-list"` chips preserving `prereq.title.toLowerCase()`, `box ${prereq.box}/${prereq.requiredBox}`, `● due now` / `◷ ${formatReviewDueLabel(...)}` / `○ lesson not started`, and `✓ drilled today` when `practicedToday`.
   - When `!homeSelection.unlocked`: render `data-testid="home-lock-reason"` preserving the blocking `conceptTitle`.
   - When `homeSelection.unlocked && homeSelection.blockedByZeroHearts`: render status message containing `0 hearts left`.
   - Primary button: `data-testid="start-lesson-cta"` (`min-height: 48 px`, `y >= viewportHeight * 0.5`, flush above `bottom-nav`).
5. **Untouched 4-Tab Bottom Navigation (`data-testid="bottom-nav"`):**
   - Keep `nav-home`, `nav-sandbox`, `nav-whats-new`, and `nav-settings` completely unchanged.

### protected smoke & e2e regression checklist

| suite | required invariants preserved on Home |
| :--- | :--- |
| `tests/smoke/phase0.spec.ts` | `home-screen` visible on `/` and `/#/`; `scrollWidth <= innerWidth` on `360×800` & `411×816`; every visible `button[data-testid]` has `height >= 47.5 px`; `start-lesson-cta` visible in lower half (`box.y >= viewportHeight * 0.5`); `nav-whats-new` clickable |
| `tests/e2e/viewport-and-nav.spec.ts` | `document.documentElement.scrollHeight <= window.innerHeight`; `bottom-nav` flush within `1 px` at bottom across `411×816` & `411×740` resize; 4 nav buttons `>= 47.5 px`; `start-lesson-cta` bottom `<= bottom-nav` top |
| `tests/e2e/learning-engine-and-backup.spec.ts` | `home-reviews-card` shows `reviews due (0)`/`(1)`; `start-review-cta` enabled when due; `start-lesson-cta` disabled at 0 hearts; `home-screen` contains `0 hearts left`, `xp (0/30)`, total XP value; `home-daily-goal` contains `15/30`; `home-backup-nudge`, `home-backup-export-btn`, `home-backup-dismiss-btn` work |
| `tests/e2e/review-rollover-and-practice.spec.ts` | `home-reviews-card` contains `reviews due (0)` and `tomorrow 4:00 am` when consolidating; `start-review-cta` count `0` when none due; `start-practice-cta` enabled and contains `earn ♥` at 0 hearts; `home-prereq-list` contains `conceptTitle`, `box 1/2`, `due now`, and `drilled today`; `home-lock-reason` contains `conceptTitle` |

Note on `min-height`: overlay map node buttons (`map-node-<lessonId>`) and Sector Jump buttons (`map-sector-jump-<unitId>`) carry `data-testid` attributes and must therefore render with `>= 48 px` height. Even the smallest `locked` tower (`h = 56, ext = 10` -> `66 px` tall) comfortably exceeds `48 px` at `360 px` width (`viewBox` scale `1.0`).

---

## 5. deterministic 2.5d dag layout & parallel-bus routing (`src/engine/courseMap.ts`)

Create a pure module with zero React/DOM dependencies exporting `buildCourseMapModel` and `buildParallelBusPath`.

### core types

```ts
export type MapTowerState =
  | 'mastered'
  | 'solid'
  | 'due'
  | 'consolidating'
  | 'ready'
  | 'zeroHearts'
  | 'locked'
  | 'relocked';

export type MapLane = 'single' | 'left' | 'right';
export type MapEdgeKind = 'local' | 'side-rail';
export type MapEdgeStatus = 'energized' | 'blocking' | 'unstarted';

export interface MapConceptDetail {
  conceptId: string;
  title: string;
  box: number;
  requiredBox: number;
  dueAt?: string;
  isDueNow: boolean;
  practicedToday: boolean;
}

export interface MapTowerNode {
  lessonId: string;
  unitId: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  lane: MapLane;
  row: number;
  l: number;
  t: number;
  w: number;
  h: number;
  ext: number;
  cx: number;
  cy: number;
  state: MapTowerState;
  box: number;
  completed: boolean;
  unlocked: boolean;
  isDueNow: boolean;
  drilledToday: boolean;
  earliestDueAt?: string;
  dueLabel: string;
  taughtConcepts: MapConceptDetail[];
  prereqLessonIds: string[];
  unlockLessonIds: string[];
  hiddenSideRailCount: number;
  sideRailSide: 'left' | 'right';
}

export interface MapEdge {
  id: string;
  fromLessonId: string;
  toLessonId: string;
  kind: MapEdgeKind;
  status: MapEdgeStatus;
  side: 'left' | 'right';
  centerPath?: string;
  curbLeftPath?: string;
  curbRightPath?: string;
  laneLeftPath?: string;
  laneRightPath?: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface MapSectorHeader {
  unitId: string;
  sectorNumber: number; // 1-based
  title: string;
  completedCount: number;
  totalCount: number;
  dueCount: number;
  y: number;
  h: number;
  ext: number;
}

export interface MapUpcomingSector {
  unitId: string;
  sectorNumber: number;
  title: string;
  summary: string;
  lessonCount: number;
  y: number;
  h: number;
  ext: number;
}

export interface MapSubBlock {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  h: number;
}

export interface CourseMapModel {
  viewBoxWidth: 360;
  viewBoxHeight: number;
  focusLessonId: string;
  sectors: MapSectorHeader[];
  upcomingSectors: MapUpcomingSector[];
  nodes: MapTowerNode[];
  edges: MapEdge[];
  subBlocks: MapSubBlock[];
  upcomingDividerY?: number;
}
```

### deterministic layout algorithm

1. **Concept-to-lesson index:** Map each `conceptId` to the lesson whose `teaches` declares it (`conceptToLesson`). Resolve each lesson's `uses` into deduplicated `prereqLessonIds` and inverse `unlockLessonIds`.
2. **State & extrusion derivation:**
   - Compute `unlocked` via `isLessonUnlocked` and `completed` from `progress.lessons[lessonId]`.
   - Aggregate `taughtConcepts` across `lesson.teaches` (`box`, `dueAt`, `isDueNow` via `dueAt <= nowIso`, `practicedToday` via `toStudyDateString`).
   - Derive `MapTowerState` using the priority table in Section 3 and compute `ext` (`10 / 15 / 16 / 18 / 22 / 26 / 30 px`).
   - Set `focusLessonId = selectHomeLesson(course, progress, nowIso)?.lesson.id ?? firstLessonId`.
3. **Topological row assignment per live unit:**
   - Order lessons strictly within each unit using longest-path depth from intra-unit `prereqLessonIds`: `depth(n) = prereqsInUnit.length === 0 ? 0 : 1 + max(depth(p))`.
   - Tie-break nodes at the same depth by their declared index in `unit.lessonIds`.
   - Chunk any depth bucket with `> 2` nodes into consecutive rows of max 2 so tower width never drops below `152 px` (`left` / `right`).
   - A 1-node row uses `lane: 'single'` (`l = 24, w = 312, h = 56`). A 2-node row uses `lane: 'left'` (`l = 20, w = 152, h = 62`) and `lane: 'right'` (`l = 188, w = 152, h = 62`).
4. **Vertical stacking & recessed plaza blocks:**
   - Start `cursorY = 14`. For each live unit:
     - Place `MapSectorHeader` at `y = cursorY, h = 44, ext = 10`; advance `cursorY += 44 + 10 + 20`.
     - For each row in the unit: set row `t = cursorY`; compute `rowMaxBottom = max(n.t + n.h + n.ext)`.
     - Gap to next row: `68 px` for single-to-single straight connections, `76 px` when either row is dual-lane (guarantees true `45°` diagonal bends with `>= 12 px` vertical lead-ins).
     - Deterministically insert low-contrast `MapSubBlock` plazas inside empty left/right margins (`x ≈ 46` / `314`) on single-to-single gaps and centered (`x = 180`) inside split/merge gaps.
     - Add `28 px` breathing margin after the final row of each unit before the next live sector header or the upcoming-units divider.
   - If `course.upcomingUnits.length > 0`:
     - Set `upcomingDividerY = cursorY + 12`, advance `cursorY += 44`.
     - Stack each `MapUpcomingSector` at `h = 72, ext = 11` with `19 px` vertical gap between horizon blocks.
   - `viewBoxHeight = cursorY + 32`.
5. **Edge classification (`local` vs `side-rail`):**
   - `kind = 'local'` when `from.unitId === to.unitId && to.row - from.row === 1`, OR across immediately adjacent live units when `from` is on the final row of unit `i` and `to` is on row `0` of unit `i + 1`.
   - Every other edge (intra-unit skip-row such as `u1-backbeat-gravity -> u1-tempo-feel-framing`, or cross-unit skip-district edge) is `kind = 'side-rail'`.
   - Side assignment: assign `right` (`x = 352`) if either endpoint is in `lane: 'right'` or by alternating left (`x = 8`) / right (`x = 352`) deterministically across skip edges to keep rails balanced.
   - Increment `hiddenSideRailCount` on both `from` and `to` endpoints for every `side-rail` edge.

---

## 6. slide-up node inspector sheet (`src/app/NodeInspectorSheet.tsx`)

### modal & highlighting contract

- Container: `data-testid="map-node-sheet"`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby="map-node-sheet-title"`.
- Dismiss controls: backdrop tap, `× close` button (`data-testid="map-node-sheet-close"`, `min-height: 48 px`), and `Escape` key. Closing restores keyboard focus to the triggering `map-node-<lessonId>` button.
- Map spotlight while sheet is open: non-connected towers and non-connected `local` roads dim to `opacity: 0.28`; connected upstream/downstream towers and `local` buses stay `1.0`; any `side-rail` edges attached to the inspected tower ignite in `--neon-violet` with the `traffic-a` tracer.

### spoiler-free content

- Lesson title + state pill (`◆ box 5/5 · in 35 days`, `✓ box N/5 · ...`, `● due now · box N/5`, `◷ box 1/5 · tomorrow 4:00 am`, `▶ unlocked · N min`, `× 0 hearts · N min`, `! locked · N min`, `! prereq needed · box N/5`), plus optional `✓ drilled today` pill.
- Spoiler-free `lesson.summary.toLowerCase()`.
- Per-concept mastery breakdown list when `lesson.teaches.length > 1`.
- Tappable prerequisite jump chips (`data-testid="map-prereq-jump-<prereqLessonId>"`, `min-height: 48 px`) showing `✓` or `!`, concept title, and `box X/2`; tapping inspects the prerequisite's teaching tower and scrolls the map viewport to it.

### contextual action matrix (7 states, all buttons `>= 48 px`)

| tower state | helper note | primary action & route | secondary action & route |
| :--- | :--- | :--- | :--- |
| `ready` | — | `▶ start lesson (${minutes} min)` → `#/lesson/${lessonId}` | — |
| `zeroHearts` | `× 0 hearts left — clear a review or practice drill to earn ♥ back.` | `● review to earn ♥` → `#/review` (if `dueCount > 0`) else `◇ practice to earn ♥` → `#/practice` | — |
| `due` | — | `● review this concept` → `#/review?concepts=${dueConceptIds.join(',')}` | `↺ replay lesson` → `#/lesson/${lessonId}` |
| `consolidating` | `replaying before 4:00 am won't advance box 1 — use practice to stay sharp.` | `◇ drill weak spot` → `#/practice?concepts=${taughtConceptIds.join(',')}` | `↺ replay lesson` → `#/lesson/${lessonId}` |
| `solid` / `mastered` | — | `◇ extra practice` → `#/practice?concepts=${taughtConceptIds.join(',')}` | `↺ replay lesson` → `#/lesson/${lessonId}` |
| `locked` | shows waiting vs unstarted prereq jump chips | `◇ practice blocking weak spots` → `#/practice?concepts=${waitingBlockerIds.join(',')}` (if any box-1 blocker), else disabled `! reach box 2 in prerequisites first` | — |
| `relocked` | `prerequisite dropped below box 2 — review or drill blockers to re-energize.` | `● review blocking concept` → `#/review?concepts=${dueBlockerIds.join(',')}` (if due) else `◇ practice blocking weak spots` → `#/practice?concepts=${blockerIds.join(',')}` | `↺ replay lesson` → `#/lesson/${lessonId}` |

---

## 7. contract, compiler, router, engine & ui plan

| file | change |
| :--- | :--- |
| `src/contract/curriculum.ts` | Add `UpcomingUnitDefinitionSchema` (`id: UnitIdSchema`, `title: z.string().min(1)`, `summary: z.string().min(1)`, `lessonCount: z.number().int().min(1).max(20)`). Add `upcomingUnits: z.array(UpcomingUnitDefinitionSchema).default([])` to `CourseYamlSchema` and `CompiledCourseSchema`. Export `UpcomingUnitDefinition`. (`src/contract/index.ts` already re-exports `./curriculum.ts`.) |
| `scripts/compile-curriculum.ts` | Reject duplicate IDs within `course.upcomingUnits` and any `upcomingUnits[*].id` colliding with a live `course.units[*].id`. Emit `upcomingUnits` on each compiled course in `src/generated/course.json`. |
| `curricula/drum-sequencing/course.yaml` | Add Units 2–5 under `upcomingUnits` using exact IDs, titles, spoiler-free focus summaries from `blueprint.md` Section 5, and lesson counts (`5, 4, 4, 3`): `unit-2-syncopation-pocket` (`syncopation, dynamics & pocket`), `unit-3-phrasing-fills` (`2-bar phrasing, variations & fills`), `unit-4-boom-bap-breakbeat` (`applied lenses: boom-bap, punk & breakbeats`), `unit-5-latin-live-remix` (`applied lenses: latin grooves & live transfer`). |
| `scripts/workflows/author-unit.py` | Inline kaizen: when promoting a newly authored unit into `course.yaml` `units`, automatically remove any matching entry from `upcomingUnits`. |
| `src/app/router.ts` | Extend `AppRoute` `review` variant to `{ name: 'review'; conceptIds?: string[] }`. Extract shared `parseConceptIdsQuery(rawQuery)` using `CONCEPT_SLUG_RE`, and emit `#/review?concepts=...` in `routeToHash`. |
| `src/engine/reviews.ts` | Add `conceptIds?: string[]` to `CreateReviewSessionOptions`. Inside `createReviewSession`, compute `dueIds = getDueConceptIds(progress, course, nowIso)` first, then intersect strictly with `options.conceptIds` when provided (hard invariant: non-due or unknown concepts are never included and cannot be promoted early via crafted URL). Set `targetConceptIds` on the session when filtered. |
| `src/app/ReviewScreen.tsx` | Confirm empty-session copy when scoped `#/review?concepts=<id>` has 0 currently due items (already reviewed or not due yet) renders a clear lowercase message and `back home` button. |
| `src/engine/courseMap.ts` (new) & `src/engine/index.ts` | Implement and re-export `buildCourseMapModel`, `buildParallelBusPath`, and all map model types. |
| `src/app/CourseMapView.tsx` (new) | Render sticky `SectorJumpStrip`, scrollable 2.5D synth-city SVG (`aria-hidden="true"`), synchronized `<button data-testid="map-node-<lessonId>">` overlay, auto-center scroll effect, and `◎ active` recenter button. |
| `src/app/NodeInspectorSheet.tsx` (new) | Slide-up dialog implementing the Section 6 contract and 7-state action matrix. |
| `src/app/App.tsx` | Pass `route.conceptIds` into `routeKey` (`review:${ids.join(',')}`) and `createReviewSession`. Replace the single-card Home body with the fixed-viewport Map-first Home layout (`HUD` + `SectorJumpStrip` + `CourseMapView` + `homeDock` + `NodeInspectorSheet`). |
| `src/app/styles.css` | Add dark/light `--map-*` tokens, `.home-map-screen` flex layout, 2.5D animation keyframes, reduced-motion overrides, accessible focus rings, overlay hit-target positioning, and Node Inspector Sheet styling. |
| `changes/<slug>.yaml` | Add required spoiler-free changelog entry (`date`, UTC `timestamp`, lowercase `summary`, `feedbackIds`, `placeholders`). |

---

## 8. verification plan

### static & compile gates

- `npm run check` (`check:allowlist`, `compile-curriculum`, `compile-changes`, `compile-roadmap`, `typecheck`, `test`) passes cleanly.
- `npm run build` succeeds with zero TypeScript or bundler errors.

### unit tests (`tests/unit/`)

- `tests/unit/course-map.test.ts` (new):
  - topological row assignment and max-2-column wrapping;
  - multi-concept `min(box)`, `isDueNow`, and `drilledToday` aggregation;
  - `relocked` state for a completed lesson whose prereq dropped below box 2;
  - `local` vs `side-rail` edge classification and `hiddenSideRailCount` accuracy;
  - `buildParallelBusPath` perpendicular miter math (`tan(22.5°)`) and `>= 12 px` vertical lead-in clamping;
  - `upcomingUnits` horizon stacking and `focusLessonId` selection.
- `tests/unit/schedule-and-practice.test.ts` & `tests/unit/learning-engine.test.ts` (extend):
  - scoped `createReviewSession({ conceptIds })` includes only currently due requested concepts, ignores non-due/unknown IDs (cannot promote box 1 early), and preserves full batch behavior when omitted.
- `tests/unit/router.test.ts` (new, or extend app test coverage in `tests/unit/backup-and-app.test.ts`):
  - round-trip parsing/formatting of `#/review` and `#/review?concepts=foo,bar`, filtering invalid slugs.
- `tests/unit/compile-curriculum.test.ts` (extend):
  - accepts valid `upcomingUnits`, rejects duplicate IDs within `upcomingUnits`, rejects `upcomingUnits` ID colliding with live `units`.

### playwright e2e & protected smoke tests

- Existing suites must pass unchanged across `411×816`, `360×800`, and `411×740` resize:
  - `tests/smoke/phase0.spec.ts`
  - `tests/e2e/viewport-and-nav.spec.ts`
  - `tests/e2e/learning-engine-and-backup.spec.ts`
  - `tests/e2e/review-rollover-and-practice.spec.ts`
- `tests/e2e/lesson-map.spec.ts` (new):
  - verifies 2.5D city rendering across `active`, consolidating-`locked`, and `0 hearts` states;
  - verifies zero horizontal/vertical document overflow and `>= 48 px` height on every visible `button[data-testid]`;
  - taps towers to open `map-node-sheet`, confirms dim spotlight + violet perimeter side-rail activation on `u1-tempo-feel-framing`, tests `Escape`/backdrop close with focus restore;
  - taps prerequisite jump chip and verifies inspector switches + viewport scrolls;
  - verifies single-concept `#/review?concepts=<id>` launches only the due concept and `#/practice?concepts=<id>` launches targeted practice;
  - verifies Sector Jump Strip navigation and floating `◎ active` recenter button;
  - verifies both `dark` and `light` themes plus `prefers-reduced-motion: reduce`.

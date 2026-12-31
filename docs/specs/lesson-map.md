# lesson map / course trajectory design spec

Status: **shipped (Stage 2 full-bleed overlay: Option C + Option A collapsible sector pill)**
Target app: `learn-hub` portrait OLED WebAPK (`411×816` Pixel 11 Pro standalone, `360×800` narrow, `411×740` short resize)
Visual reference: `public/prototypes/home-map-overlay/` (`option-c.html` + `option-a.html` sector pill selector; symmetric 3-facet 2.5D skyscrapers + `26 px` multi-lane `45°` PCB circuit-bus expressway roads)

> Spoiler policy: this spec references only public unit/lesson/concept titles and one-line summaries from `curricula/drum-sequencing/course.yaml` and Section 5 of `curricula/drum-sequencing/blueprint.md`. Do not add lesson answers, target drum step patterns, or solution strings.

---

## 1. purpose, signed-off decisions & non-goals

### purpose

Replace the single-lesson card on Home (`#/`) with a full-bleed, map-first **2.5D Cyberpunk Synth-City** Lesson Map / Course Trajectory view (`Tron: Legacy × ReBoot` aesthetic). The view gives immediate portrait-screen awareness of:

- where the learner is right now in the course,
- which branching prerequisite paths unlock upcoming lessons,
- Track 1 Leitner mastery states (`box 0–5`, `due now`, consolidating until `4:00 am`, `drilled today`, and `#/practice` weak-spot drills), and
- future planned blueprint units ahead without cluttering the map with unplayable stubs.

### signed-off ux decisions

1. **Spatial metaphor — Neon Grid Circuit (2.5D Cyberpunk Synth-City):** Symmetric 3-facet chamfered extruded skyscrapers connected by `26 px` wide multi-lane `45°` PCB circuit-bus expressway roads over a 2:1 pixel-isometric diamond street grid.
2. **Navigation integration — Full-bleed map-first Home screen (`#/`):** The map fills the entire viewport above the untouched **4-tab bottom nav** (`home`, `sandbox`, `what's new`, `settings`), with telemetry, reviews, sector navigation, and lesson CTA floating cleanly as frosted glass overlays.
3. **Future units (Units 2–5) — Horizon district blocks:** Unauthored units appear as dimmed unit-level horizon blocks driven by `upcomingUnits` in `course.yaml`, flipping automatically to live districts once authored in `units`.
4. **Node tap interaction — Non-occluding Two-Stage Peek Bar (`map-node-sheet`):** Tapping any live tower opens NO dark backdrop scrim. Instead, it dims unrelated towers/roads, lights up connected upstream/downstream local buses plus outer violet perimeter side-rail beams, auto-pans the tapped tower into the clear upper window (`~35%` from top), and swaps the resting bottom dock into a slim `aria-modal="false"` Peek Bar (`details ▴` expands summary, multi-concept rows, helper notes, tappable prerequisite jump chips, and `↺ replay lesson`). Empty city-floor tap, `Escape`, or `×` dismisses and restores focus; tapping another tower chains focus directly.
5. **Per-node review & practice actions:** `● due now` towers launch single-concept due review via `#/review?concepts=<conceptId>`; consolidating/solid/mastered towers offer `#/practice?concepts=<conceptId>` plus `↺ replay lesson`; the top-right corner pill runs the full batch review queue (`#/review`) or targeted weak-spot practice (`#/practice`).
6. **Scaling across 5 units / 22 lessons:** Continuous vertical scrolling metropolis extended behind top/bottom vignettes + floating Option A collapsible **`sec 01 ▾`** pill in the bottom-left thumb zone (expands `01–0N` drawer only on tap, tracks active sector on scroll) + auto-center on the active frontier tower on load + floating `◎ active` recenter pill when scrolled away + glow-on-tap perimeter side-rails with `+N ↗` uplink badges for hidden skip-row or cross-unit edges.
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
| `--glass-bg` | `rgba(7, 11, 20, 0.74)` | `rgba(255, 255, 255, 0.82)` |
| `--glass-bg-strong` | `rgba(8, 13, 24, 0.92)` | `rgba(255, 255, 255, 0.95)` |
| `--glass-border` | `rgba(0, 229, 255, 0.28)` | `rgba(3, 105, 161, 0.34)` |
| `--glass-border-muted` | `rgba(148, 163, 184, 0.24)` | `rgba(100, 116, 139, 0.3)` |
| `--glass-shadow` | `0 10px 28px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(0, 229, 255, 0.08) inset` | `0 10px 24px rgba(15, 23, 42, 0.14), 0 1px 0 rgba(255, 255, 255, 0.9) inset` |
| `--vignette-top` | `linear-gradient(to bottom, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.34) 55%, rgba(0, 0, 0, 0) 100%)` | `linear-gradient(to bottom, rgba(248, 250, 252, 0.82) 0%, rgba(248, 250, 252, 0.35) 58%, rgba(248, 250, 252, 0) 100%)` |
| `--vignette-bottom` | `linear-gradient(to top, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.34) 58%, rgba(0, 0, 0, 0) 100%)` | `linear-gradient(to top, rgba(248, 250, 252, 0.88) 0%, rgba(248, 250, 252, 0.32) 60%, rgba(248, 250, 252, 0) 100%)` |
| `--map-ring-glow` | `drop-shadow(0 0 3px rgba(0, 229, 255, 0.7))` | `none` |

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

## 4. full-bleed overlay home screen layout & protected test compatibility

Inside `<main className="screen screen-with-nav home-map-screen" data-testid="home-screen">`, Home is a fixed-height flex column (`height: 100%; overflow: hidden`) with a screen-reader `h1` (`ready to drum`) and a full-bleed `.course-map-stage` occupying 100% of the height above `bottom-nav`, so the document itself never scrolls (`document.documentElement.scrollHeight <= window.innerHeight`) and `bottom-nav` remains pinned flush to `--app-height`:

1. **Full-Bleed 2.5D Synth-City Viewport (`data-testid="course-map-viewport"`):**
   - Extends the SVG city (`viewBox="0 -68 360 <totalHeight>"`, `aria-hidden="true"`) seamlessly behind top (`68 px`) and bottom (`126 px`) edge vignettes and frosted glass overlays.
   - Synchronized overlay container of real accessible `<button type="button" data-testid="map-node-<lessonId>">` hit targets positioned with percentage coordinates derived from the extended `viewBox` (`min-height: 48 px`, native keyboard focus outline, descriptive `aria-label`).
   - **Auto-center & auto-pan:** On initial hydrated mount (and whenever `focusLessonId` changes), scroll the `focusLessonId` tower to `~42%` viewport height. When tapping a tower to inspect, auto-pan it to `~35%` viewport height inside the unobstructed upper window clear of both top corner pills and the Peek Bar.
   - **Empty city-floor tap:** Dismisses any open stats popover, sector drawer, or Peek Bar.
2. **Top Floating Corner Pills (`Option C`, `pointer-events: none` wrapper with `pointer-events: auto` children):**
   - **Top-left telemetry pill (`data-testid="map-stats-pill"`, `min-height: 48 px`):** `28×28` circular daily-XP progress ring + `♥ N` (or `× 0`), `${progress.xp} xp`, `${progress.streakDays}d`, plus screen-reader `data-testid="home-daily-goal"` preserving `✓ ${earned}/${goal} xp` or `xp (${earned}/${goal})`. Tapping toggles `data-testid="map-stats-popover"` containing `ready to drum`, `v<WHATS_NEW.appVersion>`, daily goal/hearts/streak details, review status, and (when unread) a `>= 48 px` link button to What's New.
   - **Top-right reviews pill (`data-testid="home-reviews-card"`, `aria-label="reviews"`):** includes screen-reader `reviews due (${dueReviewCount})` and `formatReviewDueLabel(...)` status (preserving `tomorrow 4:00 am` when consolidating):
     - `data-testid="start-review-cta"` (`● N due`) when `dueReviewCount > 0`;
     - `data-testid="start-practice-cta"` (`◇ earn ♥` at 0 hearts, `◇ weak` when blocking box-1 prereqs wait, else `◇ drill`) when `dueReviewCount === 0 && canPractice`;
     - non-interactive `✓ 0 due` status badge otherwise.
   - **Optional weekly backup nudge (`data-testid="home-backup-nudge"`):** floats below the corner pills with `home-backup-export-btn` and `home-backup-dismiss-btn` (`>= 48×48 px`) when due.
3. **Bottom Thumb-Zone Overlay Stack (`.map-thumb-dock`, anchored `10 px` above `bottom-nav`):**
   - **Option A collapsible sector pill (`data-testid="map-sector-toggle"`, `min-height: 48 px`):** compact frosted pill (`sec 01 ▾`) tracking the active sector on scroll. Tapping expands the `01–0N` drawer (`data-testid="map-sector-strip"` with `data-testid="map-sector-jump-<unitId>"` buttons, `min-height: 48 px`, `●` when live sector has `dueCount > 0`, dashed muted for upcoming sectors). Jumping, tapping a tower, tapping empty city floor, or pressing `Escape` closes the drawer.
   - **Floating recenter pill (`data-testid="map-recenter-btn"`, `◎ active`, `min-height: 48 px`):** appears on the right of the thumb control row whenever the `focusLessonId` tower leaves the unobstructed viewport band; tapping scrolls back (smooth or instant under reduced motion).
   - **Compact Floating Lesson Dock (`data-testid="home-lesson-dock"`):** visible when no tower is inspected and always reflects `selectHomeLesson(primaryCourse, progress, nowIso)`:
     - Recommended lesson title + concise single-line status (`▶ ready · N min`, `✓ completed · replay anytime`, `data-testid="home-lock-reason"` preserving blocking `conceptTitle`, or `0 hearts left`).
     - When `!homeSelection.unlocked && missingPrereqs.length > 0`: compact scrollable `data-testid="home-prereq-list"` rows preserving `prereq.title.toLowerCase()`, `box ${prereq.box}/${prereq.requiredBox}`, `● due now` / `◷ ${formatReviewDueLabel(...)}` / `○ not started`, and `✓ drilled today` when `practicedToday`.
     - Right primary button: `data-testid="start-lesson-cta"` (`▶ start` / `↺ replay` / `! locked` / `× 0♥`, `min-height: 48 px`, `disabled={lessonBlocked}`, `y >= viewportHeight * 0.5`).
   - When a tower is inspected, the dock swaps cleanly into the non-occluding **Two-Stage Peek Bar** (Section 6).
4. **Untouched 4-Tab Bottom Navigation (`data-testid="bottom-nav"`):**
   - Keeps `nav-home`, `nav-sandbox`, `nav-whats-new`, and `nav-settings` completely unchanged (tapping already-active `nav-home` closes inspector/stats popover and recenters the map on `focusLessonId`).

### protected smoke & e2e regression checklist

| suite | required invariants preserved on Home |
| :--- | :--- |
| `tests/smoke/phase0.spec.ts` | `home-screen` visible on `/` and `/#/`; `scrollWidth <= innerWidth` on `360×800` & `411×816`; every visible `button[data-testid]` has `height >= 47.5 px`; `start-lesson-cta` visible in lower half (`box.y >= viewportHeight * 0.5`); `nav-whats-new` clickable |
| `tests/e2e/viewport-and-nav.spec.ts` | `document.documentElement.scrollHeight <= window.innerHeight`; `bottom-nav` flush within `1 px` at bottom across `411×816` & `411×740` resize; 4 nav buttons `>= 47.5 px`; `start-lesson-cta` bottom `<= bottom-nav` top |
| `tests/e2e/learning-engine-and-backup.spec.ts` | `home-reviews-card` shows `reviews due (0)`/`(1)`; `start-review-cta` enabled when due; `start-lesson-cta` disabled at 0 hearts; `home-screen` contains `0 hearts left`, `xp (0/30)`, total XP value; `home-daily-goal` contains `15/30`; `home-backup-nudge`, `home-backup-export-btn`, `home-backup-dismiss-btn` work |
| `tests/e2e/review-rollover-and-practice.spec.ts` | `home-reviews-card` contains `reviews due (0)` and `tomorrow 4:00 am` when consolidating; `start-review-cta` count `0` when none due; `start-practice-cta` enabled and contains `earn ♥` at 0 hearts; `home-prereq-list` contains `conceptTitle`, `box 1/2`, `due now`, and `drilled today`; `home-lock-reason` contains `conceptTitle` |

Note on `min-height`: overlay map node buttons (`map-node-<lessonId>`), the collapsible sector toggle (`map-sector-toggle`), expanded drawer jump buttons (`map-sector-jump-<unitId>`), corner pills (`map-stats-pill`, `start-review-cta`, `start-practice-cta`), Peek Bar controls, and `map-recenter-btn` all enforce `>= 48 px` touch target size. Even the smallest `locked` tower (`h = 56, ext = 10` -> `66 px` tall) comfortably exceeds `48 px` at `360 px` width.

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

## 6. non-occluding two-stage peek bar (`src/app/NodeInspectorSheet.tsx`)

### peek bar & spotlight contract

- Container: `data-testid="map-node-sheet"`, `role="dialog"`, `aria-modal="false"`, `aria-labelledby="map-node-sheet-title"`, docked inside `.map-thumb-dock` in place of `home-lesson-dock` with **zero dark backdrop scrim**.
- Auto-pan & spotlight while open: unrelated towers and non-connected `local` roads dim to `opacity: 0.24`, sector headers to `0.52`, upcoming divider to `0.4`, upcoming district blocks to `0.32`. Connected upstream/downstream towers and `local` buses stay `1.0`; attached `side-rail` edges ignite in `--neon-violet` with the `traffic-a` tracer; the inspected tower gains an outer `--neon-violet` rooftop halo and auto-pans to `~35%` viewport height clear of both top corner pills and the Peek Bar.
- Direct chaining & dismiss controls: tapping another tower switches the inspector directly; empty city-floor tap, `×` button (`data-testid="map-node-sheet-close"`, `min-height: 48 px`), and `Escape` key dismiss and restore keyboard focus (`preventScroll: true`) to the active `map-node-<lessonId>` button.

### two-stage spoiler-free content

- **Stage 1 (always shown on first tap):** lesson title, 5 compact Leitner micro-pips + state label (`◆ 5/5`, `✓ N/5`, `● due`, `◷ box 1/5`, `▶ unlocked`, `× 0♥`, `! locked`, `! prereq`), optional `✓ drilled` indicator, `details ▴` toggle (`data-testid="map-peek-details-toggle"`, `min-height: 48 px`), `×` close button, and full-width primary action button (`data-testid="map-sheet-primary-cta"`).
- **Stage 2 (`details ▴` drawer, `data-testid="map-peek-details"`, collapsed by default and reset on tower switch):** full state pill (`◆ box 5/5 · in 35 days`, etc.) + optional `✓ drilled today` badge, spoiler-free `lesson.summary.toLowerCase()`, per-concept mastery breakdown when `lesson.teaches.length > 1`, helper note, tappable prerequisite jump chips (`data-testid="map-prereq-jump-<prereqLessonId>"`, `min-height: 48 px`), and optional secondary CTA (`↺ replay lesson`).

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

## 7. contract, compiler, router, engine & ui modules

| file | role |
| :--- | :--- |
| `src/contract/curriculum.ts` | Defines `UpcomingUnitDefinitionSchema` and `upcomingUnits` on `CourseYamlSchema` and `CompiledCourseSchema`. |
| `scripts/compile-curriculum.ts` | Rejects duplicate IDs within `upcomingUnits` and collisions with live `units`; emits `upcomingUnits` in `src/generated/course.json`. |
| `curricula/drum-sequencing/course.yaml` | Lists unauthored future units under `upcomingUnits` with spoiler-free focus summaries and planned lesson counts. |
| `scripts/workflows/author-unit.py` | Removes matching `upcomingUnits` entry automatically when promoting a newly authored unit into `units`. |
| `src/app/router.ts` | Parses and formats `#/review?concepts=...` and `#/practice?concepts=...` using shared `CONCEPT_SLUG_RE`. |
| `src/engine/reviews.ts` | Scopes `createReviewSession({ conceptIds })` strictly to currently due concepts (non-due or unknown IDs never advance early). |
| `src/app/ReviewScreen.tsx` | Renders clear empty-session copy and `back home` CTA when scoped `#/review?concepts=<id>` has 0 currently due items. |
| `src/engine/courseMap.ts` & `src/engine/index.ts` | Exports `buildCourseMapModel`, `buildParallelBusPath`, and all map model types. |
| `src/app/CourseMapView.tsx` | Renders full-bleed 2.5D synth-city SVG extended behind top/bottom vignettes, synchronized hit targets, empty-floor dismiss, auto-center (`42%`), auto-pan on inspect (`35%`), collapsible thumb-zone `sec 01 ▾` selector pill + drawer, `◎ active` recenter pill, and overlay slots. |
| `src/app/NodeInspectorSheet.tsx` | Non-occluding `aria-modal="false"` Two-Stage Peek Bar implementing the Section 6 contract and 7-state action matrix. |
| `src/app/App.tsx` | Wires Option C floating corner telemetry/reviews pills (`map-stats-pill`, `map-stats-popover`, `home-reviews-card`), optional floating backup nudge, compact floating `home-lesson-dock`, and `NodeInspectorSheet` inside `CourseMapView` overlay slots; active `nav-home` tap closes overlays and recenters. |
| `src/app/LessonMapFixture.tsx` | Mounts `NodeInspectorSheet` via `CourseMapView` `bottomOverlay` slot for `#/dev/map`. |
| `src/app/styles.css` | Dark/light `--map-*`, `--glass-*`, and `--vignette-*` tokens, full-bleed overlay styling, 2.5D animation keyframes, reduced-motion overrides, and Two-Stage Peek Bar styling. |
| `changes/home-map-full-bleed-overlay.yaml` | Spoiler-free changelog entry linking `fb-myaj2k3s-b4bzqi`. |

---

## 8. verification plan

### static & compile gates

- `npm run check` (`check:allowlist`, `compile-curriculum`, `compile-changes`, `compile-roadmap`, `typecheck`, `test`) passes cleanly.
- `npm run build` succeeds with zero TypeScript or bundler errors and excludes `prototypes/` from `dist/sw.js`.

### unit tests (`tests/unit/`)

- `tests/unit/course-map.test.ts`: topological row assignment and max-2-column wrapping; multi-concept `min(box)`, `isDueNow`, and `drilledToday` aggregation; `relocked` height preservation; `local` vs `side-rail` edge classification; `buildParallelBusPath` miter math and vertical lead-in clamping; `upcomingUnits` stacking and `focusLessonId` selection.
- `tests/unit/schedule-and-practice.test.ts` & `tests/unit/learning-engine.test.ts`: scoped `createReviewSession({ conceptIds })` includes only currently due requested concepts.
- `tests/unit/backup-and-app.test.ts`: round-trip parsing/formatting of `#/review` and `#/review?concepts=foo,bar`.
- `tests/unit/compile-curriculum.test.ts`: accepts valid `upcomingUnits`, rejects duplicates and live-unit collisions.

### playwright e2e & protected smoke tests

- Existing suites must pass unchanged across `411×816`, `360×800`, and `411×740` resize:
  - `tests/smoke/phase0.spec.ts`
  - `tests/e2e/viewport-and-nav.spec.ts`
  - `tests/e2e/learning-engine-and-backup.spec.ts`
  - `tests/e2e/review-rollover-and-practice.spec.ts`
  - `tests/e2e/prototypes.spec.ts`
- `tests/e2e/lesson-map.spec.ts`:
  - verifies full-bleed viewport (`>= 78%` height), corner telemetry pill & stats popover, compact floating dock, and zero overflow / `>= 48 px` targets across `411×816`, `360×800`, and `411×740` resize;
  - verifies Option A collapsible `sec 01 ▾` sector pill opens `map-sector-strip`, jumps to Unit 5 horizon block, and reveals/uses `◎ active` recenter;
  - verifies non-occluding Two-Stage Peek Bar (`aria-modal="false"`, no dark backdrop scrim), auto-pan non-overlap against Peek Bar and top corner pills, violet side-rail ignition, Stage 2 `details ▴` expansion + prereq jump chip, `Escape` focus restore, direct tower-to-tower chaining, and empty city-floor dismiss;
  - verifies consolidating-locked blocking road, drilled chip, scoped `#/review?concepts=<id>`, scoped `#/practice?concepts=<id>`, zero hearts, reduced motion, light theme (`data-bloom-enabled="false"`), and `#/dev/map` gallery.

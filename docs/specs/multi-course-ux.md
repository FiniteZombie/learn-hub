# multi-course ux & neon-city theme system design spec

Status: **owner-approved (ready for Phase 2 implementation)**
Target app: `learn-hub` portrait OLED WebAPK (`411×816` Pixel 11 Pro standalone, `360×800` narrow, `411×740` short resize)
Visual references: [`public/prototypes/multi-course-ux/layout-final-candidate.html`](../../public/prototypes/multi-course-ux/layout-final-candidate.html) (full-bleed swipe-lanes, slim `29 px` IDE city split bar, right-edge sideways sector rail, locked `metro dag` drawer) and [`public/prototypes/multi-course-ux/theme-final-lineup.html`](../../public/prototypes/multi-course-ux/theme-final-lineup.html) (all 5 locked bespoke SVG city themes & colorblind-safe state strips)
Companion specs: [`docs/specs/music-curriculum-roadmap.md`](music-curriculum-roadmap.md), [`docs/specs/lesson-map.md`](lesson-map.md)

> Spoiler policy: this spec references only public course, unit, lesson, and concept titles from `docs/specs/music-curriculum-roadmap.md` and `docs/specs/lesson-map.md`. Never include lesson answers, target step patterns, or solution strings.

---

## 1. purpose, locked decisions & non-goals

### purpose

Scale `learn-hub`'s full-bleed 2.5D Lesson Map Home screen (`#/`) cleanly from 1 course (`drum-sequencing`) to **5 parallel music courses** (`drum-sequencing`, `keys-scales-and-ear`, `chords-and-progressions`, `melody-and-lead`, `loop-to-track-arrangement`) while:

- preserving **zero-tap daily boot** straight into the learner's active 2.5D city with 100% full-bleed portrait canvas,
- making **parallel switching** effortless with one-handed thumb ergonomics (horizontal swipe-lanes + slim thumb-zone IDE split bar),
- visualizing **strict Box >= 2 cross-course prerequisites** with 1-tap jumps to blocking sibling courses and a persistent return path,
- supporting **global interleaved vs. per-course due reviews** from the existing top-right review pill, and
- giving each of the 5 courses a **distinct architectural neon-city identity** (bespoke node silhouettes, roads, gates, and floor atmosphere) while keeping Leitner height encoding and colorblind-safe status semantics identical across every city.

### locked ux & visual decisions

1. **Spatial shell — Full-bleed horizontal swipe-lanes:** All courses live as parallel full-height vertical scrollable 2.5D city lanes inside an inner horizontal scroll-snap container (`scroll-snap-type: x mandatory; overflow-x: auto; overscroll-behavior-x: contain`). Swiping left/right glides smoothly between adjacent cities with zero top minimap bar stealing vertical canvas height.
2. **Bottom thumb-zone city switcher — Ultra-slim IDE 5-city split bar (`29 px` visual inside `48 px` tap pads):** Anchored tightly (`4–5 px` gap) above the resting floating lesson CTA dock. The active city segment expands (motif + lowercase short name + progress bar + due pip + `▴` drawer indicator); sibling cities compress into compact proportional segments (motif + progress bar + `●` due or `!` amber lock indicator). Tapping a sibling glides straight to that lane; tapping the active city toggles the **Metro DAG Drawer**.
3. **Sector navigation — Right-edge sideways vertical IDE scroll rail:** Replaces the bottom-left `sec 01 ▾` floating pill. A razor-thin (`22 px` visual glass track inside `48 px`-wide transparent tap hitboxes) vertical split rail hugs the right edge between top corner pills and the bottom thumb dock, rendering rotated lowercase sideways text (`• sec 01 · pulse` expanded vertically on the active scrolled sector; `02`–`05` compressed vertically below). Tracks scroll position live and smoothly jumps on tap.
4. **Cross-course transit overview — Locked `metro dag` drawer (no central hub):** Tapping the active city in the bottom split bar opens a non-occluding glass bottom sheet containing an **octilinear 45° 5-city transit DAG** (`drums` & `keys` upper → `melody` & `chords` middle → `arrange` lower) with zero central hub. Satisfied Box >= 2 inter-city links animate in `--good` cyan; blocked links render dashed `--warn` amber with tappable chamfered `! b2` toll barriers directly on the rails. Tapping any station glides to that city; tapping a `! b2` barrier jumps directly to the blocking prerequisite lesson.
5. **Cross-course gating & return ticket:** Gated Lesson 1 towers mount an in-map **Subway Arrival Platform** wired directly above their entry road plus Peek Bar cross-course jump chips (`→ jump to <city>: <lesson>`). Taking any cross-course jump glides to the target city, auto-pans/spotlights the blocking tower, and pins a slim thumb-zone **`↩ return to <city>: <lesson>`** return-ticket pill (`>= 48 px`) until the learner hops back or dismisses it.
6. **Reviews scope — Global interleaved default + per-course toggle:** The top-right review pill defaults to global interleaved due reviews (`● N due · all`). Tapping opens a compact frosted popover toggling between `all cities` (global interleaved Leitner queue) and `this city` (filtered to the active course), launching `#/review` (global) or `#/review?course=<courseId>` / `#/review?concepts=...` (per-course).
7. **Locked 5-city neon theme lineup:**
   - `drum-sequencing` (`drums`) → **`circuitry`** (unchanged baseline)
   - `keys-scales-and-ear` (`keys`) → **`jungle-canopy`** (synthwave night-jungle treehouses with glowing neon-magenta/cyan bromeliad rosettes, drooping palm fans, rim-lit magenta palm-trunk pilings, sparse laser-grid + purple mist floor, and twin parallel knobby tire-tread tracks)
   - `chords-and-progressions` (`chords`) → **`neon-zen-creek`** (swept-eave pagodas + serene single-channel meandering luminous garden creeks with dark cyan-rimmed oval stepping stones)
   - `melody-and-lead` (`melody`) → **`eurorack`** (3U modular synth faceplates with 4 screws, oscilloscope/bargraph facade meters, and draped catenary CV patch cords)
   - `loop-to-track-arrangement` (`arrange`) → **`vinyl-metro`** (scalloped turntable/tape-deck consoles with strobe ticks, VU stacks, and taut magnetic tape ribbons wrapping glowing chrome capstan rollers)

### non-goals & constraints

- **Zero new npm dependencies:** Pure deterministic TypeScript + SVG + CSS only (`.github/dependency-allowlist.json` stays untouched).
- **Zero protected-path edits:** `tests/smoke/**`, `playwright.config.ts`, `.github/**`, and `.github/CODEOWNERS` remain untouched.
- **Zero Web Audio on Home:** Ambient motion stays pure CSS/SVG and stops cleanly under `@media (prefers-reduced-motion: reduce)`.
- **Untouched 4-tab bottom nav:** `nav-home`, `nav-sandbox`, `nav-whats-new`, and `nav-settings` stay intact (`nav-home` tap while active closes open drawers/inspectors and recenters the active city on its frontier tower).
- **Single-course graceful scaling:** Until all 5 courses are authored, live courses render playable city lanes while unauthored roadmap courses can optionally appear as dimmed locked/upcoming stations in the Metro DAG and right-hand lanes (or scale cleanly from 1 → 2 → 4 → 5 courses without layout shifts).

---

## 2. spatial navigation & portrait shell architecture

Inside `<main className="screen screen-with-nav home-map-screen" data-testid="home-screen">`, the Home screen remains a fixed-height flex column (`height: 100%; overflow: hidden`) so `document.documentElement.scrollWidth <= window.innerWidth` and `document.documentElement.scrollHeight <= window.innerHeight` across `411×816`, `360×800`, and `411×740`.

### 2.1 horizontal vertical-lane track (`data-testid="multi-course-track"`)

- Renders one full-width (`flex: 0 0 100%; width: 100%; height: 100%`) vertical scrollable city lane per course inside a horizontal scroll-snap track (`display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none`).
- Each lane scrolls vertically (`overflow-y: auto; overscroll-behavior-y: contain; touch-action: pan-x pan-y`) through its own full-bleed `viewBox="0 -68 360 <totalHeight>"` themed SVG city map and synchronized accessible hit-target overlay.
- Horizontal swipe updates `activeCourseId` via scroll-snap settle (`scrollend` with debounced `scroll` fallback), syncs the bottom IDE split bar, right-edge sector rail, top telemetry/review pills, and floating lesson CTA dock, and persists `activeCourseId` in settings/state.
- Programmatic city switching uses `scrollTo({ left: laneIndex * track.clientWidth, behavior: reducedMotion ? 'auto' : 'smooth' })`.

### 2.2 ultra-slim bottom IDE city split bar (`data-testid="city-split-bar"`)

- Positioned inside `.map-thumb-dock` directly above the resting floating `home-lesson-dock` (`gap: 5px`), replacing the single-course bottom-left controls when no tower is inspected (collapses cleanly when `NodeInspectorSheet` is open).
- **Visual vs. tactile sizing contract (`360×800` and `411×816`):**
  - Outer flex row (`display: flex; align-items: flex-end; gap: 4px; pointer-events: none; margin-top: -19px`) allows each `<button>` (`pointer-events: auto; min-height: 48px; min-width: 48px; padding: 0; background: transparent; border: none; display: flex; align-items: flex-end`) to extend `19 px` of transparent tap area upward over the bottom edge vignette without overlapping the CTA dock below.
  - Inside each button sits `.city-seg-visual` (`height: 29 px; width: 100%; border-radius: 9px`), rendering the slim frosted glass strip.
  - **Active city segment (`flex: 1 1 auto`):** expands to fill remaining width (`~130 px` at `360 px` viewport, `~181 px` at `411 px`), displaying city motif glyph, lowercase short name (`drums`, `keys`, `chords`, `melody`, `arrange`), hairline bottom progress bar, optional due count (`●1`), and `▴` (or `▾` when Metro DAG drawer is open) toggle indicator. Tapping toggles `metro-dag-drawer`.
  - **Compressed sibling segments (`flex: 0 0 48px`):** displays centered city motif glyph, compact `●` due pip (cyan) or `!` lock pip (amber dashed border when locked), and hairline progress fill. Tapping glides smoothly to that city lane.

### 2.3 right-edge sideways vertical IDE sector rail (`data-testid="sector-vertical-rail"`)

- Replaces the legacy `map-sector-toggle` (`sec 01 ▾`) pill and drawer.
- Positioned `position: absolute; right: 0; top: 82px; bottom: 158px; z-index: 16; display: flex; flex-direction: column; justify-content: center; gap: 4px; pointer-events: none`.
- Renders one `<button type="button" data-testid="map-sector-jump-<unitId>">` per live + upcoming sector in the active city:
  - Button hitbox: `pointer-events: auto; min-width: 48px; min-height: 48px; padding: 0 2px 0 0; background: transparent; border: none; display: flex; justify-content: flex-end; align-items: stretch`.
  - Inner `.sector-rail-visual`: `width: 22px; border-radius: 999px` frosted glass capsule aligned flush to the right margin (`x > 336` in the `360` SVG coordinate space, clearing all tower roofs and badges).
  - Sideways text: `writing-mode: vertical-rl; transform: rotate(180deg); font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; white-space: nowrap`.
  - **Active scrolled sector (`flex: 0 0 auto; min-height: 92–116px`):** highlighted in the active city's accent/good border with a subtle inner progress track and sideways label (e.g., `● sec 01 · pulse`).
  - **Compressed sibling sectors (`min-height: 48px`):** compact sideways two-digit code (`02`, `03`, `04`, `05`) with cyan `●` due pip when `dueCount > 0`, or dashed muted border for upcoming sectors.
- Tapping any sector smoothly scrolls the active lane to that sector header; vertical scrolling updates `activeSectorId` live.

### 2.4 locked `metro dag` transit mini-map drawer (`data-testid="metro-dag-drawer"`)

- Non-occluding `role="dialog" aria-modal="false"` frosted glass sheet docked above `city-split-bar` (toggled by tapping the active segment of `city-split-bar`; dismissed by `×`, `Escape`, tapping the active segment again, or tapping empty city floor).
- Header: `metro dag // 5-city transit`, one-line helper (`tap any station to switch · tap ! b2 gate to jump`), and `×` close button (`>= 48×48 px`).
- **Spatial SVG DAG (no central hub):**
  - 5 chamfered station cards arranged across 3 progression tiers:
    - Top row: **`drums`** (left), **`keys`** (right)
    - Middle row: **`melody`** (left), **`chords`** (right)
    - Bottom terminus: **`arrange`** (centered)
  - Each station renders its course motif, lowercase short name, progress ratio or `●N` due pill (or `! b2` warning badge when Lesson 1 is locked), and bottom progress fill tinted with its city accent. Active station gets a glowing `--good` / city-accent double border.
  - **Inter-city 45° octilinear light-rail links** matching the roadmap unlock DAG:
    - `drums → melody`, `keys → chords`, `keys → melody`, `chords → melody`, `drums → arrange`, `chords → arrange`, `melody → arrange`.
  - **Link states:**
    - Satisfied (all required prerequisite concepts from source course at Box >= 2): solid `--good` rail with subtle animated light-cycle pulse (static under reduced motion).
    - Blocked (any required prerequisite concept `< Box 2`): dashed `--warn` amber rail mounting a chamfered, tappable **`! b2`** toll gate button (`>= 48×48 px` invisible hit target around the gate).
    - Unstarted future wave: dim dotted `--border` rail.
  - **Interactions:**
    - Tapping any station glides to that city lane and closes the drawer.
    - Tapping a `! b2` toll barrier jumps directly to the first unmet blocking prerequisite lesson in the source course (triggering the return-ticket pill below) and closes the drawer.

### 2.5 top corner overlays, resting dock & protected test compatibility

- Top-left telemetry pill (`data-testid="map-stats-pill"`, `>= 48 px`): keeps the `28×28` daily-XP progress ring, hearts, XP, streak, and `data-testid="home-daily-goal"` screen-reader text. Tapping opens `map-stats-popover` (with app version, daily goal, hearts, streak, and unread What's New CTA).
- Top-right reviews pill (`data-testid="home-reviews-card"`, `>= 48 px`): preserves screen-reader `reviews due (N)` and `formatReviewDueLabel(...)` (`tomorrow 4:00 am` when consolidating) and `data-testid="start-review-cta"` / `data-testid="start-practice-cta"`.
- Floating resting lesson dock (`data-testid="home-lesson-dock"`): reflects `selectHomeLesson(activeCourse, allCourses, progress, nowIso)` with `data-testid="start-lesson-cta"` (`>= 48 px`, `y >= viewportHeight * 0.5`, bottom `<= bottom-nav` top), plus `home-lock-reason` and `home-prereq-list` when blocked.
- All protected smoke/e2e assertions in `tests/smoke/phase0.spec.ts`, `tests/e2e/viewport-and-nav.spec.ts`, `tests/e2e/learning-engine-and-backup.spec.ts`, `tests/e2e/review-rollover-and-practice.spec.ts`, and `tests/e2e/lesson-map.spec.ts` remain green (updating `lesson-map.spec.ts` where `map-sector-toggle` migrates to `sector-vertical-rail`).

---

## 3. cross-course gating, arrival platforms & return path

### strict Box >= 2 gating from lesson 1

- `ProgressStateSchema.concepts` (`src/contract/storage.ts`) is global across courses. A lesson's `uses:` array may reference `conceptId`s taught in sibling courses.
- A lesson unlocks if and only if every `conceptId` in `lesson.uses` has `progress.concepts[conceptId].box >= 2`.
- Cross-course `uses:` edges point strictly to early foundational concepts (Units 1–2) per `docs/specs/music-curriculum-roadmap.md` Section 4.

### in-map subway arrival platforms

- When a course's Lesson 1 (or any lesson) has one or more cross-course `uses:` prerequisites, render an extruded **Arrival Platform** block wired directly above its entry road (`y = lesson.t - 54`, centered at `x = 180`, height `34 px`, interactive hit button `>= 48 px`).
- Displays incoming course motif(s), concise status (`✓ transfer energized` in `--good` when all cross-course prereqs are Box >= 2, or `! <course>: <concept> (box N/2)` in dashed `--warn` when blocked).
- Tapping a blocked Arrival Platform opens the lesson's Peek Bar (or executes the 1-tap express transfer when only one blocker exists).

### peek bar cross-course jumps & persistent return ticket

- In `NodeInspectorSheet` (`data-testid="map-node-sheet"`), prerequisite jump chips distinguish intra-course vs. cross-course blockers:
  - Cross-course chip label: `→ <sourceCourseShort>: <lessonTitle>` + right-aligned `box N/2` (`--good` if `>= 2`, dashed `--warn` if `1`, muted if `0`), `min-height: 48 px`.
- **1-tap cross-course jump:** tapping a cross-course chip (or a `! b2` toll barrier in the Metro DAG):
  1. Records a return breadcrumb `{ fromCourseId, fromLessonId, fromLabel }` in Home UI state.
  2. Smoothly switches `activeCourseId` to the blocking course's lane, closes the Metro DAG (if open), scrolls the blocking tower to `~35%` viewport height, and opens its Peek Bar ready to start/review/drill.
  3. Displays a persistent frosted **return-ticket pill** (`data-testid="cross-course-return-pill"`, `min-height: 48 px`) above `city-split-bar`: `↩ return to <fromCourseShort>: <fromLessonTitle>` + compact dismiss `×` (`>= 48×48 px`).
- **Return flow:** tapping the return-ticket pill glides immediately back to `fromCourseId`, scrolls `fromLessonId` into view, and clears the return breadcrumb. Manually swiping back to `fromCourseId` also clears it cleanly.

---

## 4. global vs. per-course due reviews & practice

- **Review scope state:** `reviewScope: 'all' | 'course'` (persisted in `SettingsSchema` with default `'all'`).
- **Top-right review pill behavior:**
  - Shows count for the active scope: e.g. `● 7 due · all` when `reviewScope === 'all'`, or `● 2 due · keys` when `reviewScope === 'course'`.
  - When `dueCount > 0` in the active scope, tapping the primary review CTA launches the review session directly OR (when multiple courses have due items) reveals a compact inline scope switcher pill/popover (`all cities (7)` vs `<activeCity> (2)`) with `>= 48 px` toggle buttons and a direct `▶ start review` CTA so switching scopes never takes more than 1 tap.
  - When active-scope due count is `0` while sibling courses have due reviews (`reviewScope === 'course'` and `globalDueCount > 0`), show `● N due · other` / `◇ drill` so global due items are never silently hidden.
- **Interleaved queue ordering (`createReviewSession`):**
  - Global review sessions (`reviewScope === 'all'`) collect due concepts across all compiled courses in `CompiledCurriculumBundle.courses` and round-robin / interleave by urgency (overdue duration, lowest box first) while respecting `MAX_REVIEW_SESSION_ITEMS`.
  - Per-course review sessions filter due concepts strictly to `course.concepts` for the selected `courseId`.
  - Targeted single-tower reviews (`#/review?concepts=<id>`) and weak-spot practice (`#/practice?concepts=<id>`) resolve concepts across all compiled courses automatically.

---

## 5. five locked neon-city themes

### shared cross-city architectural & colorblind invariants

Every city inherits the exact functional grammar from `docs/specs/lesson-map.md` Sections 2–3 so learners never re-learn state meanings when swiping between courses:

- **OLED-first canvas:** `#000000` primary dark ground (`[data-theme='dark']`); crisp `#f8fafc` light mode (`[data-theme='light']`, SVG bloom filters disabled `data-bloom-enabled="false"`).
- **Progress height encoding:** extruded facade height `ext` encodes Leitner Box (`locked`: `10 px`, `box 1`: `15 px`, `ready`/`zeroHearts`: `16 px`, `box 2–5`: `18 / 22 / 26 / 30 px`).
- **Un-skewed horizontal rooftops:** all tower titles (`>= 13 px`), badges (`>= 12 px` mono), and 5 rooftop Leitner pips stay horizontal, lowercase, and unobscured.
- **Locked colorblind-safe status grammar (NEVER overridden by city ambient colors):**
  - `--good` (`#00e5ff` dark / `#0369a1` light): `mastered` (`◆ 5/5`, double rim), `solid` (`✓ N/5`), `due` (`● due`, pulsing radar frame), `ready` (`▶ run`, corner lock-on brackets), energized roads.
  - `--warn` (`#ffd13b` dark / `#92400e` light): `consolidating` (`◷ 4am`, dashed `6 3`), `relocked` (`! box N/5`, dashed `6 3`), blocking roads (`! box 2` gate).
  - `--bad` (`#ff5c72` dark / `#be123c` light): `zeroHearts` (`× 0♥`, dashed `6 3`, static).
  - Neutral `--border` / `--muted`: `locked` (`! locked`, dotted `3 3`, shortest `10 px` plinth), upcoming district blocks (`dashed 5 4`), unstarted roads.
  - Never use red vs. green alone anywhere in city ambient accents or foliage.

### city theme specification matrix

| course | `cityTheme` id | motif | ambient accents (dark) | floor atmosphere (over `#000`) | node (tower) silhouette & facade | road (connector) & `! box 2` gate |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `drum-sequencing` | `circuitry` | `◈` | `#00e5ff` cyan · `#3b82f6` blue | 2:1 pixel-isometric diamond grid (`64×32` / `128×64`) + recessed diamond sub-blocks | symmetric 3-facet 45°-chamfered octagonal skyscraper (`c = 9`) + horizontal rectangular window rows + corner PCB ribs | `26 px` 45°-mitered multi-lane PCB circuit-bus expressway (twin `±6 px` traces, center dash, terminal solder pads) + chamfered `! box 2` toll gate |
| `keys-scales-and-ear` | `jungle-canopy` | `❖` | `#ff2ebd` neon magenta · `#a855f7` ultraviolet · `#00f0ff` electric cyan *(zero brown wood, zero green)* | sparse cyan/magenta synthwave laser-grid lines (`0.11` opacity) + soft violet/magenta radial mist pools + subtle silhouetted palm crowns in open plaza gaps | obsidian-violet (`#0d071c`) rounded treehouse decks supported by vertical **neon-magenta & ultraviolet rim-lit palm-trunk pilings** + horizontal Leitner light-slat tiers; flanked by **bold neon-outlined magenta/cyan curved bromeliad rosette petals** at lower corners and **sweeping silhouetted drooping palm fans** arching from upper corners (scaled cleanly to clear dual-lane center gaps) | sweeping S-curved **twin parallel knobby tire-tread tracks** + **striped safari checkpoint `! box 2` boom-gate** |
| `chords-and-progressions` | `neon-zen-creek` | `⛩` | `#38bdf8` ice azure · `#c084fc` orchid | calm raked-sand concentric/horizontal ripple contours (`0.10–0.14` opacity) + subtle zen stone rings | gently **swept/upturned pagoda eaves** (`roofPath` flared top corners) + glowing **shoji-screen lattice** grid facade over calm stepping-stone plinth | **serene single-channel meandering luminous garden creek** (`~12–15 px` organic water ribbon with flowing highlight current, zero cluttered double-track dashes) flanked by **dark cyan-rimmed oval stepping-stone pebbles** + miniature **torii `! box 2` water-gate** |
| `melody-and-lead` | `eurorack` | `⊞` | `#6366f1` indigo · `#38bdf8` oscilloscope blue · `#a855f7` violet | brushed anodized rack grid with subtle mounting rails & faint sine-wave ticks | sharp precision **3U brushed-aluminum synth faceplates** (`2 px` corners, 4 corner rack-mount screw circles, top/bottom hex-nut patch jacks) + front **oscilloscope waveform & LED bargraph meter** facade tiers | gracefully draped **catenary glowing CV patch cords** terminating in hex-nut jacks with animated pulse packets + **VCA clamp `! box 2` gate** |
| `loop-to-track-arrangement` | `vinyl-metro` | `◎` | `#60a5fa` cobalt · `#f472b6` VU-peak pink · `#94a3b8` chrome | subtle concentric lacquer vinyl-groove rings (`0.09–0.13` opacity) + reel hub markers | **scalloped/curved turntable platter & tape-deck consoles** (curved side shoulders, strobe-dot rim ticks along base skirt) + **stacked LED VU-meter bar** facade tiers (cyan/pink peak accents) | **concentric groove arcs & taut magnetic tape ribbons** wrapping around **glowing chrome capstan rollers** at path bends + **brake-pin `! box 2` gate** |

### theme implementation boundary

- **Visual source of truth for SVG art:** port the exact verified SVG path geometry, foliage silhouettes (`jungle-canopy` bromeliad rosettes, drooping palm fans, rim-lit trunk pilings, twin knobby tire treads), serene single-channel `neon-zen-creek` stepping-stone streams, `eurorack` 3U faceplates/CV patch cords, and `vinyl-metro` platter consoles/capstan tape ribbons directly from [`public/prototypes/multi-course-ux/theme-final-lineup.html`](../../public/prototypes/multi-course-ux/theme-final-lineup.html) and [`public/prototypes/multi-course-ux/layout-final-candidate.html`](../../public/prototypes/multi-course-ux/layout-final-candidate.html) rather than reinventing SVG paths from prose.
- Theme geometry lives in a pure SVG renderer registry (`src/app/cityThemes.tsx` or `src/engine/cityThemes.ts` for pure path helpers + `src/app/CourseMapView.tsx` for SVG rendering) keyed by `CityThemeId = 'circuitry' | 'jungle-canopy' | 'neon-zen-creek' | 'eurorack' | 'vinyl-metro'`.
- `CourseMapView` consumes a single `CourseMapModel` and delegates floor `<pattern>`/plaza backdrop, tower geometry (`roof`, `facade`, `ambientFraming`), road path/overlays, and `! box 2` gate styling to the active `CityThemeId` — keeping topological layout, hit-target rectangles, Peek Bar spotlighting, and state derivation 100% shared across all 5 cities.

---

## 6. contract, compiler, engine, storage & ui module plan (Phase 2)

| file | responsibility |
| :--- | :--- |
| `src/contract/curriculum.ts` | Add `CityThemeIdSchema` (`'circuitry' \| 'jungle-canopy' \| 'neon-zen-creek' \| 'eurorack' \| 'vinyl-metro'`), `cityTheme` (default `'circuitry'`), `shortTitle`, and `wave` (`'live' \| 'wave-1' \| 'wave-2'`) on `CourseYamlSchema` and `CompiledCourseSchema`. Support multi-course `CompiledCurriculumBundleSchema` (with optional `upcomingCourses` for roadmap preview stations before YAML exists). |
| `scripts/compile-curriculum.ts` | Upgrade `compileCurriculum` from per-course validation to **global cross-course graph validation**: build the global union of all declared `conceptId`s across all courses, reject duplicate `courseId`/`unitId`/`lessonId`/`conceptId` globally, resolve `lesson.uses` against the global concept map, run global cycle detection across courses, and validate `ids.ledger.json` globally. |
| `src/contract/storage.ts` | Add `activeCourseId: CourseIdSchema.default('drum-sequencing')` and `reviewScope: z.enum(['all', 'course']).default('all')` to `SettingsSchema` (backward-compatible defaults so existing IndexedDB backups migrate cleanly). |
| `src/engine/courseMap.ts` | Extend `CourseMapModel` with cross-course metadata (`crossCoursePrereqs` per lesson for Arrival Platforms and Peek Bar chips) and export `buildMetroDagModel(bundle, progress, nowIso)` returning the 5 stations, progress/due counts, and inter-city Box >= 2 edge statuses (`energized \| blocking \| unstarted`) plus first blocking target lesson per edge. |
| `src/engine/reviews.ts` & `src/engine/runner.ts` | Support multi-course `CompiledCourse[]` input in `getDueConcepts`, `createReviewSession` (global interleaved vs. `courseId`-filtered vs. `conceptIds`-scoped), `createPracticeSession`, `isLessonUnlocked` (checking global `progress.concepts`), and `selectHomeLesson` (resolving cross-course missing prerequisites with source `courseId` and `lessonId`). |
| `src/app/router.ts` | Add optional `course` query param parsing on `#/review?course=<courseId>` and `#/practice?course=<courseId>` alongside existing `concepts=...` parsing. |
| `src/app/cityThemes.tsx` | Pure SVG theme renderer registry implementing the 5 locked city themes (`circuitry`, `jungle-canopy`, `neon-zen-creek`, `eurorack`, `vinyl-metro`) for floors, tower silhouettes/foliage/details, road connectors, and `! box 2` gates in both dark and light themes. |
| `src/app/CourseMapView.tsx` | Accept `cityTheme`, render theme-specific SVG layers + optional cross-course **Subway Arrival Platforms**, replace `map-sector-toggle` with the right-edge sideways vertical IDE sector rail (`sector-vertical-rail`), and expose scroll-sync hooks for `MultiCourseHome`. |
| `src/app/MetroDagDrawer.tsx` | Non-occluding `aria-modal="false"` 45° octilinear 5-city Metro DAG sheet with station jump and `! b2` barrier jump actions. |
| `src/app/NodeInspectorSheet.tsx` | Render cross-course prerequisite jump chips (`→ <city>: <lesson>`) alongside intra-course chips, triggering the 1-tap jump + return-ticket callback. |
| `src/app/App.tsx` | Wire the horizontal scroll-snap `multi-course-track`, ultra-slim `29 px`-visual `city-split-bar` (inside `48×48 px` tap buttons), persistent `cross-course-return-pill`, `MetroDagDrawer`, global/per-course review scope toggle on `home-reviews-card`, and `activeCourseId` / `reviewScope` persistence. |
| `src/app/styles.css` | Add dark/light CSS variables per `CityThemeId`, horizontal swipe-lane track styles, slim `29 px` visual / `48 px` hitbox split bar styles, right-edge sideways vertical rail styles, Metro DAG sheet styles, and `prefers-reduced-motion` overrides. |

---

## 7. verification plan (Phase 2)

### static & compile gates

- `npm run check` (`check:allowlist`, `compile-curriculum`, `compile-changes`, `compile-roadmap`, `typecheck`, `test`) passes cleanly.
- `npm run build` succeeds with zero TypeScript or bundler errors.

### unit tests (`tests/unit/`)

- `tests/unit/compile-curriculum.test.ts`: verifies valid cross-course `lesson.uses` resolution, rejects unknown cross-course concepts, detects cross-course prerequisite cycles (`Course A -> Course B -> Course A`), rejects duplicate IDs across sibling courses, and validates `cityTheme` defaults.
- `tests/unit/course-map.test.ts`: verifies `buildMetroDagModel` inter-city edge status transitions (`unstarted` → `blocking` at Box 1 → `energized` at Box >= 2), first-blocker target resolution, and cross-course Arrival Platform metadata.
- `tests/unit/schedule-and-practice.test.ts`: verifies global interleaved multi-course `createReviewSession` vs. `courseId`-filtered review sessions and cross-course `isLessonUnlocked` / `selectHomeLesson`.
- `tests/unit/backup-and-app.test.ts`: verifies `#/review?course=<id>` round-trip parsing and backward-compatible `SettingsSchema` migration for `activeCourseId` and `reviewScope`.

### playwright e2e & protected smoke tests

- Protected and existing suites pass unchanged across `411×816`, `360×800`, and `411×740`:
  - `tests/smoke/phase0.spec.ts`
  - `tests/e2e/viewport-and-nav.spec.ts`
  - `tests/e2e/learning-engine-and-backup.spec.ts`
  - `tests/e2e/review-rollover-and-practice.spec.ts`
- `tests/e2e/multi-course-ux.spec.ts` (and updated `tests/e2e/lesson-map.spec.ts`):
  - verifies zero document horizontal overflow (`scrollWidth <= innerWidth`) and `>= 48×48 px` touch targets across `411×816`, `360×800`, and `411×740` for `city-split-bar` (visual height `<= 34 px` inside `>= 48 px` buttons), `sector-vertical-rail`, `metro-dag-drawer`, and all 5 city lanes;
  - verifies horizontal lane swipe & bottom split-bar tap switching persist `activeCourseId` across reload;
  - verifies right-edge sideways vertical sector rail scroll-tracking and jump behavior;
  - verifies `metro-dag-drawer` station switching and `! b2` barrier jump → cross-course spotlight → `cross-course-return-pill` 1-tap return path;
  - verifies global (`all cities`) vs. per-course (`this city`) review scope switching and session scoping;
  - verifies all 5 `CityThemeId` SVG renders (`circuitry`, `jungle-canopy`, `neon-zen-creek`, `eurorack`, `vinyl-metro`) in dark and light modes (`data-bloom-enabled="false"` in light mode) and under `prefers-reduced-motion: reduce`.

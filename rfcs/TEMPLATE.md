# RFC-NNN: `<block_type>`

- **Status:** draft | approved | implemented | deferred
- **Date:** YYYY-MM-DD
- **Author:** `<agent or role>`
- **Unblocks:** `<course / units waiting on this block>`

## pedagogical problem

What concept or drill cannot be taught well with existing blocks? Give a concrete worked example of the interaction and why current blocks fall short.

## portrait layout and touch ergonomics

- **411×816 (Pixel 11 Pro standalone WebAPK, DPR 2.625) math:** cell sizes, padding, gaps, vertical height budget (~437 px remaining outside a ~379 px 4×4 square grid), safe areas (`env(safe-area-inset-*)`), `100dvh`.
- **360×800 narrow check:** how layout shrinks with zero horizontal or vertical overflow.
- **Thumb reach:** primary actions in the bottom third; read-only views and prompts at the top.
- **Touch targets & gestures:** minimum 48 px targets; specify long-press / drag Android Chrome guards (`contextmenu` `preventDefault`, `user-select: none`, `-webkit-touch-callout: none`, `touch-action`).
- **Colorblind-safe states:** blue/cyan = good, red = bad, yellow = warning, gray/white = neutral, paired with shape, size, or brightness (never red vs green alone).

## props schema and sanity checks

Sketch the Zod schema (with `.describe()` guidance) to add to `src/contract/blocks.ts`, plus compiler sanity checks to add to `scripts/compile-curriculum.ts`.

## grading modes and uniform result

- Supported `judge` criteria (e.g. `hits`, `velocity`, `swing`).
- Wrong-answer feedback shapes (e.g. missing = dashed outline, extra = `×`) and 3-try reveal rule.
- How the block emits `{ passed, attempts, diagnosticTag? }`.

## audio requirements

Lookahead clock needs, synth voices, velocity mapping, or lifecycle edge cases. State "none" if silent.

## dependencies

**Required.** List every npm package needed outside `.github/dependency-allowlist.json` (with size, transitive deps, license, and dependency-free alternative cost). Write `none` if no new packages are required.

Approving agents open `dep-request` PRs for listed packages immediately and label the implementation issue `blocked`.

## playground and verification plan

- `#/dev/playground` fixture scenarios.
- Unit tests and Playwright checks across `pixel-11-pro` and `narrow-360`.

## appendix: example yaml payload

```yaml
- id: example-step-id
  blockType: "<block_type>"
  judge:
    - hits
  props:
    # minimal valid example
```

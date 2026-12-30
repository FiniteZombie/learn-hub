"""Reusable multi-agent curriculum unit authoring workflow for learn-hub.

Runs via Antigravity's `run_workflow` tool with Args such as:
    {"course": "drum-sequencing", "unit": 1}

Phases:
    0. plan-update-notes - Check open `plan-update` GitHub issues as advisory context (no hard stop gate).
    1. plan-unit         - Update course.yaml + ids.ledger.json and return per-file briefs.
    2. author-yamls      - Parallel fresh agents author & single-file validate each YAML.
    3. blind-pedagogy-qa - Combined compile + budgeted blind flash critics + targeted fixes.
    4. ship-pr           - Full CI + Playwright, changes/, roadmap update, PR + auto-merge.
"""

import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

COURSE = str(args.get("course", "drum-sequencing")).strip()
UNIT = int(args.get("unit", 1))
SKIP_GATE = bool(args.get("skipGate", False))
DRY_RUN_PR = bool(args.get("dryRunPr", False))

if not COURSE:
    raise ValueError("Args['course'] must be a non-empty course directory name.")
if UNIT < 1:
    raise ValueError(f"Args['unit'] must be >= 1, got {UNIT}.")

REPO_ROOT = Path.cwd()
COURSE_DIR = REPO_ROOT / "curricula" / COURSE
BLUEPRINT_PATH = COURSE_DIR / "blueprint.md"
RESEARCH_DIR = COURSE_DIR / "research"
GITHUB_REPO = "FiniteZombie/learn-hub"


def run_cmd(cmd: list[str], *, check: bool = True) -> subprocess.CompletedProcess:
    exe = shutil.which(cmd[0])
    if exe is None:
        raise FileNotFoundError(f"Executable not found on PATH: {cmd[0]}")
    argv = [exe, *cmd[1:]]
    if os.name == "nt" and exe.lower().endswith((".cmd", ".bat")):
        argv = ["cmd", "/c", *argv]
    proc = subprocess.run(
        argv,
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if check and proc.returncode != 0:
        detail = "\n".join(
            part for part in (proc.stdout.strip(), proc.stderr.strip()) if part
        )
        raise RuntimeError(
            f"Command {' '.join(cmd)} failed (exit {proc.returncode}):\n{detail}"
        )
    return proc


def list_research_files() -> list[str]:
    if not RESEARCH_DIR.exists():
        return []
    return sorted(
        p.relative_to(REPO_ROOT).as_posix()
        for p in RESEARCH_DIR.rglob("*")
        if p.is_file()
    )


def write_yaml_file(rel_path: str, content: str) -> Path:
    normalized = rel_path.replace("\\", "/").lstrip("./")
    target = (REPO_ROOT / normalized).resolve()
    try:
        target.relative_to(REPO_ROOT.resolve())
    except ValueError as exc:
        raise RuntimeError(f"Refusing to write outside repo root: {rel_path}") from exc
    target.parent.mkdir(parents=True, exist_ok=True)
    text = content.replace("\r\n", "\n")
    if not text.endswith("\n"):
        text += "\n"
    target.write_text(text, encoding="utf-8")
    return target


def has_needs_you_label(item: dict) -> bool:
    for lbl in item.get("labels") or []:
        name = lbl.get("name", "") if isinstance(lbl, dict) else str(lbl)
        if name == "needs-you":
            return True
    return False


# ---------------------------------------------------------------------------
# Phase 0: Plan-update advisory notes
# ---------------------------------------------------------------------------
phase("plan-update-notes")
log(f"Authoring course='{COURSE}', unit={UNIT} in {REPO_ROOT}")

if not BLUEPRINT_PATH.exists():
    raise RuntimeError(f"Missing course blueprint: {BLUEPRINT_PATH}")

PLAN_UPDATE_CONTEXT = "(none)"
if not SKIP_GATE:
    if shutil.which("gh"):
        gate_proc = run_cmd(
            [
                "gh",
                "issue",
                "list",
                "-R",
                GITHUB_REPO,
                "--label",
                "plan-update",
                "--state",
                "open",
                "--json",
                "number,title,url,labels",
            ]
        )
        open_plan_updates = json.loads(gate_proc.stdout or "[]")
    else:
        # Plugin-shimmed `gh` CLIs live inside agent shells rather than bare Python PATH.
        gate_schema = {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["number", "title", "url", "labels"],
                "properties": {
                    "number": {"type": "integer"},
                    "title": {"type": "string"},
                    "url": {"type": "string"},
                    "labels": {
                        "type": "array",
                        "items": {
                            "anyOf": [
                                {
                                    "type": "object",
                                    "required": ["name"],
                                    "properties": {"name": {"type": "string"}},
                                },
                                {"type": "string"},
                            ]
                        },
                    },
                },
            },
        }
        open_plan_updates = await agent(
            f"Run `gh issue list -R {GITHUB_REPO} --label plan-update --state open --json number,title,url,labels` "
            "and return the parsed JSON array (empty array `[]` if none) via `finish`.",
            schema=gate_schema,
            role="Check plan-update notes",
            model="flash_lite",
        )
    actionable_plan_updates = [
        item for item in open_plan_updates if not has_needs_you_label(item)
    ]
    waiting_plan_updates = [
        item for item in open_plan_updates if has_needs_you_label(item)
    ]
    if open_plan_updates:
        context_parts = []
        if actionable_plan_updates:
            lines = [
                f"  - #{item['number']}: {item['title']} ({item['url']})"
                for item in actionable_plan_updates
            ]
            context_parts.append(
                "Actionable (fold relevant items in inline):\n" + "\n".join(lines)
            )
        if waiting_plan_updates:
            lines = [
                f"  - #{item['number']}: {item['title']} ({item['url']})"
                for item in waiting_plan_updates
            ]
            context_parts.append(
                "Waiting on owner (needs-you — skip):\n" + "\n".join(lines)
            )
        PLAN_UPDATE_CONTEXT = "\n".join(context_parts)
        log("Open plan-update issue(s) (advisory, non-blocking):\n" + PLAN_UPDATE_CONTEXT)
    else:
        log("No open plan-update issues.")
else:
    log("Plan-update advisory check skipped via Args['skipGate']=True.")

RESEARCH_FILES = list_research_files()
RESEARCH_HINT = (
    ", ".join(RESEARCH_FILES)
    if RESEARCH_FILES
    else "(no files under curricula/<course>/research/)"
)


# ---------------------------------------------------------------------------
# Phase 1: Plan unit, update course.yaml + ids.ledger.json
# ---------------------------------------------------------------------------
phase("plan-unit")

PLAN_SCHEMA = {
    "type": "object",
    "required": ["unitId", "unitTitle", "lessons", "pools"],
    "properties": {
        "unitId": {"type": "string"},
        "unitTitle": {"type": "string"},
        "retiredIds": {
            "type": "array",
            "items": {"type": "string"},
        },
        "lessons": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["id", "path", "teaches", "uses", "brief"],
                "properties": {
                    "id": {"type": "string"},
                    "path": {"type": "string"},
                    "teaches": {"type": "array", "items": {"type": "string"}},
                    "uses": {"type": "array", "items": {"type": "string"}},
                    "brief": {"type": "string"},
                },
            },
        },
        "pools": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["conceptId", "path", "lessonPath", "brief"],
                "properties": {
                    "conceptId": {"type": "string"},
                    "path": {"type": "string"},
                    "lessonPath": {"type": "string"},
                    "brief": {"type": "string"},
                },
            },
        },
    },
}

plan_prompt = f"""Plan Unit {UNIT} for course `{COURSE}` in learn-hub and prepare course metadata + ID ledger.

Open plan-update issues (advisory — fold relevant actionable items in inline; skip needs-you): {PLAN_UPDATE_CONTEXT}

Read these files first:
- `curricula/{COURSE}/blueprint.md`
- Research files: {RESEARCH_HINT}
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- `.agents/skills/curriculum-architect/SKILL.md`
- `.agents/rules/schema-governance.md`
- `src/contract/index.ts`, `src/contract/blocks.ts`, `src/contract/pattern.ts`, `src/contract/curriculum.ts`
- `curricula/{COURSE}/course.yaml`
- `curricula/ids.ledger.json`

Tasks:
1. If any actionable open `plan-update` issues are listed above, inspect each relevant one via `gh issue view <N> -R {GITHUB_REPO} --comments` and incorporate relevant adjustments inline into this unit's plan, `course.yaml`, blueprint/docs, or per-file briefs (skip `needs-you` issues).
2. Update `curricula/{COURSE}/course.yaml` for Unit {UNIT} strictly following `blueprint.md`:
   - If Unit {UNIT} is Unit 1 and Phase 0 placeholder entries (`unit-0-placeholder`, concept `pulse-check`, lesson `placeholder-loop`) are present:
     - Replace `unit-0-placeholder` and `pulse-check` with Unit 1's real concepts and unit entry, and update the top-level course `summary` so it describes the real course (lowercase).
     - Remove the placeholder YAML files `curricula/{COURSE}/lessons/placeholder-loop.yaml` and `curricula/{COURSE}/pools/pulse-check.yaml` if they exist.
   - If Unit {UNIT} > 1 (or earlier real units already exist): preserve all existing real concepts and units, add Unit {UNIT}'s concepts and unit entry without modifying earlier units, and remove any matching entry (same `id`) from `upcomingUnits` in `curricula/{COURSE}/course.yaml` so `compile-curriculum` passes without collision errors.
3. Update `curricula/ids.ledger.json`:
   - If `pulse-check` or `placeholder-loop` are currently in active `concepts` / `lessons` and are being retired by Unit 1: move `pulse-check` into `retired.concepts` and `placeholder-loop` into `retired.lessons` (never delete or reuse them).
   - Add every new Unit {UNIT} `conceptId` to `concepts` and every new Unit {UNIT} `lessonId` to `lessons` (no duplicates).
4. Do NOT author the lesson YAML or pool YAML files yet (Phase 2 authors them in parallel).
5. Return a complete, self-contained plan via `finish` matching the schema:
   - `path` values MUST be repo-relative POSIX paths:
     - lessons: `curricula/{COURSE}/lessons/<lessonId>.yaml`
     - pools: `curricula/{COURSE}/pools/<conceptId>.yaml`
   - Every lesson `brief` MUST be completely self-contained for an isolated authoring agent:
     - Exact `id`, `title` (lowercase), `summary` (lowercase), `estimatedMinutes`, `teaches`, `uses`.
     - Exact globally unique step ID prefix (`<lessonId>-s1-...`, `<lessonId>-s2-...`, etc.) so parallel authors can never collide on `step.id`.
     - Exact step-by-step block sequence from `blueprint.md` (use real `feel_matcher` where specified since RFC-002 is shipped!), musical patterns/anchors, BPM/swing values, track locking/starter specs, `judge` arrays, required snake_case `diagnosticTag`s on every distractor, and any honest scope-boundary note.
   - Every pool `brief` MUST be completely self-contained for an isolated authoring agent:
     - Exact `conceptId`, target item count (4-6 items per blueprint), exact globally unique item ID prefix (`<conceptId>-p1-...`, `<conceptId>-p2-...`, etc.).
     - Exact block mix and safe `variation` ranges from `blueprint.md` (`kits: ["808"]`; never set `variation.bpm` on `feel_matcher` when `bpm` is judged or on BPM-band `multiple_choice`/`audio_ab_compare` `focusTag: tempo`; never set `variation.swing` on `feel_matcher` when `swing` is judged or across straight/swung boundaries).
     - Explicit note of the paired teaching lesson's exact patterns/tempos so the pool author invents UNSEEN patterns (never copy-pasted from the teaching lesson).

Verify your edits to `curricula/{COURSE}/course.yaml` and `curricula/ids.ledger.json` are valid YAML/JSON before calling `finish`."""

plan = await agent(
    plan_prompt,
    schema=PLAN_SCHEMA,
    role=f"Plan {COURSE} unit {UNIT}",
)

lessons = plan["lessons"]
pools = plan["pools"]
log(
    f"Planned {plan['unitId']} ({plan['unitTitle']}): "
    f"{len(lessons)} lesson(s), {len(pools)} pool(s)."
)


# ---------------------------------------------------------------------------
# Phase 2: Parallel isolated YAML authoring with single-file compiler checks
# ---------------------------------------------------------------------------
phase("author-yamls")

AUTHOR_FILE_SCHEMA = {
    "type": "object",
    "required": ["path", "content"],
    "properties": {
        "path": {"type": "string"},
        "content": {"type": "string"},
    },
}

author_tasks = [
    {
        "kind": "lesson",
        "id": item["id"],
        "path": item["path"],
        "brief": item["brief"],
        "teaches": item["teaches"],
        "uses": item["uses"],
    }
    for item in lessons
] + [
    {
        "kind": "pool",
        "id": item["conceptId"],
        "path": item["path"],
        "brief": item["brief"],
        "lessonPath": item["lessonPath"],
    }
    for item in pools
]


def make_author_agent(task: dict):
    kind = task["kind"]
    target_path = task["path"]
    item_id = task["id"]

    if kind == "lesson":
        header = (
            f"Author the single lesson YAML file `{target_path}` "
            f"(lessonId: `{item_id}`, teaches: {task['teaches']}, uses: {task['uses']})."
        )
    else:
        header = (
            f"Author the single review pool YAML file `{target_path}` "
            f"(conceptId: `{item_id}`, paired teaching lesson: `{task['lessonPath']}`)."
        )

    prompt = f"""{header}

Read these contract and pedagogy references before writing:
- `src/contract/blocks.ts`
- `src/contract/pattern.ts`
- `src/contract/curriculum.ts`
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- Research files: {RESEARCH_HINT}

Self-contained brief for `{target_path}`:
{task['brief']}

Hard requirements:
1. Follow `src/contract/` Zod schemas and `scripts/compile-curriculum.ts` sanity rules strictly:
   - Every drum track string is 16 steps (`X`, `x`, `g`, `.`) with optional `|` beat separators (e.g. `"X...|X...|X...|X..."`).
   - Cap active tracks at `<= 4` per step (union across `targetTracks`, `starterTracks`, `bar1Context` or `tracks`/`bar2Tracks`).
   - On `step_sequencer_16`: `starterTracks` and `bar1Context` keys must exist in `targetTracks`; `lockedTracks` must exist in `targetTracks`, match `starterTracks` if provided, and leave `>= 1` editable track; initial editable grid must NOT already equal `targetTracks`; `judge` including `velocity` requires `>= 2` distinct non-rest velocity tokens (`X`/`x`/`g`) on editable `targetTracks`; prompts must be concise lowercase (`<= 18` words, max 2 mobile lines).
   - On `feel_matcher`: when `bpm` is judged, `bpmTolerance` (or default `max(8, round(targetBpm*0.08))`) must be `>= max(5, round(targetBpm*0.06))` and `|initialBpm - targetBpm| > tolerance`; when `bpm` is NOT judged, `initialBpm == targetBpm`; when `swing` is judged, `targetSwingPreset != initialSwingPreset`, both in `swingPresets`, and pattern must contain at least one odd-step (`e`/`a`, 0-based odd index) hit; when `swing` is NOT judged, `initialSwingPreset == targetSwingPreset`; pool items cannot set `variation.bpm` when `bpm` is judged or `variation.swing` when `swing` is judged.
   - On `audio_ab_compare`: clips must be non-silent and distinct; `focusTag: tempo` requires different `bpm`; `focusTag: swing` requires different `swing` (delta `>= 0.35` JND); `focusTag: velocity` requires a shared hit step with different velocity tokens; `focusTag: ghost_note` requires `g` in the correct clip.
   - On `multiple_choice`: `shuffleOptions: true`, 2-6 unique option IDs and unique labels, snake_case `diagnosticTag` (`^[a-z0-9_]+$`) on every distractor, no duplicate options.
   - Lowercase for all user-facing titles, labels, prompts, option labels, and explanations (except uppercase velocity token `X` when referring to the accent symbol).
   - Colorblind-safe copy only: never rely on red vs green wording.
   - Sound-before-symbol pacing, zero spoilers/contradictions, realistic musical drum patterns, and genuinely unseen patterns in review pools.
2. Write the file to `{target_path}` and validate ONLY this single file using:
   `node scripts/compile-curriculum.ts --check-file {target_path}`
   (Do NOT run whole-course `npm run compile-curriculum` because sibling files are authored in parallel.)
3. Fix any errors until `--check-file` exits 0 with `OK ...`.
4. Return `{{"path": "{target_path}", "content": "<exact full UTF-8 YAML content of the file>"}}` via `finish`."""

    return agent(
        prompt,
        schema=AUTHOR_FILE_SCHEMA,
        role=f"Author {kind} {item_id}",
    )


authored_files = await parallel(author_tasks, make_author_agent)

for task, item in zip(author_tasks, authored_files):
    written = write_yaml_file(task["path"], item["content"])
    log(f"Wrote {written.relative_to(REPO_ROOT).as_posix()} ({len(item['content'])} chars)")


# ---------------------------------------------------------------------------
# Phase 3: Combined compile + budgeted blind pedagogy QA + targeted fixes
# ---------------------------------------------------------------------------
phase("blind-pedagogy-qa")


async def ensure_combined_compile(max_attempts: int = 2) -> None:
    for attempt in range(1, max_attempts + 1):
        proc = run_cmd(["npm", "run", "compile-curriculum"], check=False)
        if proc.returncode == 0:
            log(proc.stdout.strip() or "npm run compile-curriculum passed.")
            return
        err_output = "\n".join(
            part for part in (proc.stdout.strip(), proc.stderr.strip()) if part
        )
        log(
            f"Combined compile failed (attempt {attempt}/{max_attempts}):\n{err_output}"
        )
        if attempt == max_attempts:
            raise RuntimeError(
                f"npm run compile-curriculum still failing after {max_attempts} attempt(s):\n{err_output}"
            )
        await agent(
            f"""`npm run compile-curriculum` failed on the combined `{COURSE}` Unit {UNIT} workspace with these errors:

```text
{err_output}
```

Inspect only the files mentioned in the errors (and `curricula/{COURSE}/course.yaml` / `curricula/ids.ledger.json` if relevant), fix every compiler error cleanly while preserving pedagogy and contract rules, and verify `npm run compile-curriculum` exits 0. Return a brief summary of fixes via `finish`.""",
            schema={"type": "string"},
            role=f"Fix compile errors ({attempt})",
        )


await ensure_combined_compile()

QA_RESULT_SCHEMA = {
    "type": "object",
    "required": ["path", "passed", "defects"],
    "properties": {
        "path": {"type": "string"},
        "passed": {"type": "boolean"},
        "defects": {
            "type": "array",
            "items": {"type": "string"},
        },
    },
}

qa_targets = [
    {
        "kind": "lesson",
        "id": item["id"],
        "path": item["path"],
        "pairedLessonPath": None,
    }
    for item in lessons
] + [
    {
        "kind": "pool",
        "id": item["conceptId"],
        "path": item["path"],
        "pairedLessonPath": item["lessonPath"],
    }
    for item in pools
]


def make_blind_critic(target: dict):
    path_str = target["path"]
    kind = target["kind"]
    paired = target["pairedLessonPath"]
    paired_instruction = (
        f"- Paired teaching lesson (check that pool items are unseen transfer items, NOT copy-pasted from this lesson): `{paired}`"
        if paired
        else "- (Teaching lesson; check internal pacing and step progression)"
    )

    prompt = f"""You are an independent blind pedagogy and musical-realism auditor. Do NOT edit any files.

Audit `{path_str}` ({kind}) for course `{COURSE}` Unit {UNIT}.

Read these files first:
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- Research files: {RESEARCH_HINT}
- `curricula/{COURSE}/blueprint.md` (Unit {UNIT} section)
- Target YAML to audit: `{path_str}`
{paired_instruction}

Check every concrete criterion:
1. Sound-before-symbol pacing (lessons): ear discrimination / listening before naming/theory; no back-to-back `markdown_callout` steps; no >2 consecutive identical graded block types; concise mobile copy (`<= 18` words on sequencer/feel prompts); lowercase UI labels.
2. Musical realism & pattern accuracy: every 16-step pattern string matches what its prompt and explanation actually describe (verify exact beat/subdivision indices: 0-based 0,4,8,12 = beats 1,2,3,4; 2,6,10,14 = `&`; odd indices = `e`/`a`); `open_hat` choke hits actually close within 1-2 steps when described; tempos and swing values are musically realistic and JND-safe (`>= 10%` tempo separation on A/B tempo checks, `>= 0.35` swing delta on A/B swing checks).
3. Distractor & explanation quality: `multiple_choice` distractors represent real learner misconceptions with accurate snake_case `diagnosticTag`s, `shuffleOptions: true`, and explanations that never contradict the audio/pattern or spoil answers prematurely.
4. Review pool quality (pools): 4-6 varied items using unseen patterns (not copy-pasted from the paired teaching lesson), safe `variation` ranges (no BPM jitter on BPM-band checks, no swing jitter across straight/swung boundaries, `kits: ["808"]`).
5. Colorblind-safe wording & honest scope: no red-vs-green reliance, no contradictions between prompt, target pattern, hints, and explanation.

Important grading discipline:
- Report ONLY concrete, actionable defects (include step/item ID and exact issue).
- Do NOT fail a file over minor stylistic phrasing preferences when pedagogy, accuracy, and contract rules are satisfied.
- If zero concrete defects exist, return `{{"path": "{path_str}", "passed": true, "defects": []}}`.

Return your audit result via `finish`."""

    return agent(
        prompt,
        schema=QA_RESULT_SCHEMA,
        role=f"Blind QA {kind} {target['id']}",
        model="flash",
    )


def make_fixer_agent(target: dict, defects: list[str]):
    path_str = target["path"]
    kind = target["kind"]
    defects_md = "\n".join(f"- {d}" for d in defects)
    paired_note = (
        f"\n- Paired teaching lesson (ensure pool items remain distinct): `{target['pairedLessonPath']}`"
        if target["pairedLessonPath"]
        else ""
    )

    prompt = f"""Fix all blind pedagogy QA defects in `{path_str}` ({kind}).

Read before editing:
- `{path_str}`
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- `src/contract/blocks.ts`, `src/contract/pattern.ts`, `src/contract/curriculum.ts`{paired_note}

Defects to fix:
{defects_md}

Instructions:
1. Address every defect listed above cleanly without introducing regressions, duplicate IDs, or contract violations.
2. Write the updated YAML to `{path_str}` and validate with:
   `node scripts/compile-curriculum.ts --check-file {path_str}`
   until it exits 0.
3. Return `{{"path": "{path_str}", "content": "<exact full UTF-8 YAML content>"}}` via `finish`."""

    return agent(
        prompt,
        schema=AUTHOR_FILE_SCHEMA,
        role=f"Fix {kind} {target['id']}",
    )


async def run_blind_qa(scope):
    max_rounds = 3
    pending = list(qa_targets)

    for round_idx in range(1, max_rounds + 1):
        log(f"Blind pedagogy QA round {round_idx}: auditing {len(pending)} file(s)...")
        results = await parallel(pending, make_blind_critic)

        failed = []
        for target, res in zip(pending, results):
            defects = [d.strip() for d in res.get("defects", []) if d and d.strip()]
            passed = bool(res.get("passed")) and len(defects) == 0
            if passed:
                log(f"  PASS {target['path']}")
            else:
                log(f"  FAIL {target['path']} ({len(defects)} defect(s)):")
                for d in defects:
                    log(f"    - {d}")
                failed.append((target, defects))

        if not failed:
            usage = tokens_used(scope)
            log(
                f"Blind pedagogy QA passed 100% on round {round_idx} "
                f"(scope total_tokens={usage['total_tokens']})."
            )
            return

        if round_idx == max_rounds:
            summary = "\n".join(
                f"- {t['path']}: {'; '.join(ds)}" for t, ds in failed
            )
            raise RuntimeError(
                f"Blind pedagogy QA still had defects after {max_rounds} rounds:\n{summary}"
            )

        log(f"Running targeted fixer agents for {len(failed)} file(s)...")
        fixed_files = await parallel(
            failed, lambda pair: make_fixer_agent(pair[0], pair[1])
        )
        for (target, _), fixed in zip(failed, fixed_files):
            write_yaml_file(target["path"], fixed["content"])
            log(f"Applied fixes to {target['path']}")

        await ensure_combined_compile()
        pending = [pair[0] for pair in failed]


await with_budget(run_blind_qa, max_agents=30, max_seconds=900)


# ---------------------------------------------------------------------------
# Phase 4: Full verification, changes/, roadmap update, PR & auto-merge
# ---------------------------------------------------------------------------
phase("ship-pr")

SHIP_SCHEMA = {
    "type": "object",
    "required": ["branch", "prNumber", "prUrl", "autoMergeEnabled", "checksSummary"],
    "properties": {
        "branch": {"type": "string"},
        "prNumber": {"type": "integer"},
        "prUrl": {"type": "string"},
        "autoMergeEnabled": {"type": "boolean"},
        "checksSummary": {"type": "string"},
    },
}

now_utc = datetime.now(timezone.utc)
today_str = now_utc.strftime("%Y-%m-%d")
timestamp_str = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
changes_path = f"changes/{COURSE}-unit-{UNIT}.yaml"
default_branch = f"feat/{COURSE}-unit-{UNIT}"

ship_prompt = f"""Finalize and ship `{COURSE}` Unit {UNIT} (`{plan['unitId']}`) via a verified PR to `main` with auto-merge enabled.

Context:
- Course: `{COURSE}`
- Unit: {UNIT} (`{plan['unitId']}` — `{plan['unitTitle']}`)
- Today UTC date: `{today_str}`
- UTC timestamp: `{timestamp_str}`
- Changes file to write: `{changes_path}`
- Suggested branch name: `{default_branch}`
- DRY_RUN_PR: `{DRY_RUN_PR}`
- Open plan-update issues (advisory): {PLAN_UPDATE_CONTEXT}

Hard guardrails:
- NEVER modify CODEOWNERS-protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`, `.github/CODEOWNERS`).
- Never spoil lesson answers or pattern details in the PR body or `changes/` summary (owner plays lessons unspoiled).

Steps:
1. Inline kaizen: if the session hit any small friction in `scripts/workflows/author-unit.py`, `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`, skills, compiler sanity checks (`scripts/compile-*.ts`), or docs, fix it inline in this same PR (keeping `npm run check` green and never touching protected paths).
2. Write `{changes_path}` matching `ChangeEntryYamlSchema` (`src/contract/changes.ts`):
   - `date: "{today_str}"`
   - `timestamp: "{timestamp_str}"`
   - `summary`: concise lowercase summary of shipping `{COURSE}` unit {UNIT} (and saving reusable `scripts/workflows/author-unit.py` or inline kaizen improvements if present/modified).
   - `feedbackIds: []`
   - `placeholders: []`
3. Update `roadmap/plan.yaml` and run `npm run compile-roadmap`:
   - Read `roadmap/plan.yaml` and `scripts/compile-roadmap.ts`.
   - Find the `roadmapItems` entry covering `{COURSE}` Unit {UNIT} (e.g. `p3-drum-unit-1` for `drum-sequencing` unit 1, or matching unit item) and set `status: done`.
   - If a numbered session in `sessions` covers that roadmap item (e.g. `session-8` for `drum-sequencing` unit 1):
     - Set that session's `status: done` and `completedAt: "{today_str}"`.
     - If another incomplete session exists after it, set that next session's `status: next` and update `nextSessionId` to it; if ALL sessions are now `done`, leave `nextSessionId` pointing to that completed last session so `compile-roadmap` passes validation.
   - Update `updatedAt: "{today_str}"` and update `currentPhase` cleanly.
   - Run `npm run compile-roadmap` (this generates `public/roadmap.json` and `src/generated/roadmap.json`).
4. Run full CI verification:
   - `npm run check` (allowlist, curriculum/changes/roadmap compilers, `tsc --noEmit`, unit tests)
   - `npm run build`
   - `npm run test:smoke` (Playwright smoke + e2e on both `pixel-11-pro` and `narrow-360`)
   - IMPORTANT: When retiring Phase 0's `placeholder-loop` / `pulse-check` on Unit 1, check if any UNPROTECTED tests (`tests/unit/**` or `tests/e2e/**`) fail ONLY because they hardcoded `placeholder-loop` or `pulse-check`. If so, update those unprotected tests to resolve the first active lesson/concept dynamically from `curricula/` or `src/generated/course.json` (matching the pattern in `tests/smoke/phase0.spec.ts`), then re-run `npm run check`, `npm run build`, and `npm run test:smoke` until 100% green. NEVER edit `tests/smoke/**`, `playwright.config.ts`, or `.github/**`.
5. If `DRY_RUN_PR` is False:
   - Create branch `{default_branch}` from current HEAD (if already on a non-main branch, keep it; if `{default_branch}` already exists, append `-2`).
   - Stage all intended files (`scripts/workflows/author-unit.py` if present/modified, any inline kaizen edits to skills/docs/compiler checks, `curricula/`, `{changes_path}`, `roadmap/plan.yaml`, `public/roadmap.json`, and any updated unprotected `tests/unit/` or `tests/e2e/` files).
   - Verify `git diff --cached --name-only` contains ZERO protected paths (`tests/smoke/`, `playwright.config.ts`, `.github/`).
   - Commit and push: `git push -u origin <branch>`.
   - Open a PR to `main` via `gh pr create --base main --title "..." --body "..."` (keep PR body spoiler-free: mention unit title, lesson/pool count, blind QA pass, CI/Playwright pass, roadmap/ledger bookkeeping, and include `Closes #<N>` for any actionable `plan-update` issue fully addressed by this PR, without spoiling individual answers).
   - Record the new PR number under `prNumbers` on the completed roadmap item (and its covering session, if any) in `roadmap/plan.yaml`, run `npm run compile-roadmap`, re-run `npm run check`, commit `roadmap/plan.yaml` + `public/roadmap.json`, and push.
   - Enable auto-merge: run `gh pr merge <prNumber> --auto --squash --delete-branch` (if `--delete-branch` fails because repo auto-deletes branches, fall back to `gh pr merge <prNumber> --auto --squash`).
6. Return `{{"branch": ..., "prNumber": ..., "prUrl": ..., "autoMergeEnabled": ..., "checksSummary": ...}}` via `finish`."""

ship_result = await agent(
    ship_prompt,
    schema=SHIP_SCHEMA,
    role=f"Ship {COURSE} unit {UNIT} PR",
)

log(
    f"Shipped {COURSE} Unit {UNIT}: PR #{ship_result['prNumber']} "
    f"({ship_result['prUrl']}), auto-merge={ship_result['autoMergeEnabled']}"
)
log(f"Checks: {ship_result['checksSummary']}")
print(json.dumps(ship_result, indent=2))

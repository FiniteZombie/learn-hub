"""Reusable multi-agent curriculum unit authoring workflow for learn-hub.

Runs via Antigravity's `run_workflow` tool with Args such as:
    {"course": "drum-sequencing", "unit": 1}
    {"course": "drum-sequencing", "units": [2, 3, 4, 5]}

Optional Args:
    skipGate (bool, default False)       - Skip open `plan-update` issue lookup.
    dryRunPr (bool, default False)       - Commit locally per unit without pushing or opening PRs.
    waitForMerge (bool, default True)    - Wait for each unit PR to merge before starting the next unit.
    mergeTimeoutSec (int, default 900)   - Max seconds to wait for a unit PR to merge.
    mergePollSec (int, default 20)       - Poll interval (clamped >= 60s when falling back to agent polling).

Phases per unit:
    0. plan-update-notes - Check open `plan-update` GitHub issues as advisory context (no hard stop gate).
    1. plan-unit         - Update course.yaml + ids.ledger.json and return per-file briefs.
    2. author-yamls      - Parallel fresh agents author & single-file validate each YAML.
    3. blind-pedagogy-qa - Combined compile + budgeted blind flash critics + targeted fixes.
    4. ship-pr           - Full CI + Playwright, changes/, roadmap update, PR + auto-merge (or dry-run commit).
    5. wait-merge        - (Multi-unit live mode) Poll PR until merged before syncing main for next unit.
"""

import asyncio
import json
import os
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

GITHUB_REPO = "FiniteZombie/learn-hub"
FALLBACK_GH_PATH = "/opt/antigravity/bin/gh"
TERMINAL_FAILURE_CONCLUSIONS = {"FAILURE", "TIMED_OUT", "ACTION_REQUIRED"}
NON_TERMINAL_STATUSES = {
    "QUEUED",
    "IN_PROGRESS",
    "PENDING",
    "WAITING",
    "REQUESTED",
    "EXPECTED",
}


def parse_workflow_args(raw_args: dict) -> dict:
    """Validate and normalize single-unit or multi-unit workflow arguments."""
    course = str(raw_args.get("course", "drum-sequencing")).strip()
    if not course:
        raise ValueError("Args['course'] must be a non-empty course directory name.")

    has_unit = "unit" in raw_args
    has_units = "units" in raw_args
    if has_unit and has_units:
        raise ValueError("Specify either Args['unit'] or Args['units'], not both.")

    if has_units:
        raw_units = raw_args["units"]
        if not isinstance(raw_units, list) or len(raw_units) == 0:
            raise ValueError("Args['units'] must be a non-empty list of integers >= 1.")
        units: list[int] = []
        for entry in raw_units:
            if isinstance(entry, bool) or not isinstance(entry, int):
                raise ValueError(
                    f"Args['units'] entries must be integers (not bool), got {entry!r}."
                )
            if entry < 1:
                raise ValueError(f"Args['units'] entries must be >= 1, got {entry}.")
            units.append(entry)
        if len(units) != len(set(units)) or units != sorted(units):
            raise ValueError(
                f"Args['units'] must be strictly ascending with no duplicates, got {units}."
            )
    elif has_unit:
        raw_unit = raw_args["unit"]
        if isinstance(raw_unit, bool) or not isinstance(raw_unit, int):
            raise ValueError(
                f"Args['unit'] must be an integer (not bool), got {raw_unit!r}."
            )
        if raw_unit < 1:
            raise ValueError(f"Args['unit'] must be >= 1, got {raw_unit}.")
        units = [raw_unit]
    else:
        units = [1]

    skip_gate = bool(raw_args.get("skipGate", False))
    dry_run_pr = bool(raw_args.get("dryRunPr", False))
    wait_for_merge = bool(raw_args.get("waitForMerge", True))

    raw_timeout = raw_args.get("mergeTimeoutSec", 900)
    if isinstance(raw_timeout, bool) or not isinstance(raw_timeout, int) or raw_timeout < 1:
        raise ValueError(
            f"Args['mergeTimeoutSec'] must be a positive integer, got {raw_timeout!r}."
        )
    raw_poll = raw_args.get("mergePollSec", 20)
    if isinstance(raw_poll, bool) or not isinstance(raw_poll, int) or raw_poll < 1:
        raise ValueError(
            f"Args['mergePollSec'] must be a positive integer, got {raw_poll!r}."
        )

    if len(units) > 1 and not dry_run_pr and not wait_for_merge:
        raise ValueError(
            "Multi-unit live runs require waitForMerge=True so later units branch off merged main "
            "without concept/ledger conflicts."
        )

    single_unit_mode = len(units) == 1 and not has_units
    return {
        "course": course,
        "units": units,
        "single_unit_mode": single_unit_mode,
        "skip_gate": skip_gate,
        "dry_run_pr": dry_run_pr,
        "wait_for_merge": wait_for_merge,
        "merge_timeout_sec": raw_timeout,
        "merge_poll_sec": raw_poll,
    }


def resolve_gh_binary() -> str | None:
    """Resolve gh CLI on PATH or at the remote VM plugin bin location."""
    found = shutil.which("gh")
    if found:
        return found
    if os.access(FALLBACK_GH_PATH, os.X_OK):
        return FALLBACK_GH_PATH
    return None


def classify_pr_poll_state(
    pr_data: dict,
    prev_head_oid: str | None,
    consecutive_cancelled_polls: int,
) -> tuple[str, str, str, int]:
    """Classify a `gh pr view` poll snapshot.

    Returns (action, detail, head_oid, new_consecutive_cancelled_polls) where action is one of:
      - "merged": PR merged cleanly.
      - "failed": PR closed or CI hit a terminal failure (or persisted CANCELLED for >= 2 polls on the same SHA).
      - "pending": Still waiting on CI or auto-merge.
    """
    state = str(pr_data.get("state") or "").upper()
    head_oid = str(pr_data.get("headRefOid") or "")

    if state == "MERGED":
        return ("merged", f"mergedAt={pr_data.get('mergedAt')}", head_oid, 0)
    if state == "CLOSED":
        return ("failed", "PR was closed without merging.", head_oid, 0)

    checks = pr_data.get("statusCheckRollup") or []
    any_non_terminal = False
    any_success = False
    cancelled_names: list[str] = []

    for item in checks:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or item.get("context") or "check")
        status = str(item.get("status") or item.get("state") or "").upper()
        conclusion = str(item.get("conclusion") or "").upper()

        if conclusion in TERMINAL_FAILURE_CONCLUSIONS:
            return ("failed", f"CI check '{name}' ended with {conclusion}.", head_oid, 0)
        if not conclusion and status in {"FAILURE", "ERROR"}:
            return ("failed", f"CI status '{name}' ended with {status}.", head_oid, 0)

        if status in NON_TERMINAL_STATUSES:
            any_non_terminal = True
        elif conclusion == "SUCCESS" or (not conclusion and status == "SUCCESS"):
            any_success = True
        elif conclusion == "CANCELLED":
            cancelled_names.append(name)

    # Reset counter whenever headRefOid advances, any check is still running, or any check succeeded.
    base_count = consecutive_cancelled_polls if head_oid == prev_head_oid else 0
    if any_non_terminal or any_success or not cancelled_names:
        return ("pending", f"state={state or 'OPEN'}, checks={len(checks)}", head_oid, 0)

    # Guard against transient ci.yml cancel-in-progress when Commit 2 pushes prNumbers.
    new_count = base_count + 1
    if new_count >= 2:
        return (
            "failed",
            f"CI checks remained CANCELLED for {new_count} consecutive polls on {head_oid or 'unknown SHA'}: {', '.join(cancelled_names)}",
            head_oid,
            new_count,
        )
    return (
        "pending",
        f"CANCELLED observed on {head_oid or 'unknown SHA'} (guard {new_count}/2): {', '.join(cancelled_names)}",
        head_oid,
        new_count,
    )


def has_needs_you_label(item: dict) -> bool:
    for lbl in item.get("labels") or []:
        name = lbl.get("name", "") if isinstance(lbl, dict) else str(lbl)
        if name == "needs-you":
            return True
    return False


def run_cmd(
    cmd: list[str], *, cwd: Path, check: bool = True
) -> subprocess.CompletedProcess:
    exe = shutil.which(cmd[0])
    if exe is None:
        raise FileNotFoundError(f"Executable not found on PATH: {cmd[0]}")
    argv = [exe, *cmd[1:]]
    if os.name == "nt" and exe.lower().endswith((".cmd", ".bat")):
        argv = ["cmd", "/c", *argv]
    proc = subprocess.run(
        argv,
        cwd=str(cwd),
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


def list_research_files(repo_root: Path, research_dir: Path) -> list[str]:
    if not research_dir.exists():
        return []
    return sorted(
        p.relative_to(repo_root).as_posix()
        for p in research_dir.rglob("*")
        if p.is_file()
    )


def write_yaml_file(repo_root: Path, rel_path: str, content: str) -> Path:
    normalized = rel_path.replace("\\", "/").lstrip("./")
    target = (repo_root / normalized).resolve()
    try:
        target.relative_to(repo_root.resolve())
    except ValueError as exc:
        raise RuntimeError(f"Refusing to write outside repo root: {rel_path}") from exc
    target.parent.mkdir(parents=True, exist_ok=True)
    text = content.replace("\r\n", "\n")
    if not text.endswith("\n"):
        text += "\n"
    target.write_text(text, encoding="utf-8")
    return target


def sync_main_branch(repo_root: Path) -> None:
    """Verify clean tree and fast-forward local `main` to `origin/main`."""
    dirty = run_cmd(["git", "status", "--porcelain"], cwd=repo_root).stdout.strip()
    if dirty:
        raise RuntimeError(
            f"Refusing to sync main with a dirty working tree:\n{dirty}"
        )
    run_cmd(["git", "fetch", "origin", "main"], cwd=repo_root)
    run_cmd(["git", "checkout", "main"], cwd=repo_root)
    run_cmd(["git", "pull", "--ff-only", "origin", "main"], cwd=repo_root)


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

AUTHOR_FILE_SCHEMA = {
    "type": "object",
    "required": ["path", "content"],
    "properties": {
        "path": {"type": "string"},
        "content": {"type": "string"},
    },
}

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

PR_POLL_SCHEMA = {
    "type": "object",
    "required": ["state", "headRefOid", "statusCheckRollup"],
    "properties": {
        "state": {"type": "string"},
        "mergedAt": {"anyOf": [{"type": "string"}, {"type": "null"}]},
        "headRefOid": {"type": "string"},
        "statusCheckRollup": {"type": "array", "items": {"type": "object"}},
    },
}


async def fetch_plan_update_context(repo_root: Path, skip_gate: bool) -> str:
    if skip_gate:
        log("Plan-update advisory check skipped via Args['skipGate']=True.")
        return "(none)"

    gh_bin = resolve_gh_binary()
    if gh_bin:
        gate_proc = run_cmd(
            [
                gh_bin,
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
            ],
            cwd=repo_root,
        )
        open_plan_updates = json.loads(gate_proc.stdout or "[]")
    else:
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
    if not open_plan_updates:
        log("No open plan-update issues.")
        return "(none)"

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
    plan_update_context = "\n".join(context_parts)
    log("Open plan-update issue(s) (advisory, non-blocking):\n" + plan_update_context)
    return plan_update_context


async def wait_for_pr_merge(
    *,
    repo_root: Path,
    course: str,
    pr_number: int,
    pr_url: str,
    timeout_sec: int,
    poll_sec: int,
    completed_prs: list[dict],
    remaining_units: list[int],
) -> None:
    gh_bin = resolve_gh_binary()
    effective_poll_sec = poll_sec if gh_bin else max(poll_sec, 60)
    deadline = time.monotonic() + timeout_sec
    prev_head_oid: str | None = None
    consecutive_cancelled = 0

    def format_resume_error(reason: str) -> str:
        resume_payload = json.dumps({"course": course, "units": remaining_units})
        completed_summary = json.dumps(completed_prs)
        return (
            f"PR #{pr_number} ({pr_url}) did not merge: {reason}\n"
            f"Completed PRs so far: {completed_summary}\n"
            f"Resume remaining units with Args: {resume_payload}"
        )

    log(
        f"Waiting for PR #{pr_number} ({pr_url}) to merge "
        f"(timeout={timeout_sec}s, poll={effective_poll_sec}s, via={'gh' if gh_bin else 'agent'})..."
    )

    while True:
        if gh_bin:
            proc = run_cmd(
                [
                    gh_bin,
                    "pr",
                    "view",
                    str(pr_number),
                    "-R",
                    GITHUB_REPO,
                    "--json",
                    "state,mergedAt,headRefOid,statusCheckRollup",
                ],
                cwd=repo_root,
            )
            pr_data = json.loads(proc.stdout or "{}")
        else:
            pr_data = await agent(
                f"Run `gh pr view {pr_number} -R {GITHUB_REPO} "
                "--json state,mergedAt,headRefOid,statusCheckRollup` "
                "and return the parsed JSON object via `finish`.",
                schema=PR_POLL_SCHEMA,
                role=f"Poll PR #{pr_number} merge status",
                model="flash_lite",
            )

        action, detail, prev_head_oid, consecutive_cancelled = classify_pr_poll_state(
            pr_data, prev_head_oid, consecutive_cancelled
        )
        if action == "merged":
            log(f"PR #{pr_number} merged cleanly ({detail}).")
            return
        if action == "failed":
            raise RuntimeError(format_resume_error(detail))

        remaining_sec = deadline - time.monotonic()
        if remaining_sec <= 0:
            raise RuntimeError(
                format_resume_error(
                    f"timed out after {timeout_sec}s (last status: {detail})"
                )
            )
        log(f"  PR #{pr_number} still pending ({detail}); sleeping {min(effective_poll_sec, int(remaining_sec))}s...")
        await asyncio.sleep(min(effective_poll_sec, max(1.0, remaining_sec)))


async def author_one_unit(
    *,
    repo_root: Path,
    course: str,
    unit: int,
    multi_unit_run: bool,
    skip_gate: bool,
    dry_run_pr: bool,
    research_hint: str,
) -> dict:
    def unit_phase(name: str) -> None:
        phase(f"unit-{unit}-{name}" if multi_unit_run else name)

    # -----------------------------------------------------------------------
    # Phase 0: Plan-update advisory notes
    # -----------------------------------------------------------------------
    unit_phase("plan-update" if multi_unit_run else "plan-update-notes")
    log(f"Authoring course='{course}', unit={unit} in {repo_root}")
    plan_update_context = await fetch_plan_update_context(repo_root, skip_gate)

    # -----------------------------------------------------------------------
    # Phase 1: Plan unit, update course.yaml + ids.ledger.json
    # -----------------------------------------------------------------------
    unit_phase("plan-unit")

    plan_prompt = f"""Plan Unit {unit} for course `{course}` in learn-hub and prepare course metadata + ID ledger.

Open plan-update issues (advisory — fold relevant actionable items in inline; skip needs-you): {plan_update_context}

Read these files first:
- `curricula/{course}/blueprint.md`
- Research files: {research_hint}
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- `.agents/skills/curriculum-architect/SKILL.md`
- `.agents/rules/schema-governance.md`
- `src/contract/index.ts`, `src/contract/blocks.ts`, `src/contract/pattern.ts`, `src/contract/curriculum.ts`
- `curricula/{course}/course.yaml`
- `curricula/ids.ledger.json`

Tasks:
1. If any actionable open `plan-update` issues are listed above, inspect each relevant one via `gh issue view <N> -R {GITHUB_REPO} --comments` and incorporate relevant adjustments inline into this unit's plan, `course.yaml`, blueprint/docs, or per-file briefs (skip `needs-you` issues).
2. Update `curricula/{course}/course.yaml` for Unit {unit} strictly following `blueprint.md`:
   - If Unit {unit} is Unit 1 and Phase 0 placeholder entries (`unit-0-placeholder`, concept `pulse-check`, lesson `placeholder-loop`) are present:
     - Replace `unit-0-placeholder` and `pulse-check` with Unit 1's real concepts and unit entry, and update the top-level course `summary` so it describes the real course (lowercase).
     - Remove the placeholder YAML files `curricula/{course}/lessons/placeholder-loop.yaml` and `curricula/{course}/pools/pulse-check.yaml` if they exist.
   - If Unit {unit} > 1 (or earlier real units already exist): preserve all existing real concepts and units, add Unit {unit}'s concepts and unit entry without modifying earlier units, and remove any matching entry (same `id`) from `upcomingUnits` in `curricula/{course}/course.yaml` so `compile-curriculum` passes without collision errors.
3. Update `curricula/ids.ledger.json`:
   - If `pulse-check` or `placeholder-loop` are currently in active `concepts` / `lessons` and are being retired by Unit 1: move `pulse-check` into `retired.concepts` and `placeholder-loop` into `retired.lessons` (never delete or reuse them).
   - Add every new Unit {unit} `conceptId` to `concepts` and every new Unit {unit} `lessonId` to `lessons` (no duplicates).
4. Do NOT author the lesson YAML or pool YAML files yet (Phase 2 authors them in parallel).
5. Return a complete, self-contained plan via `finish` matching the schema:
   - `path` values MUST be repo-relative POSIX paths:
     - lessons: `curricula/{course}/lessons/<lessonId>.yaml`
     - pools: `curricula/{course}/pools/<conceptId>.yaml`
   - Every lesson `brief` MUST be completely self-contained for an isolated authoring agent:
     - Exact `id`, `title` (lowercase), `summary` (lowercase), `estimatedMinutes`, `teaches`, `uses`.
     - Exact globally unique step ID prefix (`<lessonId>-s1-...`, `<lessonId>-s2-...`, etc.) so parallel authors can never collide on `step.id`.
     - Exact step-by-step block sequence from `blueprint.md` (use real `feel_matcher` where specified since RFC-002 is shipped!), musical patterns/anchors, BPM/swing values, track locking/starter specs, `judge` arrays, required snake_case `diagnosticTag`s on every distractor (and NEVER on `correctOptionId`), and any honest scope-boundary note.
     - Use interactive `step_sequencer_16` (`allowPlayTarget: false` or `true`) for any 4×4 grid-placement check; forbid verbal `row X, col Y` / `cols 2 & 4` `multiple_choice` options and forbid calling `patternPreview` (a 1×16 horizontal strip) a `"4x4"` grid.
     - For any comparative `multiple_choice` step (diagnosing *why* a subdivision/velocity/ghost/dropout change alters feel), specify a 2-bar contrast clip (`bars: 2`, `tracks` = baseline bar 1, `bar2Tracks` = shifted bar 2, `resolveDownbeat: false` for side-by-side state contrasts or `true` for turnarounds) with explicit `"in this 2-bar clip, ... bar 2 vs bar 1"` wording—or switch to `audio_ab_compare`.
     - Respect 7-voice unmasking (`kick < tom < rim < snare < clap < hat`/`open_hat`, zero simultaneous `open_hat` + `hat` on the same step, `g` ghosts placed off same-step `X` low/mid masks, contrasted layered voices at `x`/`X`) and pacing (`<= 2` consecutive identical graded block types except a brisk 2–3 step `audio_ab_compare` burst, zero back-to-back `markdown_callout`).
   - Every pool `brief` MUST be completely self-contained for an isolated authoring agent:
     - Exact `conceptId`, target item count (4-6 items per blueprint), exact globally unique item ID prefix (`<conceptId>-p1-...`, `<conceptId>-p2-...`, etc.).
     - Exact block mix and safe `variation` ranges from `blueprint.md` (`kits: ["808"]`; never set `variation.bpm` on `feel_matcher` when `bpm` is judged or on BPM-band `multiple_choice`/`audio_ab_compare` `focusTag: tempo`; never set `variation.swing` on `feel_matcher` when `swing` is judged or on `audio_ab_compare` `focusTag: swing` or across straight/swung boundaries).
     - Explicitly forbid verbal grid-coordinate MC labels, `"4x4"` wording on `patternPreview`, and comparative single-clip MC wording without `bar2Tracks`.
     - Explicit note of the paired teaching lesson's exact patterns/tempos so the pool author invents UNSEEN patterns (never copy-pasted from the teaching lesson).

Verify your edits to `curricula/{course}/course.yaml` and `curricula/ids.ledger.json` are valid YAML/JSON before calling `finish`."""

    plan = await agent(
        plan_prompt,
        schema=PLAN_SCHEMA,
        role=f"Plan {course} unit {unit}",
    )

    lessons = plan["lessons"]
    pools = plan["pools"]
    log(
        f"Planned {plan['unitId']} ({plan['unitTitle']}): "
        f"{len(lessons)} lesson(s), {len(pools)} pool(s)."
    )

    # -----------------------------------------------------------------------
    # Phase 2: Parallel isolated YAML authoring with single-file compiler checks
    # -----------------------------------------------------------------------
    unit_phase("author-yamls")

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
- Research files: {research_hint}

Self-contained brief for `{target_path}`:
{task['brief']}

Hard requirements:
1. Follow `src/contract/` Zod schemas and `scripts/compile-curriculum.ts` sanity rules strictly:
   - Every drum track string is 16 steps (`X`, `x`, `g`, `.`) with optional `|` beat separators (e.g. `"X...|X...|X...|X..."`).
   - Cap active tracks at `<= 4` per step (union across `targetTracks`, `starterTracks`, `bar1Context` or `tracks`/`bar2Tracks`).
   - **7-voice audio clarity & 2-bar spec:**
     - Zero simultaneous `open_hat` + `hat` hits on the exact same step index (`hat` fires after `open_hat` and mutes it immediately).
     - `bar2Tracks` requires `bars >= 2` and must differ from `tracks` — exception: in a 2-bar `audio_ab_compare` contrasting a static repeat against a `resolveDownbeat: true` variation/fill, explicitly set `bar2Tracks` equal to `tracks` with `bars: 2` and `resolveDownbeat: true` on the static-repeat clip so both clips play matching 33-step resolutions (`src/audio/transport.ts` forces `resolveDownbeat: false` whenever `bar2Tracks` is omitted).
     - Keep contrasted layered voices (`clap`/`rim` over `snare`, `tom` over `kick`) at `x`/`X`, and place `g` ghost hits on unmasked weak slots rather than directly underneath a same-step `X` low/mid voice (`kick`, `tom`, `rim`, `snare`, `clap`).
     - On `audio_ab_compare`: clips must be non-silent and distinct; `focusTag: tempo` requires `>= 10%` BPM separation and no `variation.bpm`; `focusTag: swing` requires `>= 0.35` swing delta, at least one odd-step (`e`/`a`) hit on every clip with `swing > 0`, and no `variation.swing`; `focusTag: velocity` requires a shared hit step with different velocity tokens; `focusTag: ghost_note` requires `g` in the correct clip.
   - On `step_sequencer_16`: `starterTracks` and `bar1Context` keys must exist in `targetTracks`; `lockedTracks` must exist in `targetTracks`, match `starterTracks` if provided, and leave `>= 1` editable track; initial editable grid must NOT already equal `targetTracks`; `judge` including `velocity` requires `>= 2` distinct non-rest velocity tokens (`X`/`x`/`g`) on editable `targetTracks`; prompts must be concise lowercase (`<= 18` words, max 2 mobile lines).
   - On `feel_matcher`: when `bpm` is judged, `bpmTolerance` (or default `max(8, round(targetBpm*0.08))`) must be `>= max(5, round(targetBpm*0.06))` and `|initialBpm - targetBpm| > tolerance`; when `bpm` is NOT judged, `initialBpm == targetBpm`; when `swing` is judged, `targetSwingPreset != initialSwingPreset`, both in `swingPresets`, and pattern must contain at least one odd-step (`e`/`a`, 0-based odd index) hit; when `swing` is NOT judged, `initialSwingPreset == targetSwingPreset`; pool items cannot set `variation.bpm` when `bpm` is judged or `variation.swing` when `swing` is judged; prompts `<= 18` words.
   - On `multiple_choice`: `shuffleOptions: true`, 2-6 unique option IDs and unique labels, snake_case `diagnosticTag` (`^[a-z0-9_]+$`) on EVERY wrong option and NEVER on `correctOptionId`, no duplicate options.
     - FORBIDDEN: verbal `row X, col Y` / `cols 2 & 4` labels in options (use `step_sequencer_16` for 4×4 placement).
     - FORBIDDEN: calling `patternPreview` (a 1×16 horizontal beat strip) a `"4x4"` grid or referencing row/col coordinates in prompt, hints, options, or explanation.
     - FORBIDDEN: comparative wording (`"... than ..."`, `"vs"`, `"compared to"`, `"bar 2"`) on single-bar `audio` without `bar2Tracks` — use a genuine 2-bar contrast clip (`bars: 2`, `bar2Tracks !== tracks`, `resolveDownbeat: false` for side-by-side state contrasts, bar-explicit copy) or `audio_ab_compare`.
   - Lowercase for all user-facing titles, labels, prompts, option labels, and explanations (except uppercase velocity token `X` when referring to the accent symbol).
   - Colorblind-safe copy only: never rely on red vs green wording.
   - Hint & learner-copy clarity: never leak 0-based code indexing ("odd steps") into learner-facing copy for `e`/`a` 16ths (say "weak `e`/`a` 16ths"), and never spoil answers in `hints` by naming `clip a`/`clip b` or exact winning option/preset labels.
   - Sound-before-symbol pacing (zero back-to-back `markdown_callout`, `<= 2` consecutive identical graded block types except a 2–3 step `audio_ab_compare` burst), zero spoilers/contradictions, realistic musical drum patterns, and genuinely unseen patterns in review pools.
2. Write the file to `{target_path}` and validate ONLY this single file using:
   `node scripts/compile-curriculum.ts --check-file {target_path}`
   (Do NOT run whole-course `npm run compile-curriculum` because sibling files are authored in parallel.)
3. Fix BOTH hard errors AND any `[warn]` lines printed by `--check-file` until it exits 0 with `OK ...` and zero warnings.
4. Return `{{"path": "{target_path}", "content": "<exact full UTF-8 YAML content of the file>"}}` via `finish`."""

        return agent(
            prompt,
            schema=AUTHOR_FILE_SCHEMA,
            role=f"Author {kind} {item_id}",
        )

    authored_files = await parallel(author_tasks, make_author_agent)

    for task, item in zip(author_tasks, authored_files):
        written = write_yaml_file(repo_root, task["path"], item["content"])
        log(
            f"Wrote {written.relative_to(repo_root).as_posix()} ({len(item['content'])} chars)"
        )

    # -----------------------------------------------------------------------
    # Phase 3: Combined compile + budgeted blind pedagogy QA + targeted fixes
    # -----------------------------------------------------------------------
    unit_phase("blind-pedagogy-qa")

    async def ensure_combined_compile(max_attempts: int = 2) -> None:
        for attempt in range(1, max_attempts + 1):
            proc = run_cmd(
                ["npm", "run", "compile-curriculum"], cwd=repo_root, check=False
            )
            if proc.returncode == 0:
                log(proc.stdout.strip() or "npm run compile-curriculum passed.")
                if proc.stderr.strip():
                    log(proc.stderr.strip())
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
                f"""`npm run compile-curriculum` failed on the combined `{course}` Unit {unit} workspace with these errors:

```text
{err_output}
```

Inspect only the files mentioned in the errors (and `curricula/{course}/course.yaml` / `curricula/ids.ledger.json` if relevant), fix every compiler error and warning cleanly while preserving pedagogy and contract rules, and verify `npm run compile-curriculum` exits 0. Return a brief summary of fixes via `finish`.""",
                schema={"type": "string"},
                role=f"Fix compile errors ({attempt})",
            )

    await ensure_combined_compile()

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

Audit `{path_str}` ({kind}) for course `{course}` Unit {unit}.

Read these files first:
- `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`
- Research files: {research_hint}
- `curricula/{course}/blueprint.md` (Unit {unit} section)
- Target YAML to audit: `{path_str}`
{paired_instruction}

Check every concrete criterion:
1. Sound-before-symbol pacing (lessons): ear discrimination / listening before naming/theory; concise mobile copy; lowercase UI labels.
2. Musical realism & acoustic clarity: every 16-step pattern string matches what its prompt and explanation actually describe (verify exact beat/subdivision indices: 0-based 0,4,8,12 = beats 1,2,3,4; 2,6,10,14 = `&`; odd indices = `e`/`a`); `open_hat` choke hits actually close within 1-2 steps when described; ZERO simultaneous `open_hat` + `hat` collisions on the same step; `g` ghost hits are not masked under same-step `X` low/mid hits (`kick`, `tom`, `rim`, `snare`, `clap`); contrasted layered voices (`clap`/`rim` over `snare`) use `x`/`X`; voice descriptions match pure-synth character; tempos and swing values are musically realistic and JND-safe (`>= 10%` tempo separation on A/B tempo checks, `>= 0.35` swing delta + odd-step hits on every `swing > 0` clip in A/B swing checks).
3. Visual/audio-copy alignment & distractors: fail any `multiple_choice` with verbal `row X, col Y` / `cols 2 & 4` labels, `"4x4"` wording alongside `patternPreview` (1×16 strip), missing `diagnosticTag` on wrong options or stray `diagnosticTag` on `correctOptionId`, `shuffleOptions: false`, or comparative prompt wording on a 1-bar/identical-repeat `audio` clip; explanations never contradict the audio/pattern or spoil answers prematurely.
4. Review pool quality (pools): 4-6 varied items using unseen patterns (not copy-pasted from the paired teaching lesson), safe `variation` ranges (no BPM jitter on BPM-band checks or `focusTag: tempo` ABs, no swing jitter on `focusTag: swing` ABs or across straight/swung boundaries, `kits: ["808"]`).
5. Colorblind-safe wording & honest scope: no red-vs-green reliance, no contradictions between prompt, target pattern, hints, and explanation.
6. Pacing & anti-duplication: flag back-to-back `markdown_callout`, `> 2` consecutive identical graded block types (other than a brisk 2–3 step `audio_ab_compare` burst), `> 18`-word `step_sequencer_16`/`feel_matcher` prompts, or adjacent sequencer steps duplicating the exact same target tap.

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
2. Whenever a fix swaps block types (e.g., `multiple_choice` -> `step_sequencer_16`), re-check lesson pacing (`<= 2` consecutive identical graded block types, zero back-to-back `markdown_callout`, zero duplicate adjacent sequencer taps).
3. Write the updated YAML to `{path_str}` and validate with:
   `node scripts/compile-curriculum.ts --check-file {path_str}`
   until it exits 0 with ZERO errors and ZERO `[warn]` lines.
4. Return `{{"path": "{path_str}", "content": "<exact full UTF-8 YAML content>"}}` via `finish`."""

        return agent(
            prompt,
            schema=AUTHOR_FILE_SCHEMA,
            role=f"Fix {kind} {target['id']}",
        )

    async def run_blind_qa(scope):
        max_rounds = 3
        pending = list(qa_targets)

        for round_idx in range(1, max_rounds + 1):
            log(
                f"Blind pedagogy QA round {round_idx}: auditing {len(pending)} file(s)..."
            )
            results = await parallel(pending, make_blind_critic)

            failed = []
            for target, res in zip(pending, results):
                defects = [
                    d.strip() for d in res.get("defects", []) if d and d.strip()
                ]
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
                write_yaml_file(repo_root, target["path"], fixed["content"])
                log(f"Applied fixes to {target['path']}")

            await ensure_combined_compile()
            pending = [pair[0] for pair in failed]

    await with_budget(run_blind_qa, max_agents=30, max_seconds=900)

    # -----------------------------------------------------------------------
    # Phase 4: Full verification, changes/, roadmap update, PR & auto-merge
    # -----------------------------------------------------------------------
    unit_phase("ship-pr")

    now_utc = datetime.now(timezone.utc)
    today_str = now_utc.strftime("%Y-%m-%d")
    timestamp_str = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
    changes_path = f"changes/{course}-unit-{unit}.yaml"
    default_branch = f"feat/{course}-unit-{unit}"

    if multi_unit_run:
        live_branch_instruction = (
            f"Create and checkout branch `{default_branch}` directly off `main` "
            f"(if `{default_branch}` already exists, append `-2`)."
        )
    else:
        live_branch_instruction = (
            f"Create branch `{default_branch}` from current HEAD "
            f"(if already on a non-main branch, keep it; if `{default_branch}` already exists, append `-2`)."
        )

    ship_prompt = f"""Finalize and ship `{course}` Unit {unit} (`{plan['unitId']}`) via a verified PR to `main` with auto-merge enabled.

Context:
- Course: `{course}`
- Unit: {unit} (`{plan['unitId']}` — `{plan['unitTitle']}`)
- Today UTC date: `{today_str}`
- UTC timestamp: `{timestamp_str}`
- Changes file to write: `{changes_path}`
- Suggested branch name: `{default_branch}`
- DRY_RUN_PR: `{dry_run_pr}`
- Multi-unit batch mode: `{multi_unit_run}`
- Open plan-update issues (advisory): {plan_update_context}

Hard guardrails:
- NEVER modify CODEOWNERS-protected paths (`tests/smoke/**`, `playwright.config.ts`, `.github/**`, `.github/CODEOWNERS`).
- Never spoil lesson answers or pattern details in the PR body or `changes/` summary (owner plays lessons unspoiled).

Steps:
1. Inline kaizen: if the session hit any small friction in `scripts/workflows/author-unit.py`, `.agents/skills/curriculum-architect/PEDAGOGY_PLAYBOOK.md`, skills, compiler sanity checks (`scripts/compile-*.ts`), or docs, fix it inline in this same PR (keeping `npm run check` green and never touching protected paths).
2. Write `{changes_path}` matching `ChangeEntryYamlSchema` (`src/contract/changes.ts`):
   - `date: "{today_str}"`
   - `timestamp: "{timestamp_str}"`
   - `summary`: concise lowercase summary of shipping `{course}` unit {unit} (and any inline kaizen improvements if present/modified).
   - `feedbackIds: []`
   - `placeholders: []`
3. Update `roadmap/plan.yaml` and run `npm run compile-roadmap`:
   - Read `roadmap/plan.yaml` and `scripts/compile-roadmap.ts`.
   - Find the `roadmapItems` entry covering `{course}` Unit {unit} (e.g. `p3-drum-unit-1` for `drum-sequencing` unit 1, or matching unit item) and set `status: done`.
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
   - {live_branch_instruction}
   - Stage all intended files (`scripts/workflows/author-unit.py` if present/modified, any inline kaizen edits to skills/docs/compiler checks, `curricula/`, `{changes_path}`, `roadmap/plan.yaml`, `public/roadmap.json`, and any updated unprotected `tests/unit/` or `tests/e2e/` files).
   - Verify `git diff --cached --name-only` contains ZERO protected paths (`tests/smoke/`, `playwright.config.ts`, `.github/`).
   - Commit and push: `git push -u origin <branch>`.
   - Open a PR to `main` via `gh pr create --base main --title "..." --body "..."` (keep PR body spoiler-free: mention unit title, lesson/pool count, blind QA pass, CI/Playwright pass, roadmap/ledger bookkeeping, and include `Closes #<N>` for any actionable `plan-update` issue fully addressed by this PR, without spoiling individual answers).
   - Record the new PR number under `prNumbers` on the completed roadmap item (and its covering session, if any) in `roadmap/plan.yaml`, run `npm run compile-roadmap`, re-run `npm run check`, commit `roadmap/plan.yaml` + `public/roadmap.json`, and push.
   - Enable auto-merge: run `gh pr merge <prNumber> --auto --squash --delete-branch` (if `--delete-branch` fails because repo auto-deletes branches, fall back to `gh pr merge <prNumber> --auto --squash`).
   - Verify `git status --porcelain` is completely empty before calling `finish` (so subsequent multi-unit `sync_main_branch()` never fails on stray files).
   Else (`DRY_RUN_PR` is True):
   - Create and checkout branch `{default_branch}` from current HEAD (if `{default_branch}` already exists, append `-2`), chaining cleanly from any prior unit's committed branch during multi-unit dry runs so Unit {unit + 1} compiles against Unit {unit}'s `course.yaml`, `ids.ledger.json`, and lessons locally.
   - Stage all intended files and verify `git diff --cached --name-only` contains ZERO protected paths (`tests/smoke/`, `playwright.config.ts`, `.github/`).
   - Commit locally (do NOT push, do NOT open a PR, and do NOT edit `prNumbers`).
   - Verify `git status --porcelain` is completely empty before calling `finish`.
   - Return `{{"branch": "<branch>", "prNumber": 0, "prUrl": "", "autoMergeEnabled": false, "checksSummary": "..."}}` via `finish`.
6. Return `{{"branch": ..., "prNumber": ..., "prUrl": ..., "autoMergeEnabled": ..., "checksSummary": ...}}` via `finish`."""

    ship_result = await agent(
        ship_prompt,
        schema=SHIP_SCHEMA,
        role=f"Ship {course} unit {unit} PR",
    )

    log(
        f"Shipped {course} Unit {unit}: branch={ship_result['branch']}, "
        f"PR #{ship_result['prNumber']} ({ship_result['prUrl']}), "
        f"auto-merge={ship_result['autoMergeEnabled']}"
    )
    log(f"Checks: {ship_result['checksSummary']}")
    return ship_result


async def run_workflow_main() -> None:
    cfg = parse_workflow_args(args)
    course = cfg["course"]
    units = cfg["units"]
    single_unit_mode = cfg["single_unit_mode"]
    skip_gate = cfg["skip_gate"]
    dry_run_pr = cfg["dry_run_pr"]
    wait_for_merge = cfg["wait_for_merge"]
    merge_timeout_sec = cfg["merge_timeout_sec"]
    merge_poll_sec = cfg["merge_poll_sec"]
    multi_unit_run = len(units) > 1

    repo_root = Path.cwd()
    course_dir = repo_root / "curricula" / course
    blueprint_path = course_dir / "blueprint.md"
    research_dir = course_dir / "research"

    if not blueprint_path.exists():
        raise RuntimeError(f"Missing course blueprint: {blueprint_path}")

    research_files = list_research_files(repo_root, research_dir)
    research_hint = (
        ", ".join(research_files)
        if research_files
        else "(no files under curricula/<course>/research/)"
    )

    results: list[dict] = []
    for idx, unit in enumerate(units):
        if multi_unit_run and not dry_run_pr:
            log(f"Syncing local main before Unit {unit}...")
            sync_main_branch(repo_root)

        result = await author_one_unit(
            repo_root=repo_root,
            course=course,
            unit=unit,
            multi_unit_run=multi_unit_run,
            skip_gate=skip_gate,
            dry_run_pr=dry_run_pr,
            research_hint=research_hint,
        )
        results.append({"unit": unit, **result} if not single_unit_mode else result)

        if multi_unit_run and not dry_run_pr and wait_for_merge and idx < len(units) - 1:
            phase(f"unit-{unit}-wait-merge")
            await wait_for_pr_merge(
                repo_root=repo_root,
                course=course,
                pr_number=result["prNumber"],
                pr_url=result["prUrl"],
                timeout_sec=merge_timeout_sec,
                poll_sec=merge_poll_sec,
                completed_prs=results,
                remaining_units=units[idx + 1 :],
            )

    if single_unit_mode:
        print(json.dumps(results[0], indent=2))
    else:
        print(
            json.dumps(
                {"course": course, "units": units, "results": results},
                indent=2,
            )
        )


if "args" in globals():
    await run_workflow_main()

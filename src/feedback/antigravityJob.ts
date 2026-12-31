import type { AntigravityJobMode } from './types.ts';

export const ANTIGRAVITY_JOB_MODES: readonly AntigravityJobMode[] = [
  'both',
  'triage',
  'dev',
];

export const ANTIGRAVITY_JOB_MODE_META: Record<
  AntigravityJobMode,
  { label: string; shortDesc: string; recommendedSetup: string }
> = {
  both: {
    label: 'triage + dev',
    shortDesc: 'triage inbox feedback first, then batch-fix open unblocked issues',
    recommendedSetup: 'gemini neon (high) · /swarm',
  },
  triage: {
    label: 'triage only',
    shortDesc: 'classify inbox feedback into github issues and archive to processed/',
    recommendedSetup: 'orchestrator (neon + helium) · single session',
  },
  dev: {
    label: 'dev only',
    shortDesc: 'batch-fix open unblocked github issues in parallel',
    recommendedSetup: 'gemini neon (high) · /swarm',
  },
};

export function buildAntigravityJobPrompt(
  mode: AntigravityJobMode,
  options?: {
    owner?: string;
    repo?: string;
    awaitingTriageIds?: readonly string[];
  },
): string {
  const owner = options?.owner?.trim() || 'FiniteZombie';
  const repo = options?.repo?.trim() || 'learn-hub';
  const targetRepo = `${owner}/${repo}`;
  const awaitingIds = (options?.awaitingTriageIds ?? [])
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
  const awaitingLine =
    awaitingIds.length > 0
      ? `\n\npending awaiting_triage feedback ids: ${awaitingIds.join(', ')}`
      : '';

  if (mode === 'triage') {
    return (
      `follow .agents/skills/feedback-triage/SKILL.md to triage all pending feedback in ${targetRepo}. ` +
      `fetch origin/feedback and inspect every item in inbox/. ` +
      `classify into actionable S/M issues (or backlog for unscheduled epics, needs-you for owner trade-offs), ` +
      `move handled inbox/ folders to processed/, process unhandled owner comments on open issues, and unblock issues whose dep-request PRs merged or closed. ` +
      `do not write app code in this session.` +
      awaitingLine
    );
  }

  if (mode === 'dev') {
    return (
      `/swarm inspect open unblocked github issues on ${targetRepo} (skip needs-you, blocked, and backlog). ` +
      `assign workers cleanly (isolate parallel authors in sibling git worktrees when needed; one PR per issue or shared-component cluster, each with its own changes/<slug>.yaml; inline skill, doc, compiler-check, or playbook kaizen improvements are welcome in the same PR). ` +
      `verify CI and Playwright with @verifier (distinct PLAYWRIGHT_PORT per workspace), and open auto-merge PRs (gh pr merge --auto --squash --delete-branch).`
    );
  }

  return (
    `/swarm first triage all pending items in origin/feedback inbox/ on ${targetRepo} per .agents/skills/feedback-triage/SKILL.md (classify into S/M actionable issues or backlog/needs-you, archive handled items to processed/, process unhandled owner comments, and update blocked issues whose dep-request PRs merged/closed). ` +
    `then inspect open unblocked github issues on ${targetRepo} (skip needs-you, blocked, and backlog). ` +
    `assign workers cleanly (isolate parallel authors in sibling git worktrees when needed; one PR per issue or shared-component cluster, each with its own changes/<slug>.yaml; inline skill, doc, compiler-check, or playbook kaizen improvements are welcome in the same PR), verify CI and Playwright with @verifier (distinct PLAYWRIGHT_PORT per workspace), and open auto-merge PRs (gh pr merge --auto --squash --delete-branch).` +
    awaitingLine
  );
}

export function buildAntigravityDeepLink(prompt: string): string {
  return `antigravity://open?prompt=${encodeURIComponent(prompt)}`;
}

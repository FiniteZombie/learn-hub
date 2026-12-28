import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { RoadmapPlanSchema } from '../src/contract/index.ts';
import type { RoadmapPlan } from '../src/contract/index.ts';

export type CompileRoadmapResult =
  | { ok: true; plan: RoadmapPlan; json: string }
  | { ok: false; errors: string[] };

function checkUnique(values: Array<{ key: string; label: string }>, errors: string[]): Set<string> {
  const seen = new Set<string>();
  for (const { key, label } of values) {
    if (seen.has(key)) {
      errors.push(`Duplicate ${label}: "${key}".`);
    } else {
      seen.add(key);
    }
  }
  return seen;
}

export function validateRoadmapPlan(raw: unknown): { ok: true; plan: RoadmapPlan } | { ok: false; errors: string[] } {
  const parsed = RoadmapPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.length > 0 ? issue.path.join('.') : '(root)'}: ${issue.message}`,
      ),
    };
  }

  const plan = parsed.data;
  const errors: string[] = [];

  const itemIds = checkUnique(
    plan.roadmapItems.map((item) => ({ key: item.id, label: 'roadmap item id' })),
    errors,
  );
  const sessionIds = checkUnique(
    plan.sessions.map((session) => ({ key: session.id, label: 'session id' })),
    errors,
  );
  checkUnique(
    plan.sessions.map((session) => ({ key: String(session.number), label: 'session number' })),
    errors,
  );
  checkUnique(
    plan.setupGroups.map((group) => ({ key: group.id, label: 'setup group id' })),
    errors,
  );
  checkUnique(
    plan.steadyState.map((entry) => ({ key: entry.id, label: 'steady-state entry id' })),
    errors,
  );

  const sessionById = new Map(plan.sessions.map((session) => [session.id, session]));

  const nextSession = sessionById.get(plan.nextSessionId);
  if (!nextSession) {
    errors.push(`nextSessionId "${plan.nextSessionId}" does not match any session id.`);
  }

  const nextMarkedSessions = plan.sessions.filter((session) => session.status === 'next');
  if (nextMarkedSessions.length > 1) {
    errors.push(
      `At most one session may have status "next", found: ${nextMarkedSessions.map((s) => s.id).join(', ')}.`,
    );
  }
  if (nextMarkedSessions.length === 1 && nextMarkedSessions[0]?.id !== plan.nextSessionId) {
    errors.push(
      `Session "${nextMarkedSessions[0]?.id}" has status "next", which does not match nextSessionId "${plan.nextSessionId}".`,
    );
  }

  const hasNonDoneSession = plan.sessions.some((session) => session.status !== 'done');
  if (nextSession && nextSession.status === 'done' && hasNonDoneSession) {
    errors.push(
      `nextSessionId "${plan.nextSessionId}" points to a session with status "done" while incomplete sessions remain.`,
    );
  }

  for (const item of plan.roadmapItems) {
    if (item.sessionId !== undefined && !sessionIds.has(item.sessionId)) {
      errors.push(`roadmapItems.${item.id}: sessionId "${item.sessionId}" does not match any session id.`);
    }
  }

  for (const session of plan.sessions) {
    const seenCovered = new Set<string>();
    for (const roadmapId of session.coversRoadmapIds) {
      if (seenCovered.has(roadmapId)) {
        errors.push(`sessions.${session.id}: duplicate coversRoadmapIds entry "${roadmapId}".`);
      }
      seenCovered.add(roadmapId);
      if (!itemIds.has(roadmapId)) {
        errors.push(
          `sessions.${session.id}: coversRoadmapIds entry "${roadmapId}" does not match any roadmap item id.`,
        );
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, plan };
}

export function compileRoadmap(options: {
  inputPath: string;
  outputPaths?: string[];
}): CompileRoadmapResult {
  const { inputPath, outputPaths = [] } = options;

  if (!existsSync(inputPath)) {
    return { ok: false, errors: [`Roadmap YAML not found: ${inputPath}`] };
  }

  let raw: unknown;
  try {
    raw = parseYaml(readFileSync(inputPath, 'utf8'));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, errors: [`Failed to read or parse ${inputPath}: ${message}`] };
  }

  const validated = validateRoadmapPlan(raw);
  if (!validated.ok) {
    return validated;
  }

  // Deterministic formatting keeps generated JSON diffs clean across machines.
  const json = `${JSON.stringify(validated.plan, null, 2)}\n`;

  for (const outputPath of outputPaths) {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, json, 'utf8');
  }

  return { ok: true, plan: validated.plan, json };
}

function main(): void {
  const rootDir = process.cwd();
  const inputPath = path.join(rootDir, 'roadmap', 'plan.yaml');
  const outputPaths = [
    path.join(rootDir, 'public', 'roadmap.json'),
    path.join(rootDir, 'src', 'generated', 'roadmap.json'),
  ];

  const result = compileRoadmap({ inputPath, outputPaths });
  if (!result.ok) {
    console.error(`Roadmap compile failed (${result.errors.length} error(s)):`);
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  const targets = outputPaths.map((p) => path.relative(rootDir, p)).join(', ');
  console.log(
    `Compiled roadmap (${result.plan.sessions.length} sessions, ${result.plan.roadmapItems.length} items, next=${result.plan.nextSessionId}) -> ${targets}.`,
  );
}

const isCli =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  main();
}

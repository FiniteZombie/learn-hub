import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compileRoadmap, validateRoadmapPlan } from '../../scripts/compile-roadmap.ts';
import type { RoadmapPlan } from '../../src/contract/index.ts';

function makeValidPlan(): RoadmapPlan {
  return {
    version: 1,
    updatedAt: '2026-12-28',
    currentPhase: 'phase 1',
    nextSessionId: 'session-2',
    defaultExecutionAgent: 'Orchestrator (Gemini Neon High + Gemini Helium High)',
    operatingRules: {
      principles: ['hard reset every session'],
      models: [
        {
          role: 'default',
          model: 'Orchestrator (Gemini Neon High + Gemini Helium High)',
          when: 'single-thread work',
        },
      ],
    },
    setupGroups: [
      {
        id: 'setup-core',
        title: 'core setup',
        steps: ['enable auto-merge'],
      },
    ],
    roadmapItems: [
      {
        id: 'item-a',
        title: 'item a',
        phase: 'phase 0',
        status: 'done',
        summary: 'completed item',
        scope: ['built foundation'],
        sessionId: 'session-1',
        docsRefs: ['AGENTS.md'],
        prNumbers: [1],
      },
      {
        id: 'item-b',
        title: 'item b',
        phase: 'phase 1',
        status: 'planned',
        summary: 'next item',
        scope: ['ship unit 1'],
        sessionId: 'session-2',
        docsRefs: [],
      },
    ],
    sessions: [
      {
        id: 'session-1',
        number: 1,
        title: 'first session',
        phase: 'phase 0',
        status: 'done',
        summary: 'did setup',
        where: 'laptop',
        model: 'Orchestrator (Gemini Neon High + Gemini Helium High)',
        ownerNextSteps: [],
        coversRoadmapIds: ['item-a'],
        completedAt: '2026-12-27',
      },
      {
        id: 'session-2',
        number: 2,
        title: 'second session',
        phase: 'phase 1',
        status: 'next',
        summary: 'do next thing',
        where: 'laptop',
        model: 'Gemini Neon (High)',
        command: '/run-workflow',
        prompt: 'line 1\n\nline 2\n',
        ownerNextSteps: ['try it on phone'],
        coversRoadmapIds: ['item-b'],
      },
    ],
    steadyState: [
      {
        id: 'daily-loop',
        title: 'daily loop',
        description: 'flag in-app issues',
        bullets: ['tap Flag'],
      },
    ],
  };
}

describe('compile-roadmap', () => {
  it('compiles the real roadmap/plan.yaml cleanly and matches generated JSON outputs', () => {
    const rootDir = process.cwd();
    const result = compileRoadmap({
      inputPath: path.join(rootDir, 'roadmap', 'plan.yaml'),
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { plan, json } = result;
    assert.equal(plan.version, 1);
    assert.equal(plan.nextSessionId, 'session-10');
    assert.equal(
      plan.defaultExecutionAgent,
      'Orchestrator (Gemini Neon High + Gemini Helium High)',
    );

    const sessionsByNumber = new Map(plan.sessions.map((s) => [s.number, s]));
    for (let n = 1; n <= 9; n += 1) {
      assert.equal(sessionsByNumber.get(n)?.status, 'done', `session ${n} must be done`);
    }
    const session7 = sessionsByNumber.get(7);
    assert.ok(
      session7?.ownerNextSteps.some((step) => step.toLowerCase().includes('pixel')),
      'session 7 must list the Pixel hands-on check in ownerNextSteps',
    );
    const session8 = sessionsByNumber.get(8);
    assert.ok(session8);
    assert.ok(session8.prompt && session8.prompt.includes('author-unit.py'));

    const session9 = sessionsByNumber.get(9);
    assert.ok(session9, 'session 9 must exist');
    assert.equal(session9.status, 'done');
    assert.deepEqual(session9.coversRoadmapIds, ['p3-drum-unit-2']);
    assert.ok(session9.prompt && session9.prompt.includes('author-unit.py'));

    const session10 = sessionsByNumber.get(10);
    assert.ok(session10, 'session 10 must exist');
    assert.equal(session10.status, 'next');
    assert.deepEqual(session10.coversRoadmapIds, ['p3-drum-unit-3']);
    assert.ok(session10.prompt && session10.prompt.includes('author-unit.py'));

    for (let n = 11; n <= 12; n += 1) {
      assert.equal(sessionsByNumber.get(n)?.status, 'planned', `session ${n} must be planned`);
    }

    const nextSession = plan.sessions.find((s) => s.id === plan.nextSessionId);
    assert.ok(nextSession, 'nextSessionId must resolve to an existing session');
    const hasIncompleteSession = plan.sessions.some((s) => s.status !== 'done');
    assert.equal(nextSession.status, hasIncompleteSession ? 'next' : 'done');

    assert.ok(plan.roadmapItems.some((item) => item.phase === 'deferred'));
    assert.ok(plan.roadmapItems.some((item) => item.phase === 'phase 4'));

    const publicJson = readFileSync(path.join(rootDir, 'public', 'roadmap.json'), 'utf8');
    const generatedJson = readFileSync(path.join(rootDir, 'src', 'generated', 'roadmap.json'), 'utf8');
    assert.equal(publicJson, json);
    assert.equal(generatedJson, json);
  });

  it('writes identical deterministic JSON to multiple output paths and preserves prompt newlines', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'learn-hub-roadmap-'));
    try {
      const inputPath = path.join(dir, 'plan.yaml');
      const outA = path.join(dir, 'a', 'roadmap.json');
      const outB = path.join(dir, 'b', 'roadmap.json');
      const valid = makeValidPlan();
      writeFileSync(inputPath, JSON.stringify(valid), 'utf8');

      const result = compileRoadmap({ inputPath, outputPaths: [outA, outB] });
      assert.equal(result.ok, true);
      if (!result.ok) return;

      const textA = readFileSync(outA, 'utf8');
      const textB = readFileSync(outB, 'utf8');
      assert.equal(textA, textB);
      assert.equal(JSON.parse(textA).sessions[1].prompt, 'line 1\n\nline 2\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects duplicate ids and duplicate session numbers', () => {
    const dupItem = makeValidPlan();
    dupItem.roadmapItems.push({ ...dupItem.roadmapItems[0]! });
    assert.equal(validateRoadmapPlan(dupItem).ok, false);

    const dupSession = makeValidPlan();
    dupSession.sessions.push({ ...dupSession.sessions[0]!, number: 99 });
    assert.equal(validateRoadmapPlan(dupSession).ok, false);

    const dupNumber = makeValidPlan();
    dupNumber.sessions[1]!.number = 1;
    assert.equal(validateRoadmapPlan(dupNumber).ok, false);

    const dupSetup = makeValidPlan();
    dupSetup.setupGroups.push({ ...dupSetup.setupGroups[0]! });
    assert.equal(validateRoadmapPlan(dupSetup).ok, false);

    const dupSteady = makeValidPlan();
    dupSteady.steadyState.push({ ...dupSteady.steadyState[0]! });
    assert.equal(validateRoadmapPlan(dupSteady).ok, false);
  });

  it('rejects broken referential integrity', () => {
    const badNext = makeValidPlan();
    badNext.nextSessionId = 'session-99';
    assert.equal(validateRoadmapPlan(badNext).ok, false);

    const badItemSession = makeValidPlan();
    badItemSession.roadmapItems[0]!.sessionId = 'missing-session';
    assert.equal(validateRoadmapPlan(badItemSession).ok, false);

    const badCovers = makeValidPlan();
    badCovers.sessions[0]!.coversRoadmapIds = ['missing-item'];
    assert.equal(validateRoadmapPlan(badCovers).ok, false);

    const dupCovers = makeValidPlan();
    dupCovers.sessions[0]!.coversRoadmapIds = ['item-a', 'item-a'];
    assert.equal(validateRoadmapPlan(dupCovers).ok, false);
  });

  it('enforces at most one next session matching nextSessionId', () => {
    const twoNext = makeValidPlan();
    twoNext.sessions[0]!.status = 'next';
    assert.equal(validateRoadmapPlan(twoNext).ok, false);

    const mismatchNext = makeValidPlan();
    mismatchNext.nextSessionId = 'session-1';
    assert.equal(validateRoadmapPlan(mismatchNext).ok, false);

    const doneNextWithIncomplete = makeValidPlan();
    doneNextWithIncomplete.sessions[1]!.status = 'planned';
    doneNextWithIncomplete.nextSessionId = 'session-1';
    assert.equal(validateRoadmapPlan(doneNextWithIncomplete).ok, false);
  });

  it('rejects invalid schema fields', () => {
    const badDate = makeValidPlan();
    badDate.updatedAt = '12/28/2026';
    assert.equal(validateRoadmapPlan(badDate).ok, false);

    const emptyScope = makeValidPlan();
    emptyScope.roadmapItems[0]!.scope = [];
    assert.equal(validateRoadmapPlan(emptyScope).ok, false);

    const blankPrompt = makeValidPlan();
    blankPrompt.sessions[1]!.prompt = '   \n  ';
    assert.equal(validateRoadmapPlan(blankPrompt).ok, false);

    const badVersion = { ...makeValidPlan(), version: 2 };
    assert.equal(validateRoadmapPlan(badVersion).ok, false);
  });
});

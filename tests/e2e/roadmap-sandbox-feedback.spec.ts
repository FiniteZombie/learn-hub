import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5; // allows high-DPR fractional rounding of 48 CSS px

interface RecordedPut {
  url: string;
  body: {
    message?: string;
    content?: string;
    branch?: string;
  };
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(layout.scrollWidth, 'page should not overflow horizontally').toBeLessThanOrEqual(
    layout.innerWidth,
  );
}

async function assertButtonsMeetTouchTarget(page: Page, selector = 'button:visible'): Promise<void> {
  const buttons = page.locator(selector);
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const button = buttons.nth(i);
    const box = await button.boundingBox();
    if (!box) continue;
    const label =
      (await button.getAttribute('data-testid')) ??
      (await button.getAttribute('data-tab')) ??
      (await button.textContent())?.trim() ??
      'unknown';
    expect(
      box.height,
      `button "${label}" should meet 48px touch target height`,
    ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

test('settings send feedback defaults to feature/idea, toggles kind, and posts to mocked github api', async ({
  page,
}) => {
  const recordedPuts: RecordedPut[] = [];

  await page.route('https://api.github.com/repos/**/contents/inbox/**', async (route) => {
    const request = route.request();
    if (request.method() !== 'PUT') {
      await route.continue();
      return;
    }

    const body = request.postDataJSON() as RecordedPut['body'];
    const url = request.url();
    recordedPuts.push({ url, body });

    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ content: { path: new URL(url).pathname } }),
    });
  });

  await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  const roadmapLink = page.getByTestId('settings-open-roadmap');
  await expect(roadmapLink).toBeVisible();
  await expect(roadmapLink).toHaveAttribute('href', './roadmap.html');
  const roadmapLinkBox = await roadmapLink.boundingBox();
  expect(roadmapLinkBox?.height ?? 0, 'settings-open-roadmap should meet 48px height').toBeGreaterThanOrEqual(
    MIN_TOUCH_TARGET_PX,
  );
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible, a[data-testid]:visible');

  await page.getByTestId('settings-pat-input').fill('github_pat_e2e_feature_test');
  await page.getByTestId('settings-save-button').click();

  await page.getByTestId('settings-send-feedback-button').click();
  await expect(page.getByTestId('feedback-sheet')).toBeVisible();
  await expect(page.getByTestId('feedback-kind-feature')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('feedback-kind-bug')).toHaveAttribute('aria-pressed', 'false');

  await expect(page.getByTestId('feedback-tag-new_feature')).toBeVisible();
  await expect(page.getByTestId('feedback-tag-ux_improvement')).toBeVisible();
  await expect(page.getByTestId('feedback-tag-course_idea')).toBeVisible();
  await expect(page.getByTestId('feedback-tag-sandbox_tool')).toBeVisible();

  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, '[data-testid="feedback-sheet"] button[data-testid]:visible');

  // Verify toggling bug / issue swaps to bug tags, then back to feature / idea.
  await page.getByTestId('feedback-kind-bug').click();
  await expect(page.getByTestId('feedback-kind-bug')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('feedback-tag-confusing')).toBeVisible();

  await page.getByTestId('feedback-kind-feature').click();
  await expect(page.getByTestId('feedback-kind-feature')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('feedback-tag-sandbox_tool').click();
  await page.getByTestId('feedback-note-input').fill('add metronome click option');
  await page.getByTestId('feedback-submit-button').click();

  await expect
    .poll(() => recordedPuts.find((entry) => entry.url.endsWith('/feedback.json')))
    .toBeTruthy();

  const feedbackPut = recordedPuts.find((entry) => entry.url.endsWith('/feedback.json'));
  expect(feedbackPut).toBeDefined();
  expect(feedbackPut?.body.branch).toBe('feedback');

  const decoded = JSON.parse(
    Buffer.from(feedbackPut!.body.content!, 'base64').toString('utf8'),
  ) as {
    kind: string;
    source: string;
    tags: string[];
    note: string;
  };

  expect(decoded.kind).toBe('feature');
  expect(decoded.source).toBe('settings');
  expect(decoded.tags).toEqual(['sandbox_tool']);
  expect(decoded.note).toBe('add metronome click option');
});

test('settings dev tools button opens #/dev hub and links to playground, audio fixture, sandbox, and roadmap', async ({
  page,
}) => {
  await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await page.getByTestId('settings-open-dev-hub').click();

  await expect(page.getByTestId('dev-hub-screen')).toBeVisible();
  await expect(page).toHaveURL(/#\/dev$/);
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible, a[data-testid]:visible');

  await expect(page.getByTestId('dev-open-playground')).toBeVisible();
  await expect(page.getByTestId('dev-open-audio-fixture')).toBeVisible();
  await expect(page.getByTestId('dev-open-sandbox')).toBeVisible();
  await expect(page.getByTestId('dev-open-roadmap')).toHaveAttribute('href', './roadmap.html');

  await page.getByTestId('dev-open-audio-fixture').click();
  await expect(page).toHaveURL(/#\/dev\/playground\?fixture=audio-engine$/);
  await expect(page.getByTestId('playground-screen')).toBeVisible();
  await expect(page.getByTestId('audio-engine-fixture')).toBeVisible();

  await page.goto('/#/dev', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('dev-hub-screen')).toBeVisible();
  await page.getByTestId('dev-open-playground').click();
  await expect(page.getByTestId('playground-screen')).toBeVisible();

  await page.goto('/#/dev', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('dev-hub-screen')).toBeVisible();
  await page.getByTestId('dev-open-sandbox').click();
  await expect(page.getByTestId('sandbox-screen')).toBeVisible();
});

test('nav-sandbox opens 7-voice sandbox with presets, steps, 2-bar toggle, bpm/tap, and playback', async ({
  page,
}) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible');

  await page.getByTestId('nav-sandbox').click();
  await expect(page.getByTestId('sandbox-screen')).toBeVisible();
  await expect(page.getByTestId('sandbox-view')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible');

  // Switch presets.
  const presetSelect = page.getByTestId('sandbox-preset-select');
  await presetSelect.selectOption('boom-bap');
  await expect(presetSelect).toHaveValue('boom-bap');
  await presetSelect.selectOption('d-beat');
  await expect(presetSelect).toHaveValue('d-beat');

  // Toggle a step cell and confirm data-velocity flips.
  const cell = page.getByTestId('sandbox-cell-1');
  const beforeVel = await cell.getAttribute('data-velocity');
  await cell.click();
  const afterVel = await cell.getAttribute('data-velocity');
  expect(afterVel).not.toBe(beforeVel);

  // Toggle 1-bar -> 2-bar loop mode.
  const barsToggle = page.getByTestId('sandbox-bars-toggle');
  await barsToggle.click();
  await expect(barsToggle).toHaveText('2 bars');
  await expect(page.getByTestId('sandbox-bar-1')).toBeVisible();
  await expect(page.getByTestId('sandbox-bar-2')).toBeVisible();
  await expect(page.getByTestId('sandbox-copy-bar1')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible');

  await barsToggle.click();
  await expect(barsToggle).toHaveText('1 bar');

  // Adjust BPM with +5 and tap tempo.
  const bpmReadout = page.getByTestId('sandbox-bpm-value');
  const initialBpmText = (await bpmReadout.textContent()) ?? '';
  const initialBpm = Number.parseInt(initialBpmText, 10);
  await page.getByTestId('sandbox-bpm-plus').click();
  await expect(bpmReadout).toHaveText(`${initialBpm + 5} bpm`);

  const tapBtn = page.getByTestId('sandbox-tap-tempo');
  await tapBtn.click();
  await page.waitForTimeout(350);
  await tapBtn.click();
  await page.waitForTimeout(350);
  await tapBtn.click();
  await expect(bpmReadout).toContainText(/\d+\s+bpm/i);

  // Start and stop playback cleanly.
  const playToggle = page.getByTestId('sandbox-play-toggle');
  await expect(playToggle).toContainText(/play/i);
  await playToggle.click();
  await expect(playToggle).toContainText(/stop/i);
  await playToggle.click();
  await expect(playToggle).toContainText(/play/i);
});

test('roadmap.html loads roadmap.json, selects the active next session, and switches tabs without overflow', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/FiniteZombie/learn-hub/issues*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    });
  });

  const roadmapResponse = await page.request.get('/roadmap.json');
  expect(roadmapResponse.ok()).toBe(true);
  const roadmapData = (await roadmapResponse.json()) as {
    nextSessionId: string;
    sessions: Array<{ id: string; number: number }>;
  };
  const nextSession = roadmapData.sessions.find((s) => s.id === roadmapData.nextSessionId);
  expect(nextSession, 'roadmap.json nextSessionId should match a session').toBeDefined();

  await page.goto('/roadmap.html', { waitUntil: 'networkidle' });

  await expect(page.getByTestId('roadmap-plan-updates-banner')).toHaveCount(0);
  await expect(page.getByTestId('roadmap-needs-you-banner')).toHaveCount(0);
  await expect(page.locator('.detail-title')).toContainText(
    new RegExp(`session ${nextSession!.number}`, 'i'),
  );
  await expect(page.locator('.detail-card')).toContainText(/next/i);
  await expect(page.locator('.detail-card')).toContainText(/where/i);
  await expect(page.locator('.detail-card')).toContainText(/model/i);
  await expect(page.locator('.detail-card')).toContainText(/command/i);
  await expect(page.locator('.detail-card')).toContainText(/copyable prompt/i);
  await expect(page.locator('.detail-card')).toContainText(/owner next steps/i);

  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page);

  await page.locator('[data-tab="tracker"]').click();
  await expect(page.locator('[data-tab="tracker"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('body')).toContainText(/roadmap tracker/i);
  await expect(page.locator('body')).toContainText(/phase 2c/i);
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page);

  await page.locator('[data-tab="setup"]').click();
  await expect(page.locator('[data-tab="setup"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('body')).toContainText(/operating rules/i);
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page);
});

test('roadmap.html displays plan-update warning banner above next-up when open issues exist', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/FiniteZombie/learn-hub/issues*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          number: 42,
          title: 'adjust unit 2 pacing before session 9',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/42',
          labels: [{ name: 'plan-update' }],
        },
        {
          number: 43,
          title: 'choose default swing range for unit 3',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/43',
          labels: [{ name: 'plan-update' }, { name: 'needs-you' }],
        },
        {
          number: 44,
          title: 'ignore pull request entries',
          html_url: 'https://github.com/FiniteZombie/learn-hub/pull/44',
          pull_request: { url: 'https://api.github.com/repos/FiniteZombie/learn-hub/pulls/44' },
          labels: [{ name: 'plan-update' }],
        },
        {
          number: 45,
          title: 'pick placeholder color accent',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/45',
          labels: [{ name: 'needs-you' }],
        },
      ]),
    });
  });

  await page.goto('/roadmap.html', { waitUntil: 'networkidle' });

  const banner = page.getByTestId('roadmap-plan-updates-banner');
  const nextBanner = page.locator('.next-banner');
  await expect(banner).toBeVisible();
  await expect(nextBanner).toBeVisible();

  await expect(banner).toContainText('! 2 plan updates open — fold into next PR or apply standalone');
  const link42 = banner.locator('a[href="https://github.com/FiniteZombie/learn-hub/issues/42"]');
  const link43 = banner.locator('a[href="https://github.com/FiniteZombie/learn-hub/issues/43"]');
  await expect(link42).toBeVisible();
  await expect(link42).toContainText('#42 — adjust unit 2 pacing before session 9');
  await expect(link43).toBeVisible();
  await expect(link43).toContainText('#43 — choose default swing range for unit 3');
  await expect(banner).toContainText('! needs-you');
  await expect(banner).not.toContainText('#44');

  const needsYouBanner = page.getByTestId('roadmap-needs-you-banner');
  await expect(needsYouBanner).toBeVisible();
  await expect(
    needsYouBanner.locator('a[href="https://github.com/FiniteZombie/learn-hub/issues/45"]'),
  ).toBeVisible();

  const bannerBox = await banner.boundingBox();
  const nextBox = await nextBanner.boundingBox();
  expect(bannerBox && nextBox).toBeTruthy();
  expect(bannerBox!.y + bannerBox!.height).toBeLessThanOrEqual(nextBox!.y + 2);

  const copyButton = page.getByTestId('copy-plan-updates-prompt');
  await expect(copyButton).toBeVisible();
  const copyBox = await copyButton.boundingBox();
  expect(copyBox?.height ?? 0, 'copy-plan-updates-prompt should meet 48px height').toBeGreaterThanOrEqual(
    MIN_TOUCH_TARGET_PX,
  );

  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page);
});

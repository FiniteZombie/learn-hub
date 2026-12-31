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
  const playbookLink = page.getByTestId('settings-open-playbook');
  await expect(playbookLink).toBeVisible();
  await expect(playbookLink).toHaveAttribute('href', './playbook.html');
  const playbookLinkBox = await playbookLink.boundingBox();
  expect(
    playbookLinkBox?.height ?? 0,
    'settings-open-playbook should meet 48px height',
  ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button[data-testid]:visible, a[data-testid]:visible');

  await page.getByTestId('settings-open-feedback').click();
  await expect(page.getByTestId('feedback-settings-screen')).toBeVisible();
  await page.getByTestId('settings-pat-input').fill('github_pat_e2e_feature_test');
  await page.getByTestId('settings-save-button').click();
  await page.getByTestId('feedback-settings-back').click();
  await expect(page.getByTestId('settings-screen')).toBeVisible();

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

test('settings dev tools button opens #/dev hub and links to playground, audio fixture, sandbox, and playbook', async ({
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
  await expect(page.getByTestId('dev-open-playbook')).toHaveAttribute('href', './playbook.html');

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

test('playbook.html renders docs/dev-playbook.md with jump pills, copyable prompts, Q&A accordions, and theme toggle without overflow', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/FiniteZombie/learn-hub/issues*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    });
  });

  const mdResponse = await page.request.get('/dev-playbook.md');
  expect(mdResponse.ok()).toBe(true);
  const mdText = await mdResponse.text();
  expect(mdText).toContain('## intake');
  expect(mdText).toContain('## models & commands');
  expect(mdText).toContain('## recipes');
  expect(mdText).toContain('## q&a');
  expect(mdText).toContain('## backlog');

  await page.goto('/playbook.html', { waitUntil: 'networkidle' });

  await expect(page.getByTestId('playbook-page')).toBeVisible();
  await expect(page.getByTestId('playbook-needs-you-banner')).toHaveCount(0);
  await expect(page.getByTestId('playbook-issue-strip')).toContainText('0 actionable');
  await expect(page.getByTestId('playbook-issue-strip')).toContainText('0 backlog');
  await expect(page.getByTestId('playbook-issue-strip')).toContainText('0 needs-you');

  await expect(page.getByTestId('jump-intake')).toBeVisible();
  await expect(page.getByTestId('jump-models-commands')).toBeVisible();
  await expect(page.getByTestId('jump-recipes')).toBeVisible();
  await expect(page.getByTestId('jump-q-a')).toBeVisible();
  await expect(page.getByTestId('jump-backlog')).toBeVisible();

  // Verify copyable prompt button and collapsible Q&A accordion.
  const copyPromptBtn = page.getByTestId('copy-prompt-1');
  await expect(copyPromptBtn).toBeVisible();
  await copyPromptBtn.click();
  await expect(copyPromptBtn).toHaveText('✓ copied');

  const secondQa = page.getByTestId('qa-item-1');
  await expect(secondQa).toBeVisible();
  await secondQa.locator('summary').click();
  await expect(secondQa).toHaveAttribute('open', '');

  // Verify dark/light theme toggle works cleanly.
  await page.getByTestId('playbook-theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByTestId('playbook-theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button:visible, a.btn:visible, a.jump-pill:visible, summary:visible');
});

test('playbook.html surfaces open needs-you banner and counts while ignoring pull requests', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/FiniteZombie/learn-hub/issues*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          number: 60,
          title: 'fix clap decay tail on narrow speaker',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/60',
          labels: [{ name: 'bug' }],
        },
        {
          number: 61,
          title: 'music theory unit 1 course epic',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/61',
          labels: [{ name: 'feature' }, { name: 'backlog' }],
        },
        {
          number: 62,
          title: 'ignore pull request entries',
          html_url: 'https://github.com/FiniteZombie/learn-hub/pull/62',
          pull_request: { url: 'https://api.github.com/repos/FiniteZombie/learn-hub/pulls/62' },
          labels: [{ name: 'needs-you' }],
        },
        {
          number: 63,
          title: 'pick option a vs option b for review dock',
          html_url: 'https://github.com/FiniteZombie/learn-hub/issues/63',
          labels: [{ name: 'needs-you' }],
        },
      ]),
    });
  });

  await page.goto('/playbook.html', { waitUntil: 'networkidle' });

  const strip = page.getByTestId('playbook-issue-strip');
  await expect(strip).toContainText('1 actionable');
  await expect(strip).toContainText('1 backlog');
  await expect(strip).toContainText('1 needs-you');

  const needsYouBanner = page.getByTestId('playbook-needs-you-banner');
  await expect(needsYouBanner).toBeVisible();
  await expect(needsYouBanner).toContainText('! 1 issue waiting for owner input');
  await expect(
    needsYouBanner.locator('a[href="https://github.com/FiniteZombie/learn-hub/issues/63"]'),
  ).toBeVisible();
  await expect(needsYouBanner).not.toContainText('#62');

  await assertNoHorizontalOverflow(page);
  await assertButtonsMeetTouchTarget(page, 'button:visible, a.btn:visible, a.jump-pill:visible, summary:visible');
});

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

async function assertTouchTargets(page: Page, selector: string): Promise<void> {
  const elements = page.locator(selector);
  const count = await elements.count();
  for (let i = 0; i < count; i += 1) {
    const el = elements.nth(i);
    const box = await el.boundingBox();
    if (!box) continue;
    const label =
      (await el.getAttribute('data-testid')) ??
      (await el.textContent())?.trim() ??
      'unknown';
    expect(
      box.height,
      `element "${label}" should meet 48px touch target height`,
    ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

test('feedback triage status updates from awaiting triage to triaged and job sheet builds deep links', async ({
  page,
}) => {
  const recordedPuts: RecordedPut[] = [];
  let treePaths: string[] = [];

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

  await page.route('https://api.github.com/repos/**/git/trees/feedback*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        tree: treePaths.map((p) => ({ path: p, type: 'blob' })),
      }),
    });
  });

  await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('settings-screen')).toBeVisible();

  await page.getByTestId('settings-open-feedback').click();
  await expect(page).toHaveURL(/#\/settings\/feedback$/);
  await expect(page.getByTestId('feedback-settings-screen')).toBeVisible();

  await page.getByTestId('settings-pat-input').fill('github_pat_e2e_triage_test');
  await page.getByTestId('settings-save-button').click();
  await page.getByTestId('feedback-settings-back').click();
  await expect(page.getByTestId('settings-screen')).toBeVisible();

  await page.getByTestId('settings-send-feedback-button').click();
  await expect(page.getByTestId('feedback-sheet')).toBeVisible();
  await page.getByTestId('feedback-tag-new_feature').click();
  await page.getByTestId('feedback-note-input').fill('test triage status flow');
  await page.getByTestId('feedback-submit-button').click();

  await expect
    .poll(() => recordedPuts.find((entry) => entry.url.endsWith('/feedback.json')))
    .toBeTruthy();

  const feedbackPut = recordedPuts.find((entry) => entry.url.endsWith('/feedback.json'))!;
  const decodedPayload = JSON.parse(
    Buffer.from(feedbackPut.body.content!, 'base64').toString('utf8'),
  ) as { id: string; createdAt: string };
  const datePrefix = decodedPayload.createdAt.slice(0, 10);
  const folderName = `${datePrefix}-${decodedPayload.id}`;

  // Place item in inbox/ so triage sync marks it awaiting triage.
  treePaths = [`inbox/${folderName}/feedback.json`];

  await expect(page.getByTestId('settings-open-feedback')).toContainText(/\(1\)/);
  await page.getByTestId('settings-open-feedback').click();
  await expect(page.getByTestId('feedback-settings-screen')).toBeVisible();

  const outboxPanel = page.getByTestId('feedback-outbox-panel');
  await expect(outboxPanel).toBeVisible();
  await page.getByTestId('feedback-sync-button').click();

  const outboxItem = page.getByTestId(`feedback-outbox-item-${decodedPayload.id}`);
  await expect(outboxItem).toContainText(/sent · awaiting triage/i);
  await expect(outboxItem).toContainText(/\bsent\b/i);
  await expect(page.getByTestId('feedback-triage-summary')).toContainText(/1 awaiting triage/i);

  await assertNoHorizontalOverflow(page);
  await assertTouchTargets(page, 'button[data-testid]:visible, a[data-testid]:visible');

  // Open Run Antigravity Job sheet and inspect default (triage + dev) mode.
  await page.getByTestId('feedback-run-job-button').click();
  const sheet = page.getByTestId('antigravity-job-sheet');
  await expect(sheet).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await assertTouchTargets(page, '[data-testid="antigravity-job-sheet"] button[data-testid]:visible');

  await expect(page.getByTestId('job-queue-summary')).toContainText(/1 awaiting triage/i);
  await expect(page.getByTestId('job-mode-both')).toHaveAttribute('aria-pressed', 'true');
  const promptInput = page.getByTestId('job-prompt-preview');
  const bothPrompt = await promptInput.inputValue();
  expect(bothPrompt).toContain('/swarm');
  expect(bothPrompt).toContain('feedback-triage');
  expect(bothPrompt).toContain(decodedPayload.id);

  // Switch to triage only mode.
  await page.getByTestId('job-mode-triage').click();
  await expect(page.getByTestId('job-mode-triage')).toHaveAttribute('aria-pressed', 'true');
  const triagePrompt = await promptInput.inputValue();
  expect(triagePrompt).not.toContain('/swarm');
  expect(triagePrompt).toContain('feedback-triage');
  expect(triagePrompt).toContain('do not write app code');

  // Switch to dev only mode.
  await page.getByTestId('job-mode-dev').click();
  await expect(page.getByTestId('job-mode-dev')).toHaveAttribute('aria-pressed', 'true');
  const devPrompt = await promptInput.inputValue();
  expect(devPrompt.startsWith('/swarm')).toBe(true);
  expect(devPrompt).toContain('needs-you');
  expect(devPrompt).toContain('blocked');
  expect(devPrompt).toContain('backlog');
  expect(devPrompt).not.toContain('plan-update');
  expect(devPrompt).toContain('kaizen');

  // Edit prompt manually, verify reset prompt and deep link encoding.
  const customText = 'custom antigravity prompt: check drum swing #42 & verify';
  await promptInput.fill(customText);
  await expect(page.getByTestId('job-reset-prompt')).toBeVisible();

  const openButton = page.getByTestId('job-open-antigravity');
  const deepLink = await openButton.getAttribute('data-deeplink');
  expect(deepLink).toBeTruthy();
  expect(deepLink!.startsWith('antigravity://open?prompt=')).toBe(true);
  const encodedPart = deepLink!.slice('antigravity://open?prompt='.length);
  expect(decodeURIComponent(encodedPart)).toBe(customText);

  // Test copy prompt feedback banner.
  await page.getByTestId('job-copy-prompt').click();
  await expect(page.getByTestId('job-action-status')).toContainText(/prompt copied/i);

  // Reset prompt restores default dev mode prompt.
  await page.getByTestId('job-reset-prompt').click();
  await expect(promptInput).toHaveValue(devPrompt);
  await expect(page.getByTestId('job-reset-prompt')).toHaveCount(0);

  await page.getByTestId('job-close-button').click();
  await expect(sheet).toHaveCount(0);

  // Move item to processed/ and sync to verify transition to triaged.
  treePaths = [`processed/${folderName}/feedback.json`];
  await page.getByTestId('feedback-sync-button').click();

  await expect(outboxItem).toContainText(/\btriaged\b/i);
  await expect(outboxItem).not.toContainText(/awaiting triage/i);
  await expect(page.getByTestId('feedback-triage-summary')).toContainText(/1 triaged/i);
});

import { expect, test, type Locator, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5; // allows DPR 3.125 fractional rounding of 48 CSS px

interface RecordedPut {
  url: string;
  body: {
    message?: string;
    content?: string;
    branch?: string;
  };
}

interface ErgonomicsOptions {
  primaryCtaTestId?: string;
}

async function assertMobileErgonomics(
  page: Page,
  options: ErgonomicsOptions = {},
): Promise<void> {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  }));
  expect(layout.scrollWidth, 'page should not overflow horizontally').toBeLessThanOrEqual(
    layout.innerWidth,
  );

  const buttons = page.locator('button[data-testid]:visible');
  const buttonCount = await buttons.count();
  for (let i = 0; i < buttonCount; i += 1) {
    const button = buttons.nth(i);
    const box = await button.boundingBox();
    if (!box) continue;
    const testId = await button.getAttribute('data-testid');
    expect(
      box.height,
      `button "${testId ?? 'unknown'}" should meet 48px touch target height`,
    ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }

  if (options.primaryCtaTestId) {
    const cta = page.getByTestId(options.primaryCtaTestId);
    await expect(cta).toBeVisible();
    const box = await cta.boundingBox();
    expect(box, `primary CTA "${options.primaryCtaTestId}" should have a bounding box`).not.toBeNull();
    if (box) {
      expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      expect(
        box.y,
        `primary CTA "${options.primaryCtaTestId}" should sit in the lower half of the viewport`,
      ).toBeGreaterThanOrEqual(layout.viewportHeight * 0.5);
    }
  }
}

async function ensureServiceWorkerControlsPage(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  if (!hasController) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
  }
}

async function expectToggleChecked(locator: Locator): Promise<void> {
  await expect(locator).toBeVisible();
  const checked = await locator.evaluate((el) => {
    if (el instanceof HTMLInputElement) {
      return el.checked;
    }
    const ariaChecked = el.getAttribute('aria-checked');
    if (ariaChecked !== null) {
      return ariaChecked === 'true';
    }
    return el.getAttribute('data-checked') === 'true' || el.getAttribute('data-state') === 'checked';
  });
  expect(checked, 'toggle should be active by default').toBe(true);
}

test('boots offline from the service worker', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await ensureServiceWorkerControlsPage(page);
  await assertMobileErgonomics(page, { primaryCtaTestId: 'start-lesson-cta' });

  await context.setOffline(true);
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await assertMobileErgonomics(page, { primaryCtaTestId: 'start-lesson-cta' });

    await page.goto('/#/lesson/placeholder-loop', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toBeVisible();
    await assertMobileErgonomics(page, { primaryCtaTestId: 'block-primary-cta' });
  } finally {
    await context.setOffline(false);
  }
});

test('completes placeholder lesson and visits whats-new and playground', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await assertMobileErgonomics(page, { primaryCtaTestId: 'start-lesson-cta' });

  await page.getByTestId('nav-whats-new').click();
  await expect(page.getByTestId('whats-new-screen')).toBeVisible();
  await assertMobileErgonomics(page);

  await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('playground-screen')).toBeVisible();
  await expect(page.getByTestId('playground-last-result')).toBeVisible();
  await assertMobileErgonomics(page);

  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();

  await page.getByTestId('start-lesson-cta').click();
  await expect(page.getByTestId('lesson-screen')).toBeVisible();

  const primaryCta = page.getByTestId('block-primary-cta');

  // Step 1: placeholder-step-intro (markdown_callout)
  await expect(primaryCta).toBeVisible();
  await assertMobileErgonomics(page, { primaryCtaTestId: 'block-primary-cta' });
  await primaryCta.click();

  // Step 2: placeholder-step-ab (audio_ab_compare, correctChoice: "A")
  await expect(page.getByTestId('play-clip-a')).toBeVisible();
  await expect(page.getByTestId('play-clip-b')).toBeVisible();
  await expect(page.getByTestId('choose-clip-a')).toBeVisible();
  await expect(page.getByTestId('choose-clip-b')).toBeVisible();
  await assertMobileErgonomics(page, { primaryCtaTestId: 'block-primary-cta' });
  await page.getByTestId('choose-clip-a').click();
  await primaryCta.click();
  await expect(primaryCta).toHaveText(/continue/i);
  await primaryCta.click();

  // Step 3: placeholder-step-mc (multiple_choice, correctOptionId: "four")
  await expect(page.getByTestId('mc-option-four')).toBeVisible();
  await expect(page.getByTestId('mc-option-two')).toBeVisible();
  await expect(page.getByTestId('mc-option-eight')).toBeVisible();
  await assertMobileErgonomics(page, { primaryCtaTestId: 'block-primary-cta' });
  await page.getByTestId('mc-option-four').click();
  await primaryCta.click();
  await expect(primaryCta).toHaveText(/continue/i);
  await primaryCta.click();

  await expect(page.getByTestId('lesson-complete-screen')).toBeVisible();
  await assertMobileErgonomics(page, { primaryCtaTestId: 'lesson-complete-home-cta' });
  await page.getByTestId('lesson-complete-home-cta').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});

test('submits feedback flag payload to mocked github api and marks sent', async ({ page }) => {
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
  await assertMobileErgonomics(page);

  await page.getByTestId('settings-pat-input').fill('github_pat_smoke_test_token');
  await page.getByTestId('settings-save-button').click();

  await page.goto('/#/lesson/placeholder-loop', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('lesson-screen')).toBeVisible();
  await page.getByTestId('feedback-flag-button').click();

  await expectToggleChecked(page.getByTestId('crop-status-bar-toggle'));
  await assertMobileErgonomics(page);

  await page.getByTestId('feedback-tag-confusing').click();
  await page.getByTestId('feedback-note-input').fill('smoke test note');
  await page.getByTestId('feedback-submit-button').click();

  await expect
    .poll(() => recordedPuts.find((entry) => entry.url.endsWith('/feedback.json')))
    .toBeTruthy();

  const feedbackPut = recordedPuts.find((entry) => entry.url.endsWith('/feedback.json'));
  expect(feedbackPut).toBeDefined();
  expect(feedbackPut?.body.branch).toBe('feedback');
  expect(typeof feedbackPut?.body.content).toBe('string');

  const decoded = JSON.parse(
    Buffer.from(feedbackPut!.body.content!, 'base64').toString('utf8'),
  ) as {
    tags: string[];
    note: string;
    diagnostics: {
      appVersion?: string;
      lessonId?: string;
      stepId?: string;
      viewport?: { width?: number; height?: number };
      dpr?: number;
      safeAreaInsets?: { top?: number; right?: number; bottom?: number; left?: number };
    };
  };

  expect(decoded.tags).toContain('confusing');
  expect(decoded.note).toBe('smoke test note');
  expect(typeof decoded.diagnostics.appVersion).toBe('string');
  expect(decoded.diagnostics.appVersion!.length).toBeGreaterThan(0);
  expect(decoded.diagnostics.lessonId).toBe('placeholder-loop');
  expect(decoded.diagnostics.stepId).toBe('placeholder-step-intro');
  expect(decoded.diagnostics.viewport?.width).toBeGreaterThan(0);
  expect(decoded.diagnostics.viewport?.height).toBeGreaterThan(0);
  expect(decoded.diagnostics.dpr).toBeGreaterThan(0);
  expect(decoded.diagnostics.safeAreaInsets?.top).toBeGreaterThanOrEqual(0);
  expect(decoded.diagnostics.safeAreaInsets?.right).toBeGreaterThanOrEqual(0);
  expect(decoded.diagnostics.safeAreaInsets?.bottom).toBeGreaterThanOrEqual(0);
  expect(decoded.diagnostics.safeAreaInsets?.left).toBeGreaterThanOrEqual(0);

  await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
  const outboxPanel = page.getByTestId('feedback-outbox-panel');
  await expect(outboxPanel).toBeVisible();
  await expect(outboxPanel).toContainText(/\bsent\b/i);
});

test('handles share-target service worker post and opens feedback sheet', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await ensureServiceWorkerControlsPage(page);

  const cachedCount = await page.evaluate(async () => {
    // Minimal valid 1x1 transparent PNG
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const raw = atob(pngBase64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) {
      bytes[i] = raw.charCodeAt(i);
    }

    const formData = new FormData();
    formData.append('images', new File([bytes], 'share-test.png', { type: 'image/png' }));

    await fetch('./?share-target=1', {
      method: 'POST',
      body: formData,
      redirect: 'manual',
    });

    const cache = await caches.open('learn-hub-share-target-v1');
    const keys = await cache.keys();
    return keys.length;
  });

  expect(cachedCount, 'share-target SW should cache uploaded image').toBeGreaterThan(0);

  await page.goto('/?shared=1#/feedback-share', { waitUntil: 'domcontentloaded' });
  await expectToggleChecked(page.getByTestId('crop-status-bar-toggle'));
  await expect(page.getByTestId('feedback-submit-button')).toBeVisible();
  await assertMobileErgonomics(page);
});

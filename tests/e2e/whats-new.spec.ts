import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

interface CompiledEntry {
  slug: string;
  date: string;
  timestamp?: string;
  summary: string;
}

interface CompiledWhatsNew {
  entries: CompiledEntry[];
}

function loadWhatsNew(): CompiledWhatsNew {
  const filePath = path.resolve(process.cwd(), 'src', 'generated', 'whats-new.json');
  return JSON.parse(readFileSync(filePath, 'utf8')) as CompiledWhatsNew;
}

test.use({ timezoneId: 'America/Los_Angeles' });

test('what\'s new renders date and time in newest-first chronological order with zero overflow', async ({
  page,
}) => {
  const whatsNew = loadWhatsNew();
  expect(whatsNew.entries.length).toBeGreaterThan(0);

  await page.goto('/#/whats-new', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('whats-new-screen')).toBeVisible();

  const timestamps = page.getByTestId('whats-new-timestamp');
  const count = await timestamps.count();
  expect(count).toBe(whatsNew.entries.length);

  const renderedDateTimes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const el = timestamps.nth(i);
    await expect(el).toBeVisible();
    const expectedAttr = whatsNew.entries[i]!.timestamp ?? whatsNew.entries[i]!.date;
    await expect(el).toHaveAttribute('datetime', expectedAttr);
    await expect(el).toHaveAttribute('title', expectedAttr);
    const text = (await el.textContent())?.trim() ?? '';
    expect(text).toMatch(/^\d{4}-\d{2}-\d{2} · \d{2}:\d{2}$/);
    renderedDateTimes.push(expectedAttr);
  }

  for (let i = 1; i < renderedDateTimes.length; i += 1) {
    expect(Date.parse(renderedDateTimes[i - 1]!)).toBeGreaterThanOrEqual(
      Date.parse(renderedDateTimes[i]!),
    );
  }

  const summaries = await page.locator('.change-list .card-title').allTextContents();
  const prePhase1Idx = summaries.findIndex((s) => s.includes('auto-advance app version'));
  const homeHeaderIdx = summaries.findIndex((s) => s.includes('ready to drum'));
  expect(prePhase1Idx).toBeGreaterThanOrEqual(0);
  expect(homeHeaderIdx).toBeGreaterThan(prePhase1Idx);
  await expect(timestamps.nth(homeHeaderIdx)).toHaveText('2026-12-27 · 22:20');

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
});

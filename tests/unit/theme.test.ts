import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  readStoredThemeMode,
  resolveTheme,
} from '../../src/app/theme.ts';
import { createDefaultSettings } from '../../src/engine/runner.ts';

describe('theme resolution and defaults', () => {
  it('defaults settings themeMode to OLED dark', () => {
    assert.equal(createDefaultSettings().themeMode, 'dark');
    assert.equal(THEME_STORAGE_KEY, 'learn-hub:theme-mode');
    assert.equal(THEME_COLORS.dark, '#000000');
  });

  it('resolves all combinations of mode and prefersLight', () => {
    assert.equal(resolveTheme('dark', false), 'dark');
    assert.equal(resolveTheme('dark', true), 'dark');
    assert.equal(resolveTheme('light', false), 'light');
    assert.equal(resolveTheme('light', true), 'light');
    assert.equal(resolveTheme('system', false), 'dark');
    assert.equal(resolveTheme('system', true), 'light');
  });

  it('handles missing browser globals safely in SSR/node', () => {
    assert.equal(readStoredThemeMode(), null);
    assert.equal(applyThemeToDocument('dark'), 'dark');
    assert.equal(applyThemeToDocument('light'), 'light');
    assert.equal(applyThemeToDocument('system'), 'dark');
  });
});

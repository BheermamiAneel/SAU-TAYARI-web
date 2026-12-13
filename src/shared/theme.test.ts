import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyThemeToDocument,
  DEFAULT_THEME,
  resolveInitialTheme,
  saveTheme,
  THEME_STORAGE_KEY,
  toggleThemeValue,
} from './theme.ts';

test('resolveInitialTheme defaults to light for first-time visitors and invalid values', () => {
  assert.equal(DEFAULT_THEME, 'light');
  assert.equal(resolveInitialTheme(null), 'light');
  assert.equal(resolveInitialTheme(undefined), 'light');
  assert.equal(resolveInitialTheme(''), 'light');
  assert.equal(resolveInitialTheme('system'), 'light');
  assert.equal(resolveInitialTheme('light'), 'light');
  assert.equal(resolveInitialTheme('dark'), 'dark');
});

test('toggleThemeValue flips cleanly between light and dark', () => {
  assert.equal(toggleThemeValue('light'), 'dark');
  assert.equal(toggleThemeValue('dark'), 'light');
});

test('saveTheme stores theme under THEME_STORAGE_KEY', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
  saveTheme('dark', mockStorage);
  assert.equal(map.get(THEME_STORAGE_KEY), 'dark');
  saveTheme('light', mockStorage);
  assert.equal(map.get(THEME_STORAGE_KEY), 'light');
});

test('applyThemeToDocument toggles .dark class, data-theme, and colorScheme cleanly', () => {
  const classSet = new Set<string>();
  const attributes = new Map<string, string>();
  const fakeRoot = {
    classList: {
      add(token: string) {
        classSet.add(token);
      },
      remove(token: string) {
        classSet.delete(token);
      },
    },
    setAttribute(name: string, val: string) {
      attributes.set(name, val);
    },
    style: { colorScheme: '' },
  } as unknown as HTMLElement;

  applyThemeToDocument('dark', fakeRoot);
  assert.equal(classSet.has('dark'), true);
  assert.equal(attributes.get('data-theme'), 'dark');
  assert.equal(fakeRoot.style.colorScheme, 'dark');

  applyThemeToDocument('light', fakeRoot);
  assert.equal(classSet.has('dark'), false);
  assert.equal(attributes.get('data-theme'), 'light');
  assert.equal(fakeRoot.style.colorScheme, 'light');
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildDrawerPrimaryItems,
  SAU_LEARNING_INSIGHTS_URL,
} from './studentNavigation';

test('logged-in active student sees SAU Learning Insights between Study Materials and Results', () => {
  const items = buildDrawerPrimaryItems({ activeStudent: true, hasUser: true });
  const labels = items.map((item) => item.label);

  assert.deepEqual(labels, [
    'Home',
    'Mock Tests',
    'Past Papers',
    'Expected Papers',
    'Study Materials',
    'SAU Learning Insights',
    'Results',
    'About SAU Tayari',
    'Settings',
    'My Profile',
  ]);

  const studyIdx = labels.indexOf('Study Materials');
  const insightsItem = items[studyIdx + 1];
  assert.equal(insightsItem.label, 'SAU Learning Insights');
  assert.equal(insightsItem.iconKey, 'learning_insights');
  assert.equal(insightsItem.to, SAU_LEARNING_INSIGHTS_URL);
  assert.equal(insightsItem.isStaticDocument, true);
  assert.equal(items[studyIdx + 2].label, 'Results');
});

test('logged-out or suspended users do not see SAU Learning Insights in sidebar items', () => {
  const loggedOutItems = buildDrawerPrimaryItems({ activeStudent: false, hasUser: false });
  assert.equal(
    loggedOutItems.some((item) => item.label === 'SAU Learning Insights'),
    false,
  );
  assert.equal(loggedOutItems[loggedOutItems.length - 1].to, '/login');

  const suspendedItems = buildDrawerPrimaryItems({ activeStudent: false, hasUser: true });
  assert.equal(
    suspendedItems.some((item) => item.label === 'SAU Learning Insights'),
    false,
  );
  assert.equal(suspendedItems[suspendedItems.length - 1].to, '/settings/profile');
});

test('SAU_LEARNING_INSIGHTS_URL resolves to the existing static HTML file in public/', () => {
  const relativePublicFile = decodeURIComponent(SAU_LEARNING_INSIGHTS_URL).replace(/^\//, '');
  const resolved = path.resolve(process.cwd(), 'public', relativePublicFile);
  assert.equal(fs.existsSync(resolved), true);
});

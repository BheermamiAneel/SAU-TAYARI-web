import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPdfFilename,
  isPdfGenerationInProgress,
  runWithPdfLock,
  sanitizePdfText,
} from './adminPdfReports';

test('sanitizePdfText strips control chars and truncates cleanly', () => {
  assert.equal(sanitizePdfText('Hello\n\tWorld'), 'Hello World');
  assert.equal(sanitizePdfText('abcdefghij', 6), 'abc...');
});

test('buildPdfFilename formats descriptive PDF name with date', () => {
  assert.equal(
    buildPdfFilename('Dashboard Summary', new Date('2026-12-03T10:00:00Z')),
    'sau-tayari-dashboard-summary-2026-12-03.pdf',
  );
});

test('runWithPdfLock enforces single-flight concurrency lock and releases cleanly', async () => {
  assert.equal(isPdfGenerationInProgress(), false);
  let release!: () => void;
  const first = runWithPdfLock(
    () =>
      new Promise<string>((resolve) => {
        release = () => resolve('done');
      }),
  );
  assert.equal(isPdfGenerationInProgress(), true);
  await assert.rejects(
    () => runWithPdfLock(async () => 'second'),
    /already being generated/i,
  );
  release();
  assert.equal(await first, 'done');
  assert.equal(isPdfGenerationInProgress(), false);
});

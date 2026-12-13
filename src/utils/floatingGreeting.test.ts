import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createFloatingGreetingCoordinator,
  FLOATING_GREETING_DURATION_MS,
  normalizeGreetingRouteKey,
  shouldTriggerFloatingGreeting,
} from './floatingGreeting';

test('FLOATING_GREETING_DURATION_MS is 5000ms', () => {
  assert.equal(FLOATING_GREETING_DURATION_MS, 5000);
});

test('normalizeGreetingRouteKey normalizes trailing slashes and empty paths', () => {
  assert.equal(normalizeGreetingRouteKey('/'), '/');
  assert.equal(normalizeGreetingRouteKey(''), '/');
  assert.equal(normalizeGreetingRouteKey('/home/'), '/home');
  assert.equal(normalizeGreetingRouteKey('/admission-guidance///'), '/admission-guidance');
});

test('shouldTriggerFloatingGreeting ignores same pathname and triggers on route change', () => {
  assert.equal(shouldTriggerFloatingGreeting(null, '/'), true);
  assert.equal(shouldTriggerFloatingGreeting('/', '/'), false);
  assert.equal(shouldTriggerFloatingGreeting('/home', '/home/'), false);
  assert.equal(shouldTriggerFloatingGreeting('/home', '/announcements'), true);
});

test('coordinator shows labels immediately, hides after 5s, stays hidden at 10s+, and resets on navigation', () => {
  let currentTime = 0;
  let nextId = 1;
  const tasks = new Map<number, { runAt: number; fn: () => void }>();

  const scheduler = {
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextId++;
      tasks.set(id, { runAt: currentTime + ms, fn });
      return id;
    },
    clearTimeout: (handle: unknown) => {
      tasks.delete(handle as number);
    },
  };

  const advanceBy = (ms: number) => {
    currentTime += ms;
    for (const [id, task] of Array.from(tasks.entries())) {
      if (task.runAt <= currentTime) {
        tasks.delete(id);
        task.fn();
      }
    }
  };

  const events: boolean[] = [];
  const coordinator = createFloatingGreetingCoordinator(
    (visible) => events.push(visible),
    FLOATING_GREETING_DURATION_MS,
    scheduler,
  );

  // Initial load on /
  assert.equal(coordinator.visitPathname('/'), true);
  assert.equal(coordinator.isVisible(), true);
  assert.deepEqual(events, [true]);

  // Same-page re-render / hash change at 2s must NOT restart timer
  advanceBy(2000);
  assert.equal(coordinator.visitPathname('/'), false);
  assert.equal(coordinator.isVisible(), true);

  // Still visible just before 5s
  advanceBy(2999);
  assert.equal(coordinator.isVisible(), true);

  // Fades out at exactly 5000ms
  advanceBy(1);
  assert.equal(coordinator.isVisible(), false);
  assert.deepEqual(events, [true, false]);

  // Staying on same page past 10s+ never re-shows labels
  advanceBy(10000);
  assert.equal(coordinator.visitPathname('/'), false);
  assert.equal(coordinator.isVisible(), false);
  assert.deepEqual(events, [true, false]);

  // Navigating to a different page shows labels again for 5s
  assert.equal(coordinator.visitPathname('/admission-guidance'), true);
  assert.equal(coordinator.isVisible(), true);
  assert.deepEqual(events, [true, false, true]);

  advanceBy(5000);
  assert.equal(coordinator.isVisible(), false);
  assert.deepEqual(events, [true, false, true, false]);

  coordinator.dispose();
});

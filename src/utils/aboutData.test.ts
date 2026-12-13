import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ABOUT_HERO_COPY,
  ABOUT_MISSION_COPY,
  ABOUT_OFFERINGS,
  ABOUT_STORY_COPY,
  ABOUT_VISION_COPY,
  FOUNDER_PROFILE,
  FOUNDER_SECTION_HEADING,
  FOUNDER_SECTION_KICKER,
} from '../shared/aboutData';

test('About SAU Tayari offerings map strictly to 6 real implemented student routes', () => {
  assert.equal(ABOUT_OFFERINGS.length, 6);
  const validRoutes = new Set([
    '/notes',
    '/mock-tests',
    '/past-papers',
    '/admission-guidance',
    '/my-results',
    '/announcements',
  ]);
  for (const item of ABOUT_OFFERINGS) {
    assert.ok(item.title.trim().length > 0);
    assert.ok(item.description.trim().length > 0);
    assert.ok(item.actionLabel.trim().length > 0);
    assert.ok(validRoutes.has(item.to), `Unexpected route: ${item.to}`);
  }
});

test('Founder profile remains authentic, first-person, and limited to factual fields', () => {
  const keys = Object.keys(FOUNDER_PROFILE).sort();
  assert.deepEqual(keys, ['designation', 'fullName', 'imageAlt', 'introduction']);
  assert.equal(FOUNDER_PROFILE.fullName, 'Aneel Kumar Bheermani');
  assert.equal(FOUNDER_PROFILE.designation, 'Founder & Creator – SAU Tayari');
  assert.equal(
    FOUNDER_PROFILE.imageAlt,
    'Aneel Kumar Bheermani, Founder & Creator of SAU Tayari',
  );
  assert.equal(FOUNDER_SECTION_KICKER, 'Founder & Creator');
  assert.equal(FOUNDER_SECTION_HEADING, 'A Personal Note for SAU Aspirants');
  assert.match(FOUNDER_PROFILE.introduction, /\bI created SAU Tayari\b/);
  assert.doesNotMatch(FOUNDER_PROFILE.introduction, /\b(he|him|his|the founder|its creator)\b/i);
});

test('Hero, My Story, My Mission, and My Vision use required first-person copy without third-person phrasing', () => {
  assert.equal(ABOUT_HERO_COPY.kicker, 'ABOUT SAU TAYARI');
  assert.equal(ABOUT_HERO_COPY.heading, 'Your Journey. Your Preparation. Your Future.');
  assert.equal(ABOUT_STORY_COPY.kicker, 'My Story');
  assert.equal(ABOUT_STORY_COPY.heading, 'Why I Created SAU Tayari');
  assert.deepEqual(ABOUT_STORY_COPY.paragraphs, [
    'SAU Tayari started with a personal vision.',
    'While searching for quality mock tests and past papers to prepare for the SAU entry test, I realized how difficult it was to find a single platform that offered the preparation resources I needed, especially for free.',
    'Instead of waiting for such a platform to exist, I decided to create one myself.',
    'I started building SAU Tayari with a simple mission: to bring mock tests, past papers, study notes and helpful guidance together in one place, making quality preparation more accessible to students.',
    'What began as my personal idea has grown into a platform that I hope will help other students prepare with confidence, practice smarter and move closer to their academic goals.',
    "SAU Tayari is my effort to make a difference in every student's preparation journey.",
    'Created with purpose, built for students.',
  ]);
  assert.equal(ABOUT_MISSION_COPY.heading, 'My Mission');
  assert.match(ABOUT_MISSION_COPY.statement, /\bMy goal\b/);
  assert.equal(ABOUT_VISION_COPY.heading, 'My Vision');
  assert.match(ABOUT_VISION_COPY.statement, /\bI envision\b/);

  const combinedText = [
    ABOUT_HERO_COPY.description,
    ABOUT_STORY_COPY.kicker,
    ABOUT_STORY_COPY.heading,
    ...ABOUT_STORY_COPY.paragraphs,
    ABOUT_MISSION_COPY.heading,
    ABOUT_MISSION_COPY.statement,
    ABOUT_VISION_COPY.heading,
    ABOUT_VISION_COPY.statement,
    FOUNDER_SECTION_HEADING,
    FOUNDER_PROFILE.introduction,
  ].join(' ');
  assert.doesNotMatch(combinedText, /\b(the founder|its creator|he|him|his|our story|our mission|our vision|we envision)\b/i);
});

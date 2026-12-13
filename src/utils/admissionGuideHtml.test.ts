import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStandaloneAdmissionGuideHtml } from './admissionGuideHtml';

test('buildStandaloneAdmissionGuideHtml renders all 14 connected steps, verified tables, Roman Urdu copy, and zero calculator inputs', () => {
  const html = buildStandaloneAdmissionGuideHtml();
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /@page\s*\{\s*size:\s*A4;/);
  assert.match(html, /Table of Contents — Complete 14-Step Admission Journey/);
  assert.match(html, /Undergraduate Admission Guidance 2027/);
  assert.match(html, /01\. Admission Overview/);
  assert.match(html, /04\. Programme Comparison/);
  assert.match(html, /06\. Merit Formula &amp; CPN Explanation/);
  assert.match(html, /14\. Official Sources &amp; Final Preparation/);
  assert.match(
    html,
    /SAU mein undergraduate admission hasil karne ke liye zaroori hai ke tum admission process/,
  );
  assert.match(html, /Rs\. 40,000/);
  assert.match(html, /Rs\. 44,000/);
  assert.match(html, /1840/);
  assert.match(html, /1222/);
  assert.match(html, /680/);
  assert.match(html, /326/);
  assert.match(html, /250/);
  assert.match(html, /Printable Admission Documents Checklist/);
  assert.match(html, /Admission Terms Dictionary/);
  assert.match(html, /SAU Mentor Ki Advice/);
  assert.match(html, /NOT an official publication of Sindh Agriculture University/);
  assert.match(html, /02 December 2026/);
  assert.doesNotMatch(html, /<input\b/i, 'Standalone A4 guide must not embed interactive calculator inputs');
});

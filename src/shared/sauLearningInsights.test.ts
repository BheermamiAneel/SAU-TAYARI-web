import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

const root = process.cwd();
const sourcePath = path.resolve(
  root,
  'public/assets/aistudio/SAU_Tayari_Premium_Intelligence_Dashboard_97ab8461.html',
);
const targetPath = path.resolve(
  root,
  'public/SAU Learning Insights/SAU_Tayari_Premium_Intelligence_Dashboard.html',
);

test('redesigned SAU Learning Insights HTML exists and parses cleanly without external dependencies or Firebase', () => {
  assert.equal(fs.existsSync(targetPath), true);
  const html = fs.readFileSync(targetPath, 'utf8');

  assert.equal(html.includes('SAU Learning Insights'), true);
  assert.equal(html.includes('firebase'), false);
  assert.equal(html.includes('firestore'), false);
  assert.equal(/https?:\/\//i.test(html), false);

  const dataMatch = html.match(
    /<script id="sau-learning-insights-data" type="application\/json">([\s\S]*?)<\/script>/,
  );
  assert.ok(dataMatch, 'Embedded JSON dataset script tag must exist');
  const data = JSON.parse(dataMatch[1].replace(/<\\\//g, '</'));
  assert.equal(data.subjects.length, 5);

  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  // Syntax check inline JS
  assert.doesNotThrow(() => new Function(scripts[0][1]));
});

test('preserves 100% of original subjects, topic clusters, bullet points, MCQs, answers, explanations, and repeat years', () => {
  const srcHtml = fs.readFileSync(sourcePath, 'utf8');
  const dstHtml = fs.readFileSync(targetPath, 'utf8');

  const dataMatch = dstHtml.match(
    /<script id="sau-learning-insights-data" type="application\/json">([\s\S]*?)<\/script>/,
  );
  assert.ok(dataMatch);
  const data = JSON.parse(dataMatch[1].replace(/<\\\//g, '</'));

  const srcSubjects = [
    ...srcHtml.matchAll(/<section class="subject-section" id="([^"]+)">([\s\S]*?)<\/section>/g),
  ];
  assert.equal(srcSubjects.length, 5);

  let totalMcqs = 0;
  let totalTopics = 0;

  srcSubjects.forEach(([, id, body], sIdx) => {
    const targetSubj = data.subjects[sIdx];
    assert.equal(targetSubj.id, id);

    const srcTopics = [
      ...body.matchAll(
        /<div class="topic-row">([\s\S]*?)<\/div>\s*(?=<div class="topic-row">|<\/div>\s*<div class="panel focus-panel">)/g,
      ),
    ];
    assert.equal(targetSubj.topics.length, srcTopics.length);
    totalTopics += srcTopics.length;

    srcTopics.forEach(([, tBody], tIdx) => {
      const tName = decodeEntities((tBody.match(/<b>([\s\S]*?)<\/b>/) || [])[1] || '');
      const tPct = decodeEntities((tBody.match(/<em>([\s\S]*?)<\/em>/) || [])[1] || '');
      const bullets = [...tBody.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) =>
        decodeEntities(li),
      );
      assert.equal(targetSubj.topics[tIdx].name, tName);
      assert.equal(targetSubj.topics[tIdx].percent, tPct);
      assert.deepEqual(targetSubj.topics[tIdx].bullets, bullets);
    });

    const srcMcqs = [
      ...body.matchAll(/<details class="mcq" data-search="([^"]*)">([\s\S]*?)<\/details>/g),
    ];
    assert.equal(targetSubj.mcqs.length, srcMcqs.length);
    totalMcqs += srcMcqs.length;

    srcMcqs.forEach(([, , mBody], mIdx) => {
      const qno = decodeEntities((mBody.match(/<span class="qno">([\s\S]*?)<\/span>/) || [])[1] || '');
      const qtext = decodeEntities(
        (mBody.match(/<span class="qtext">([\s\S]*?)<\/span>/) || [])[1] || '',
      );
      const stars = decodeEntities(
        (mBody.match(/<span class="repeat-stars"[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '',
      );
      const repeatLabel = decodeEntities(
        (mBody.match(/<span class="repeat-count">([\s\S]*?)<\/span>/) || [])[1] || '',
      );
      const answer = decodeEntities(
        (mBody.match(/<div class="answer">[\s\S]*?<strong>([\s\S]*?)<\/strong>/) || [])[1] || '',
      );
      const explanation = decodeEntities(
        (mBody.match(/<div class="answer">[\s\S]*?<p>([\s\S]*?)<\/p>/) || [])[1] || '',
      );
      const years = decodeEntities(
        (mBody.match(/<small class="years">([\s\S]*?)<\/small>/) || [])[1] || '',
      );

      const dstMcq = targetSubj.mcqs[mIdx];
      assert.equal(dstMcq.qno, qno);
      assert.equal(dstMcq.qtext, qtext);
      assert.equal(dstMcq.stars, stars);
      assert.equal(dstMcq.repeatLabel, repeatLabel);
      assert.equal(dstMcq.answer, answer);
      assert.equal(dstMcq.explanation, explanation);
      assert.equal(dstMcq.years, years);
    });
  });

  assert.equal(totalTopics, 22);
  assert.equal(totalMcqs, 89);
});

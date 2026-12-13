import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADMISSION_VERIFICATION_DATE,
  calculateIndicativeMerit,
  GUIDANCE_SECTIONS,
  HOSTEL_FEE_TABLE_IV,
  PROGRAM_ELIGIBILITY_ROWS,
  REGULAR_FEE_TABLE_I,
  SELF_FINANCE_FEE_TABLE_II,
  TABLE_IX_UMERKOT_SEATS,
  TABLE_V_MAIN_CAMPUS_SEATS,
  TABLE_VI_DISTRICT_MERIT_SEATS,
  TABLE_VII_ADDITIONAL_BS_SEATS,
  TABLE_VIII_KCAMS_SEATS,
} from './admissionGuidance2027';
import {
  calculateJourneyPercentage,
  comparePrograms,
  DOCUMENTS_CHECKLIST_ITEMS,
  EMPTY_JOURNEY_PROGRESS,
  JOURNEY_INTRO_DATA,
  loadChecklistState,
  loadJourneyProgress,
  markJourneyStepCompleted,
  markJourneyStepVisited,
  MERIT_EXAMPLES,
  saveChecklistState,
  saveJourneyProgress,
  toggleChecklistItem,
  type StorageLike,
} from './admissionGuidanceJourneyData';

test('GUIDANCE_SECTIONS defines all 14 required sections in exact journey order', () => {
  assert.equal(GUIDANCE_SECTIONS.length, 14);
  assert.equal(ADMISSION_VERIFICATION_DATE, '02 December 2026');
  const titles = GUIDANCE_SECTIONS.map((s) => s.title);
  assert.deepEqual(titles, [
    'Admission Overview',
    'Important Dates',
    'Programme Eligibility',
    'Programme Comparison',
    'Entry Test Pattern',
    'Merit Formula & CPN Explanation',
    'Regular Fee Structure',
    'Self-Finance Fee Structure',
    'Seat Distribution',
    'Admission Categories',
    'Rural & Urban Policy',
    'Required Documents',
    'Important Admission Rules',
    'Official Sources & Final Preparation',
  ]);
  assert.equal(GUIDANCE_SECTIONS.find((s) => s.id === 'sources')?.verifiedBadge, false);
  assert.equal(GUIDANCE_SECTIONS.find((s) => s.id === 'overview')?.verifiedBadge, true);
});

test('JOURNEY_INTRO_DATA preserves the exact required Roman Urdu intro copy', () => {
  assert.equal(JOURNEY_INTRO_DATA.totalSteps, 14);
  assert.equal(
    JOURNEY_INTRO_DATA.exactRomanUrduIntro,
    'SAU mein undergraduate admission hasil karne ke liye zaroori hai ke tum admission process, eligibility, entry test, merit, fees aur university ke rules ko achhi tarah samjho. Ye complete guide tumhein shuru se aakhir tak step-by-step samajhne mein madad degi.',
  );
});

test('PROGRAM_ELIGIBILITY_ROWS includes all 16 programs with corrected 2022/2024 windows and 80:20 ratios', () => {
  assert.equal(PROGRAM_ELIGIBILITY_ROWS.length, 16);
  const byName = new Map(PROGRAM_ELIGIBILITY_ROWS.map((r) => [r.program, r]));

  assert.match(byName.get('Doctor of Veterinary Medicine (DVM)')!.examYearWindow, /2024/);
  assert.match(byName.get('BS Poultry Science')!.examYearWindow, /2022/);
  assert.doesNotMatch(byName.get('BS Poultry Science')!.examYearWindow, /2024/);
  assert.match(byName.get('BS Fisheries & Aquaculture')!.examYearWindow, /2022/);
  assert.match(byName.get('BS Dairy Technology')!.examYearWindow, /2022/);

  assert.equal(
    byName.get('BSc (Agri.) Hons. — Crop Production')!.ratioNote,
    '80% Pre-Medical & 20% Pre-Engineering (Main Campus)',
  );
  assert.equal(
    byName.get('BSc (Agri.) Hons. — Crop Protection')!.ratioNote,
    '80% Pre-Medical & 20% Pre-Engineering',
  );
  assert.equal(
    byName.get('BSc (Agri.) Hons. — Agricultural Social Sciences')!.ratioNote,
    '80% Pre-Engineering & 20% Pre-Medical',
  );
});

test('Table I and Table II row sums match verified official semester totals', () => {
  for (let sem = 0; sem < 10; sem += 1) {
    const regularSum = REGULAR_FEE_TABLE_I.rows.reduce((acc, row) => acc + row.semesters[sem], 0);
    assert.equal(regularSum, REGULAR_FEE_TABLE_I.semesterTotals[sem]);

    const sfSum = SELF_FINANCE_FEE_TABLE_II.rows.reduce((acc, row) => acc + row.semesters[sem], 0);
    assert.equal(sfSum, SELF_FINANCE_FEE_TABLE_II.semesterTotals[sem]);
  }
  assert.equal(HOSTEL_FEE_TABLE_IV.total, 'Rs. 18,000');
});

test('Seat tables V, VI, VII, VIII, and IX sums match exact official policy figures', () => {
  const grandV = TABLE_V_MAIN_CAMPUS_SEATS.find((r) => r.group === 'Total');
  assert.equal(grandV?.total, 1840);

  const nonSubTotalVI = TABLE_VI_DISTRICT_MERIT_SEATS.filter((r) => !r.isSubTotal);
  const sumVI = nonSubTotalVI.reduce((acc, r) => acc + r.total, 0);
  assert.equal(sumVI, 1222);

  for (const row of TABLE_VI_DISTRICT_MERIT_SEATS) {
    const colSum = row.seats.reduce((a, b) => a + b, 0);
    assert.equal(colSum, row.total, `Table VI row ${row.district} sum mismatch`);
  }

  const nonSubTotalVII = TABLE_VII_ADDITIONAL_BS_SEATS.filter((r) => !r.isSubTotal);
  const sumVII = nonSubTotalVII.reduce((acc, r) => acc + r.total, 0);
  assert.equal(sumVII, 680);

  for (const row of TABLE_VII_ADDITIONAL_BS_SEATS) {
    const colSum = row.seats.reduce((a, b) => a + b, 0);
    assert.equal(colSum, row.total, `Table VII row ${row.district} sum mismatch`);
  }

  assert.equal(
    TABLE_VIII_KCAMS_SEATS.rows.reduce((a, b) => a + b.seats, 0),
    TABLE_VIII_KCAMS_SEATS.total,
  );
  assert.equal(TABLE_VIII_KCAMS_SEATS.total, 326);

  assert.equal(
    TABLE_IX_UMERKOT_SEATS.rows.reduce((a, b) => a + b.seats, 0),
    TABLE_IX_UMERKOT_SEATS.total,
  );
  assert.equal(TABLE_IX_UMERKOT_SEATS.total, 250);
});

test('calculateIndicativeMerit applies 10/20/70 formula and optional 1%/yr deduction accurately', () => {
  const res = calculateIndicativeMerit({
    matricPercentage: 80,
    intermediatePercentage: 75,
    entryTestMarks: 60,
  });
  assert.equal(res.matricComponent, 8);
  assert.equal(res.interComponent, 15);
  assert.equal(res.entryTestComponent, 42);
  assert.equal(res.aggregate, 65);
  assert.equal(res.meetsEntryTestPassThreshold, true);

  assert.equal(MERIT_EXAMPLES[0].result.aggregate, 65);
  assert.equal(MERIT_EXAMPLES[1].result.aggregate, 64.6);
  assert.equal(MERIT_EXAMPLES[2].result.meetsEntryTestPassThreshold, false);
});

test('comparePrograms compares selected programmes and highlights official differences in Roman Urdu', () => {
  const res = comparePrograms([5, 16, 8]); // BE (Agri.), BS Poultry, BSCS
  assert.equal(res.items.length, 3);
  assert.equal(res.items[0].minimumMarks, 'Kam az kam 60% marks');
  assert.equal(res.items[1].minimumMarks, 'Kam az kam 50% marks');
  assert.match(res.items[2].deficiencyRequirement, /2 Maths deficiency courses/);
  assert.ok(res.keyDifferencesRomanUrdu.some((d) => d.includes('Minimum Marks')));
  assert.ok(res.keyDifferencesRomanUrdu.some((d) => d.includes('Passing-Year Window')));
  assert.ok(res.keyDifferencesRomanUrdu.some((d) => d.includes('Self-Finance Seat Cost')));
});

test('Journey progress & Documents checklist persist safely and survive unavailable/throwing storage', () => {
  const store = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
  };

  let progress = loadJourneyProgress(mockStorage);
  assert.deepEqual(progress, EMPTY_JOURNEY_PROGRESS);
  assert.equal(calculateJourneyPercentage(progress), 0);

  progress = markJourneyStepVisited(progress, 'overview');
  progress = markJourneyStepCompleted(progress, 'overview');
  progress = markJourneyStepVisited(progress, 'dates');
  saveJourneyProgress(progress, mockStorage);

  const reloaded = loadJourneyProgress(mockStorage);
  assert.equal(reloaded.started, true);
  assert.deepEqual(reloaded.visitedIds, ['overview', 'dates']);
  assert.deepEqual(reloaded.completedIds, ['overview']);
  assert.equal(reloaded.lastVisitedId, 'dates');
  assert.equal(calculateJourneyPercentage(reloaded), Math.round((2 / 14) * 100));

  let checked = toggleChecklistItem([], DOCUMENTS_CHECKLIST_ITEMS[0].id);
  checked = toggleChecklistItem(checked, DOCUMENTS_CHECKLIST_ITEMS[1].id);
  saveChecklistState(checked, mockStorage);
  assert.deepEqual(loadChecklistState(mockStorage), [
    DOCUMENTS_CHECKLIST_ITEMS[0].id,
    DOCUMENTS_CHECKLIST_ITEMS[1].id,
  ]);
  checked = toggleChecklistItem(checked, DOCUMENTS_CHECKLIST_ITEMS[0].id);
  assert.deepEqual(checked, [DOCUMENTS_CHECKLIST_ITEMS[1].id]);

  // Unavailable or throwing storage fallback
  const throwingStorage: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.deepEqual(loadJourneyProgress(null), EMPTY_JOURNEY_PROGRESS);
  assert.deepEqual(loadJourneyProgress(throwingStorage), EMPTY_JOURNEY_PROGRESS);
  assert.doesNotThrow(() => saveJourneyProgress(reloaded, throwingStorage));
  assert.deepEqual(loadChecklistState(throwingStorage), []);
  assert.doesNotThrow(() => saveChecklistState(checked, throwingStorage));
});

test('Admission Guidance modules remain zero-Firestore and calculator-free', () => {
  const guidanceFiles = [
    'src/shared/admissionGuidance2027.ts',
    'src/shared/admissionGuidanceJourneyData.ts',
    'src/components/admission/GuidanceJourneyWidgets.tsx',
    'src/components/admission/AdmissionGuidanceSections.tsx',
    'src/pages/AdmissionGuidancePage.tsx',
    'src/utils/admissionGuideHtml.ts',
  ];

  for (const relPath of guidanceFiles) {
    const absPath = path.resolve(process.cwd(), relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    assert.doesNotMatch(
      content,
      /firebase\/firestore|firestoreService|getFirestore|onSnapshot|setDoc|addDoc|updateDoc|deleteDoc/,
      `${relPath} must contain zero Firestore imports or operations`,
    );
    assert.doesNotMatch(
      content,
      /MeritCalculatorPanel/,
      `${relPath} must not embed interactive MeritCalculatorPanel inside Admission Guidance`,
    );
  }
});

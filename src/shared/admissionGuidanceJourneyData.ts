import {
  calculateIndicativeMerit,
  GUIDANCE_SECTIONS,
  OFFICIAL_POLICY_2027_URL,
  OFFICIAL_PORTAL_URL,
  PROGRAM_ELIGIBILITY_ROWS,
  SELF_FINANCE_SEAT_TABLE_III,
  type GuidanceSectionId,
  type ProgramEligibilityRow,
  type VerificationStatus,
} from './admissionGuidance2027';

export const JOURNEY_PROGRESS_STORAGE_KEY = 'sau_tayari_guidance_journey_2027';
export const DOCUMENTS_CHECKLIST_STORAGE_KEY = 'sau_tayari_docs_checklist_2027';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface JourneyProgressState {
  started: boolean;
  visitedIds: GuidanceSectionId[];
  completedIds: GuidanceSectionId[];
  lastVisitedId: GuidanceSectionId | null;
}

const VALID_SECTION_SET = new Set<GuidanceSectionId>(GUIDANCE_SECTIONS.map((s) => s.id));

function sanitizeSectionIds(raw: unknown): GuidanceSectionId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<GuidanceSectionId>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_SECTION_SET.has(item as GuidanceSectionId)) {
      seen.add(item as GuidanceSectionId);
    }
  }
  return Array.from(seen);
}

export const EMPTY_JOURNEY_PROGRESS: JourneyProgressState = {
  started: false,
  visitedIds: [],
  completedIds: [],
  lastVisitedId: null,
};

export function loadJourneyProgress(storage?: StorageLike | null): JourneyProgressState {
  const target = storage ?? (typeof window !== 'undefined' ? safeGetLocalStorage() : null);
  if (!target) return { ...EMPTY_JOURNEY_PROGRESS };
  try {
    const raw = target.getItem(JOURNEY_PROGRESS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_JOURNEY_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<JourneyProgressState> | null;
    if (!parsed || typeof parsed !== 'object') return { ...EMPTY_JOURNEY_PROGRESS };
    const visitedIds = sanitizeSectionIds(parsed.visitedIds);
    const completedIds = sanitizeSectionIds(parsed.completedIds);
    const lastVisitedId =
      typeof parsed.lastVisitedId === 'string' &&
      VALID_SECTION_SET.has(parsed.lastVisitedId as GuidanceSectionId)
        ? (parsed.lastVisitedId as GuidanceSectionId)
        : null;
    return {
      started: Boolean(parsed.started || visitedIds.length > 0 || completedIds.length > 0),
      visitedIds,
      completedIds,
      lastVisitedId,
    };
  } catch {
    return { ...EMPTY_JOURNEY_PROGRESS };
  }
}

export function saveJourneyProgress(
  state: JourneyProgressState,
  storage?: StorageLike | null,
): JourneyProgressState {
  const target = storage ?? (typeof window !== 'undefined' ? safeGetLocalStorage() : null);
  const normalized: JourneyProgressState = {
    started: Boolean(state.started),
    visitedIds: sanitizeSectionIds(state.visitedIds),
    completedIds: sanitizeSectionIds(state.completedIds),
    lastVisitedId:
      state.lastVisitedId && VALID_SECTION_SET.has(state.lastVisitedId)
        ? state.lastVisitedId
        : null,
  };
  if (target) {
    try {
      target.setItem(JOURNEY_PROGRESS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota / private-mode write errors gracefully
    }
  }
  return normalized;
}

export function markJourneyStepVisited(
  current: JourneyProgressState,
  sectionId: GuidanceSectionId,
): JourneyProgressState {
  const visitedIds = current.visitedIds.includes(sectionId)
    ? current.visitedIds
    : [...current.visitedIds, sectionId];
  return {
    started: true,
    visitedIds,
    completedIds: current.completedIds,
    lastVisitedId: sectionId,
  };
}

export function markJourneyStepCompleted(
  current: JourneyProgressState,
  sectionId: GuidanceSectionId,
): JourneyProgressState {
  const visitedIds = current.visitedIds.includes(sectionId)
    ? current.visitedIds
    : [...current.visitedIds, sectionId];
  const completedIds = current.completedIds.includes(sectionId)
    ? current.completedIds
    : [...current.completedIds, sectionId];
  return {
    started: true,
    visitedIds,
    completedIds,
    lastVisitedId: sectionId,
  };
}

export function calculateJourneyPercentage(state: JourneyProgressState): number {
  const uniqueCount = new Set([...state.visitedIds, ...state.completedIds]).size;
  return Math.round((uniqueCount / GUIDANCE_SECTIONS.length) * 100);
}

export function safeGetLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export const JOURNEY_INTRO_DATA = {
  heading: 'Start Your Admission Journey',
  exactRomanUrduIntro:
    'SAU mein undergraduate admission hasil karne ke liye zaroori hai ke tum admission process, eligibility, entry test, merit, fees aur university ke rules ko achhi tarah samjho. Ye complete guide tumhein shuru se aakhir tak step-by-step samajhne mein madad degi.',
  totalSteps: GUIDANCE_SECTIONS.length,
  explanation:
    'Is 14-step connected journey mein har stage ko tarteeb se samjhaya gaya hai — Admission Overview se le kar Important Dates, Eligibility, Programme Comparison, Entry Test, Merit Formula, Fees, Seats, Categories, Rural/Urban Policy, Documents aur Official Sources tak. Relevant steps ke andar FAQs, Admission Terms Dictionary aur Official Updates bhi mojood hain.',
  ctaLabel: 'Start Your Admission Journey',
};

export interface ProgramComparisonItem {
  sr: number;
  program: string;
  facultyOrCampus: string;
  campuses: string;
  subjectGroups: string;
  minimumMarks: string;
  examYearWindow: string;
  ratioNote: string;
  deficiencyRequirement: string;
  selfFinanceSindhLumpSum: string;
  selfFinanceSindhInstallments: string;
  otherProvinceSelfFinance: string;
  policyPage: string;
}

function resolveSelfFinanceCostForProgram(row: ProgramEligibilityRow): {
  sindhLump: string;
  sindhInst: string;
  otherProv: string;
} {
  const name = row.program;
  if (name.includes('DVM')) {
    const t = SELF_FINANCE_SEAT_TABLE_III.rows[0];
    return {
      sindhLump: t.sindhLumpSum,
      sindhInst: t.sindhInstallments,
      otherProv: `${t.otherProvinceLumpSum} / ${t.otherProvinceInstallments}`,
    };
  }
  if (
    name.includes('BSIT') ||
    name.includes('Computer Science') ||
    name.includes('Software Engineering')
  ) {
    const t = SELF_FINANCE_SEAT_TABLE_III.rows[1];
    const noOther = name.includes('Computer Science') || name.includes('Software Engineering');
    return {
      sindhLump: t.sindhLumpSum,
      sindhInst: t.sindhInstallments,
      otherProv: noOther
        ? 'BSCS/BSSE mein other provinces ke liye seats nahi hain'
        : `${t.otherProvinceLumpSum} / ${t.otherProvinceInstallments}`,
    };
  }
  if (
    name.includes('BE (Agri.)') ||
    name.includes('BSc (Agri.)') ||
    name.includes('Food Sciences') ||
    name.includes('Human Nutrition')
  ) {
    const t = SELF_FINANCE_SEAT_TABLE_III.rows[2];
    return {
      sindhLump: t.sindhLumpSum,
      sindhInst: t.sindhInstallments,
      otherProv: `${t.otherProvinceLumpSum} / ${t.otherProvinceInstallments}`,
    };
  }
  const t = SELF_FINANCE_SEAT_TABLE_III.rows[3];
  return {
    sindhLump: t.sindhLumpSum,
    sindhInst: t.sindhInstallments,
    otherProv: t.otherProvinceLumpSum,
  };
}

export interface ProgramComparisonResult {
  items: ProgramComparisonItem[];
  keyDifferencesRomanUrdu: string[];
}

export const PROGRAM_COMPARE_PRESETS = [
  {
    id: 'vet-window',
    label: 'DVM vs BS Poultry Science vs BS Dairy Technology',
    srList: [1, 16, 12],
  },
  {
    id: 'computing',
    label: 'BSCS vs BSIT vs BSSE',
    srList: [8, 7, 9],
  },
  {
    id: 'agri-ratios',
    label: 'Crop Production vs Crop Protection vs Social Sciences',
    srList: [2, 3, 4],
  },
  {
    id: 'eng-vs-aiet',
    label: 'BE (Agri.) vs BS AIET',
    srList: [5, 6],
  },
] as const;

export function comparePrograms(programSrList: number[]): ProgramComparisonResult {
  const uniqueSrs = Array.from(
    new Set(programSrList.filter((sr) => Number.isInteger(sr) && sr >= 1)),
  ).slice(0, 3);

  const selectedRows = uniqueSrs
    .map((sr) => PROGRAM_ELIGIBILITY_ROWS.find((r) => r.sr === sr))
    .filter((r): r is ProgramEligibilityRow => Boolean(r));

  const items: ProgramComparisonItem[] = selectedRows.map((row) => {
    const feeInfo = resolveSelfFinanceCostForProgram(row);
    const hasDeficiency = Boolean(row.footnote && row.footnote.includes('deficiency'));
    return {
      sr: row.sr,
      program: row.program,
      facultyOrCampus: row.facultyOrCampus,
      campuses: row.campuses,
      subjectGroups: row.subjectGroups,
      minimumMarks: row.minimumMarks,
      examYearWindow: row.examYearWindow,
      ratioNote: row.ratioNote ?? 'Policy mein koi alag 80:20 subject ratio darj nahi',
      deficiencyRequirement: hasDeficiency
        ? 'Pre-Medical students ko pehle saal (zero semester samait) 2 Maths deficiency courses (06 credit hours) parhna honge'
        : 'Koi alag deficiency course shart nahi',
      selfFinanceSindhLumpSum: feeInfo.sindhLump,
      selfFinanceSindhInstallments: feeInfo.sindhInst,
      otherProvinceSelfFinance: feeInfo.otherProv,
      policyPage: row.policyPage,
    };
  });

  const diffs: string[] = [];
  if (items.length >= 2) {
    const marksSet = new Set(items.map((i) => i.minimumMarks));
    if (marksSet.size > 1) {
      diffs.push(
        `Minimum Marks mein farq hai: ${items
          .map((i) => `${i.program} (${i.minimumMarks})`)
          .join(' vs ')}.`,
      );
    }

    const windowSet = new Set(items.map((i) => i.examYearWindow));
    if (windowSet.size > 1) {
      diffs.push(
        `Passing-Year Window alag hai: ${items
          .map((i) => `${i.program} (${i.examYearWindow})`)
          .join(' jabke ')}.`,
      );
    }

    const ratioItems = items.filter((i) => i.ratioNote.includes('80%'));
    if (ratioItems.length > 0) {
      diffs.push(
        `Subject Ratio Check: ${ratioItems
          .map((i) => `${i.program}: ${i.ratioNote}`)
          .join(' | ')}.`,
      );
    }

    const feeSet = new Set(items.map((i) => i.selfFinanceSindhLumpSum));
    if (feeSet.size > 1) {
      diffs.push(
        `Self-Finance Seat Cost (Sindh Lump Sum) mukhtalif hai: ${items
          .map((i) => `${i.program} (${i.selfFinanceSindhLumpSum})`)
          .join(' vs ')}.`,
      );
    }

    const campusSet = new Set(items.map((i) => i.campuses));
    if (campusSet.size > 1) {
      diffs.push(
        `Campus Availability alag hai: ${items
          .map((i) => `${i.program} -> ${i.campuses}`)
          .join(' | ')}.`,
      );
    }

    if (diffs.length === 0) {
      diffs.push(
        'Muntakhib kiye gaye programmes ke basic minimum marks (50%) aur exam year conditions ek jaisi hain; sirf faculty, subject groups aur campus availability par dhyan do.',
      );
    }
  }

  return {
    items,
    keyDifferencesRomanUrdu: diffs,
  };
}

export interface MeritExampleScenario {
  id: string;
  title: string;
  badgeText: string;
  status: VerificationStatus;
  matricPct: number;
  interPct: number;
  entryTestMarks: number;
  passedInterBefore2026: boolean;
  yearsBefore2026: number;
  explanationRomanUrdu: string;
  result: ReturnType<typeof calculateIndicativeMerit>;
}

export const MERIT_EXAMPLES: MeritExampleScenario[] = [
  {
    id: 'fresh-2026',
    title: 'Misal 1: Fresh Candidate (Intermediate Annual 2026)',
    badgeText: 'Indicative Example',
    status: 'guidance',
    matricPct: 80,
    interPct: 75,
    entryTestMarks: 60,
    passedInterBefore2026: false,
    yearsBefore2026: 0,
    explanationRomanUrdu:
      'Agar tumhare Matric mein 80%, Intermediate (ya HSC-I) mein 75% aur Entry Test mein 60/100 marks aate hain aur tum 2026 ke fresh candidate ho, to koi year deduction nahi hogi. CPN = (80 × 0.10) + (75 × 0.20) + (60 × 0.70) = 8.00 + 15.00 + 42.00 = 65.00%.',
    result: calculateIndicativeMerit({
      matricPercentage: 80,
      intermediatePercentage: 75,
      entryTestMarks: 60,
    }),
  },
  {
    id: 'gap-2024',
    title: 'Misal 2: Purana Candidate (Intermediate Annual 2024 — 2 Saal Deduction)',
    badgeText: 'Indicative Example',
    status: 'guidance',
    matricPct: 80,
    interPct: 75,
    entryTestMarks: 60,
    passedInterBefore2026: true,
    yearsBefore2026: 2,
    explanationRomanUrdu:
      'Policy Clause IV.5–6 (PDF p. 13) ke mutabiq 2024 aur 2025 wale candidates ki merit HSC-II marks par banti hai aur har saal (2026 se pehle) 1% aggregate deduction hoti hai. 2024 ke candidate ke liye 2% minus hokar effective Intermediate 73% banegi: (80 × 0.10) + (73 × 0.20) + (60 × 0.70) = 8.00 + 14.60 + 42.00 = 64.60%.',
    result: calculateIndicativeMerit({
      matricPercentage: 80,
      intermediatePercentage: 75,
      entryTestMarks: 60,
      passedInterBefore2026: true,
      yearsBefore2026: 2,
    }),
  },
  {
    id: 'below-passing',
    title: 'Misal 3: Entry Test mein 25 se Kam Marks (Ineligible Case)',
    badgeText: 'Policy Threshold Check',
    status: 'verified',
    matricPct: 90,
    interPct: 90,
    entryTestMarks: 24,
    passedInterBefore2026: false,
    yearsBefore2026: 0,
    explanationRomanUrdu:
      'Agar Matric aur Inter dono mein 90% hon lekin Entry Test mein 24/100 marks aayein (yani 25 se kam), to beshak formula se 43.80% ban raha ho, Policy Clause IV.1 (PDF p. 12) ke mutabiq candidate admission ke liye INELIGIBLE hoga.',
    result: calculateIndicativeMerit({
      matricPercentage: 90,
      intermediatePercentage: 90,
      entryTestMarks: 24,
    }),
  },
];

export interface DocumentChecklistItem {
  id: string;
  category: 'portal' | 'test-interview';
  title: string;
  detailRomanUrdu: string;
  policyRef: string;
}

export const DOCUMENTS_CHECKLIST_ITEMS: DocumentChecklistItem[] = [
  {
    id: 'doc-photo',
    category: 'portal',
    title: 'Passport-Size Color Photograph (White/Blue Background)',
    detailRomanUrdu: 'Taza front-facing passport-size tasveer jiska background saaf white ya blue ho.',
    policyRef: 'Clause I.4(e)(i), PDF p. 2',
  },
  {
    id: 'doc-challan',
    category: 'portal',
    title: 'Paid HBL Challan / 1Bill Fee Receipt (Rs. 3,000 per Seat/Quota)',
    detailRomanUrdu: 'HBL Account No. 00427991859703 ya 1Bill ke zariye har selected seat/quota ka paid receipt upload karna.',
    policyRef: 'Clause I.4(b,e), PDF pp. 1–2',
  },
  {
    id: 'doc-cnic-contact',
    category: 'portal',
    title: 'Valid CNIC / Form-B, Active Email, Mobile & WhatsApp Number',
    detailRomanUrdu: 'Online registration ke liye apna valid CNIC/Form-B aur active WhatsApp/email lazmi verify karo.',
    policyRef: 'Clause I.4(a), PDF p. 1',
  },
  {
    id: 'doc-portal-live',
    category: 'portal',
    title: 'Live Portal Uploads Verification (admission.sau.edu.pk)',
    detailRomanUrdu: 'Final submit karne se pehle portal par maange gaye tamam active fields aur document scans check karo.',
    policyRef: 'Clause I.3, PDF p. 1',
  },
  {
    id: 'doc-admit-slip',
    category: 'test-interview',
    title: 'Printed Entry Test Admit Slip + Original CNIC / Form-B',
    detailRomanUrdu: 'Entry Test ke din portal se print kiya hua Admit Slip aur original CNIC / Form-B laazmi saath le jao.',
    policyRef: 'Clause I.4(h), PDF p. 2',
  },
  {
    id: 'doc-originals',
    category: 'test-interview',
    title: 'Tamam Original Academic Certificates, Marks Sheets & Domicile/PRC',
    detailRomanUrdu: 'Interview ke din Matric, Inter (ya equivalent IBCC), Domicile/PRC aur quota certificates ke originals pesh karna honge.',
    policyRef: 'Clause I.5, PDF p. 2',
  },
  {
    id: 'doc-sf-request',
    category: 'test-interview',
    title: 'Self-Finance Written Request (Sirf Self-Finance Applicants ke Liye)',
    detailRomanUrdu: 'Agar Self-Finance seat chahiye to interview se pehle ya interview par Director Admissions ke naam written request saath rakho.',
    policyRef: 'Clause I.4(f), PDF p. 2',
  },
];

export function loadChecklistState(storage?: StorageLike | null): string[] {
  const target = storage ?? (typeof window !== 'undefined' ? safeGetLocalStorage() : null);
  if (!target) return [];
  const validIds = new Set(DOCUMENTS_CHECKLIST_ITEMS.map((d) => d.id));
  try {
    const raw = target.getItem(DOCUMENTS_CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id))));
  } catch {
    return [];
  }
}

export function saveChecklistState(
  checkedIds: string[],
  storage?: StorageLike | null,
): string[] {
  const validIds = new Set(DOCUMENTS_CHECKLIST_ITEMS.map((d) => d.id));
  const clean = Array.from(new Set(checkedIds.filter((id) => validIds.has(id))));
  const target = storage ?? (typeof window !== 'undefined' ? safeGetLocalStorage() : null);
  if (target) {
    try {
      target.setItem(DOCUMENTS_CHECKLIST_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return clean;
}

export function toggleChecklistItem(checkedIds: string[], itemId: string): string[] {
  if (checkedIds.includes(itemId)) {
    return checkedIds.filter((id) => id !== itemId);
  }
  return [...checkedIds, itemId];
}

export interface SectionWarningItem {
  kind: 'official' | 'practical';
  title: string;
  detailRomanUrdu: string;
}

export const SECTION_WARNINGS: Partial<Record<GuidanceSectionId, SectionWarningItem[]>> = {
  dates: [
    {
      kind: 'official',
      title: 'Mazeed Extension Nahi Hogi (Official Notice)',
      detailRomanUrdu:
        'SAU Press Release (15 Nov 2026) mein wazeh likha hai ke 05 December 2026 ke baad koi mazeed date extension nahi milegi, aur submit karne ke baad Test Centre tabdeel nahi hota (Clause I.4(d)).',
    },
    {
      kind: 'practical',
      title: 'Umerkot Campus Applicants ke Liye Khas Note',
      detailRomanUrdu:
        'Umerkot Campus ke alag Entry Test ki tareekh aur venue abhi Awaiting Official Confirmation hai. Agar tum wait nahi karna chahte to tum 13 December 2026 ko Public School, Hyderabad mein bhi test de sakte ho.',
    },
  ],
  eligibility: [
    {
      kind: 'official',
      title: 'Supplementary 2026 Candidates Eligible Nahi Hain',
      detailRomanUrdu:
        'Policy Clause III.2 (PDF p. 4) ke mutabiq Intermediate Supplementary Exam 2026 mein baithne ya pass karne wale candidates eligible NAHI hain. Sirf Supplementary 2024 aur 2025 wale candidates consider honge.',
    },
    {
      kind: 'official',
      title: 'Annual 2022 vs Annual 2024 Difference Yaad Rakho',
      detailRomanUrdu:
        'DVM mein sirf Annual 2024 tak wale apply kar sakte hain, jabke BS Poultry Science, BS Fisheries & Aquaculture, BS Dairy Technology, BS Environmental Science aur BS AIET mein Annual 2022 tak wale apply kar sakte hain.',
    },
  ],
  comparison: [
    {
      kind: 'practical',
      title: 'Sirf Confirmed Policy Fields Ka Muqabla',
      detailRomanUrdu:
        'Yahan sirf official SAU 2027 Policy PDF se verified eligibility, campus availability aur Table-III fee conditions compare ki gayi hain — kisi degree ki job guarantee ya degree duration ka andaza shamil nahi kiya gaya.',
    },
  ],
  'entry-test': [
    {
      kind: 'official',
      title: '25 Marks se Kam = Admission Se Bahar',
      detailRomanUrdu:
        'Entry Test mein kam az kam 25/100 marks lena zaroori hai. 24 ya us se kam marks par candidate merit ke liye in-eligible ho jata hai, chahe Matric aur Inter ke marks kitne hi zyada hon (Clause IV.1).',
    },
  ],
  merit: [
    {
      kind: 'official',
      title: 'Pre-2026 Candidates par 1% Saalana Deduction',
      detailRomanUrdu:
        'Agar tumne Intermediate 2026 se pehle pass ki hai to har guzre saal ke liye 1% marks Intermediate se minus kiye jayenge (Clause IV.6). Sirf official SAU merit list hi final maani jayegi.',
    },
  ],
  'self-finance-fee': [
    {
      kind: 'official',
      title: 'Tax Limit > Rs. 500,000 & Installment Pehli Qist Rule',
      detailRomanUrdu:
        'Table-III ke mutabiq jahan kul fees Rs. 500,000 se zyada ho wahan prevailing government taxes lagte hain (PDF mein 5% fixed rate nahi likha). Installments par admission ke waqt pehli qist one-time admission fee ke sath deni hogi.',
    },
  ],
  'rural-urban': [
    {
      kind: 'official',
      title: 'Koi 70:30 Rural/Urban Quota Nahi Hai',
      detailRomanUrdu:
        'Purani afwahon par yaqeen na karo: Policy Clause III.3 (PDF p. 7) ke mutabiq 2027 mein rural aur urban domicile mein koi farq ya quota split nahi hai.',
    },
  ],
  documents: [
    {
      kind: 'official',
      title: 'Ghalat Documents Par 3 Saal ki Pabandi',
      detailRomanUrdu:
        'Clause I.4(k), I.5 aur II.4 ke mutabiq kisi bhi stage par forged ya jhoota document pakra gaya to admission cancel, tamam fees zabt aur 3 saal ke liye SAU se debarment ho jayegi.',
    },
  ],
  rules: [
    {
      kind: 'official',
      title: 'Live Interview Miss Karne Par Seat Chali Jati Hai',
      detailRomanUrdu:
        'Clause II.14(h) ke mutabiq interview slot miss karne par seat agle eligible candidate ko mil jati hai, aur once confirmed discipline tabdeel nahi hota (Clause II.14(a)).',
    },
  ],
};

export interface MentorAdviceItem {
  title: string;
  bodyRomanUrdu: string;
  noteLabel: string;
}

export const SECTION_MENTOR_ADVICE: Record<GuidanceSectionId, MentorAdviceItem> = {
  overview: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Apne district ke qareebi campus aur offered degrees ko pehle hi note kar lo. Sirf ek degree par bharosa rakhne ke bajaye apni pasand ki 2–3 degrees aur campuses (Main Campus, KCAMS, Umerkot) ke options dimagh mein rakho taa-ke interview wale din asani rahe.',
  },
  dates: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Aakhri din (05 December 2026) ka intezar bilkul mat karo — bank challan verify hone aur portal uploads mein waqt lagta hai. Form submit karne se pehle Test Centre (Hyderabad ya Sukkur) do dafa check kar lena kyunke baad mein centre change nahi hota.',
  },
  eligibility: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Apne Inter passing year aur subject group (Pre-Medical / Pre-Engineering / Pre-Computer) ko har degree ki shart se match karo. Khas taur par agar tum 2022 ya 2023 ke pass-out ho to Poultry Science, Dairy Tech, Fisheries, Environmental Science ya AIET wale options zaroor check karo.',
  },
  comparison: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Comparison table use karke kam az kam 2 ya 3 degrees ka muqabla karo — sirf naam dekh kar degree na chuno, balke minimum marks (50% vs 60%), Maths deficiency courses (BSCS/BSIT/BSSE mein Pre-Medical walon ke liye), aur Self-Finance cost ka farq samajh kar priority list banao.',
  },
  'entry-test': {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Paper mein kul 100 MCQs ke liye 100 minutes milte hain, yani har MCQ ke liye 1 minute. Pehle un subjects ko attempt karo jin par tumhein grip hai, aur 25 marks sirf minimum qualifying line hai — achhe merit ke liye 60–75+ marks ka target rakho.',
  },
  merit: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'CPN formula mein 70% weightage akela Entry Test ka hai! Agar Matric ya Inter mein thore kam marks reh gaye hain to ghabrao mat — Entry Test mein achha score tumhari aggregate position ko bohot behtar bana sakta hai.',
  },
  'regular-fee': {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'First semester ke liye Table-I ke Rs. 40,000 ke sath Accreditation fee (Rs. 1,000), exam/transport ya hostel agar lena ho (Rs. 18,000 annual) ka budget pehle se tayyar rakho taa-ke interview ke baad muqarrara waqt par challan jama ho sake.',
  },
  'self-finance-fee': {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Agar tum Self-Finance ko backup plan banana chahte ho to apne ghar walon ke sath pehle hi Lump Sum aur Installments ka farq discuss kar lo (maslan lump sum aksar installments ke total se kam hoti hai), aur yaad rakho ke Self-Finance ke liye alag application aur written request laazmi hai.',
  },
  seats: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Table-VI aur Table-VII mein apne district ki exact seats dekh kar andaza lagao ke tumhare district mein kis degree ka competition kitna zyada hai. Agar district mein seats kam hain to Divisional aur Sindh Merit stages aur doosre campuses (KCAMS / Umerkot) par bhi nazar rakho.',
  },
  categories: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Agar tum kisi reserved quota (jaise SAU Alumni, Employees Relative, Differently Abled, Sports, DAE ya Minority) ke ahl ho to uske proofs aur certificates abhi se tayyar rakho, aur interview mein yaad rakho ke ek waqt mein sirf EK category select ki ja sakti hai.',
  },
  'rural-urban': {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Agar Stage-I (District Merit) mein tumhein apni pehli pasand ki degree na mile to foran kisi na-pasandida degree par compromise karne se pehle Stage-II (Divisional Merit) ke written consent ka option samajh kar faisla karo.',
  },
  documents: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Apne tamam original documents aur unki clear attested photocopies ek alag Admission Folder mein abhi se set kar lo. Online challan ki copy aur SMS/email alerts ko hamesha save rakho.',
  },
  rules: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Interview ke din subah waqt se pehle pahunch jana, aur discipline confirm (freeze) karne se pehle 100% yaqeen kar lena kyunki confirmation ke baad degree tabdeel nahi hoti. Hamesha official email aur WhatsApp notices check karte raho.',
  },
  sources: {
    title: 'SAU Mentor Ki Advice',
    noteLabel: 'Student Guidance (Official Policy Nahi)',
    bodyRomanUrdu:
      'Kisi bhi social media group ya unverified message par bharosa karne ke bajaye hamesha admission.sau.edu.pk aur official 2027 Policy PDF se tasdeeq karo. Niche diya gaya offline A4 Guide download karke apne phone ya PC mein save kar lo aur ab SAU Tayari par mock tests shuru karo!',
  },
};

export interface NextStepCardData {
  adviceRomanUrdu: string;
  whyNextMattersRomanUrdu: string;
  isFinalComplete?: boolean;
}

export const SECTION_NEXT_STEPS: Record<GuidanceSectionId, NextStepCardData> = {
  overview: {
    adviceRomanUrdu: 'Campuses aur degrees ka naqsha samajh aane ke baad ab check karo ke apply karne aur Entry Test ki aakhri tareekh kab hai.',
    whyNextMattersRomanUrdu: 'Deadlines aur test centres samjhe baghair tumhara application form ya test slot miss ho sakta hai.',
  },
  dates: {
    adviceRomanUrdu: 'Dates note karne ke baad ab check karo ke tumhari Intermediate subjects, percentage aur passing year kis degree ke liye eligible hain.',
    whyNextMattersRomanUrdu: 'Har degree ki passing-year limit (2022 vs 2024) aur minimum marks alag hain — pehle eligibility pakki karna zaroori hai.',
  },
  eligibility: {
    adviceRomanUrdu: 'Ab jab tumhein har degree ki shartain pata chal gayi hain, to apni shortlisted degrees ko aamne-saamne rakh kar compare karo.',
    whyNextMattersRomanUrdu: 'Programme Comparison tumhein campuses, deficiency courses aur Self-Finance farq ek nazar mein samajhne mein madad dega.',
  },
  comparison: {
    adviceRomanUrdu: 'Degree choices clear karne ke baad ab dekho ke Pre-Admission Entry Test ka 100 MCQs wala paper kaisa aata hai.',
    whyNextMattersRomanUrdu: 'Subject-wise MCQs weightage jaan kar tum apni SAU Tayari mock test preparation sahi tareeqe se plan kar sakte ho.',
  },
  'entry-test': {
    adviceRomanUrdu: 'Test pattern samajhne ke baad ab dekho ke Entry Test, Inter aur Matric ke marks mil kar final CPN / merit kaise banate hain.',
    whyNextMattersRomanUrdu: 'Merit Formula samajhne se tumhein andaza hoga ke 70% Entry Test weightage tumhare admission mein kitna bada kirdar ada karta hai.',
  },
  merit: {
    adviceRomanUrdu: 'Merit formula samajhne ke baad ab Regular Merit seats ki semester-wise aur hostel fees ka kharcha check karo.',
    whyNextMattersRomanUrdu: 'Pehle semester se 10th semester tak ke charges aur separate fees jaan lena budget planning ke liye zaroori hai.',
  },
  'regular-fee': {
    adviceRomanUrdu: 'Regular fees dekhne ke baad ab Self-Finance ki semester fees, lump sum seat cost aur installments ka tareeqa samjho.',
    whyNextMattersRomanUrdu: 'Agar merit tight ho to Self-Finance cost, tax threshold (> Rs. 500,000) aur written request shart pehle se samajhna zaroori hai.',
  },
  'self-finance-fee': {
    adviceRomanUrdu: 'Fee structure ke baad ab dekho ke tumhare district aur campus mein har degree ki kitni seats available hain.',
    whyNextMattersRomanUrdu: 'Table-V se Table-IX tak seat count dekh kar tum apni degree preference list zyada samajhdari se bana sakte ho.',
  },
  seats: {
    adviceRomanUrdu: 'Seats ki ginti dekhne ke baad ab check karo ke District Merit ke ilawa kaun si reserved categories aur quotas mojood hain.',
    whyNextMattersRomanUrdu: 'Ho sakta hai tum Girls, Alumni, DAE, Pre-Computer, Sports ya kisi provincial quota ke bhi ahl ho.',
  },
  categories: {
    adviceRomanUrdu: 'Categories samajhne ke baad ab Rural aur Urban domicile policy aur 3-stage selection system (District -> Division -> Sindh) ko samjho.',
    whyNextMattersRomanUrdu: 'Is se tumhein interview mein waiting list consent aur open merit par seats fill hone ka tareeqa clear hoga.',
  },
  'rural-urban': {
    adviceRomanUrdu: 'Selection stages samajhne ke baad ab apna online portal uploads aur interview original documents checklist mukammal karo.',
    whyNextMattersRomanUrdu: 'Ek missing original document ya ghalat challan receipt tumhari poori mehnat zaya kar sakti hai.',
  },
  documents: {
    adviceRomanUrdu: 'Documents tayyar karne ke baad ab university ke sakht interview, refund aur discipline rules ko dhyan se parho.',
    whyNextMattersRomanUrdu: 'Interview slot miss karne ya degree confirm hone ke baad tabdeeli ki koshish se bachne ke liye ye rules laazmi jaanna zaroori hai.',
  },
  rules: {
    adviceRomanUrdu: 'Aakhri step mein tamam official links, verification status check karo aur offline A4 Admission Guide download karo.',
    whyNextMattersRomanUrdu: 'Official portal links aur printable PDF/HTML guide tumhare sath poore admission season mein madadgar rahega.',
  },
  sources: {
    adviceRomanUrdu:
      'Mubarak ho! Tumne SAU Undergraduate Admissions 2027 ke tamam 14 steps mukammal samajh liye hain. Ab apna A4 Guide download karo aur homepage par Mock Tests aur Aggregate Calculator ke zariye apni tayari tez karo.',
    whyNextMattersRomanUrdu:
      'Har aakhri date, Umerkot test update aur merit list ki tasdeeq hamesha admission.sau.edu.pk par zaroor check karte rehna.',
    isFinalComplete: true,
  },
};

export interface AdmissionFaqItem {
  id: string;
  sectionId: GuidanceSectionId;
  question: string;
  answerRomanUrdu: string;
  policyRef: string;
}

export const ADMISSION_FAQS: AdmissionFaqItem[] = [
  {
    id: 'faq-premed-cs',
    sectionId: 'eligibility',
    question: 'Kya Pre-Medical students BSCS, BSIT aur BS Software Engineering mein apply kar sakte hain?',
    answerRomanUrdu:
      'Haan! SAU Policy 2027 ke mutabiq Intermediate Pre-Medical students BSIT, BS Computer Science aur BS Software Engineering teeno mein eligible hain (kam az kam 50% marks ke sath). Lekin unhein pehle saal (zero semester samait) mein 2 additional Mathematics deficiency courses (kul 06 credit hours) complete karne honge.',
    policyRef: 'PDF pp. 6–7',
  },
  {
    id: 'faq-supp-2026',
    sectionId: 'eligibility',
    question: 'Kya Intermediate Supplementary Exam 2026 wale candidates eligible hain?',
    answerRomanUrdu:
      'Nahi. Policy Clause III.2 (PDF p. 4) ke mutabiq Intermediate Supplementary Examination 2026 mein appear hone ya pass karne wale candidates eligible nahi hain. Sirf Supplementary 2024 aur Supplementary 2025 wale candidates consider honge.',
    policyRef: 'Clause III.2, PDF p. 4',
  },
  {
    id: 'faq-poultry-window',
    sectionId: 'comparison',
    question: 'Kya DVM aur BS Poultry Science ki passing-year limit ek jaisi hai?',
    answerRomanUrdu:
      'Nahi. DVM mein Annual 2026 se pehle Annual 2024 tak wale candidates eligible hain, jabke BS Poultry Science, BS Fisheries & Aquaculture aur BS Dairy Technology mein Annual 2026 se pehle Annual 2022 tak wale candidates bhi eligible hain.',
    policyRef: 'PDF p. 5',
  },
  {
    id: 'faq-passing-marks',
    sectionId: 'entry-test',
    question: 'Entry Test pass karne ke liye kam az kam kitne marks chahiye?',
    answerRomanUrdu:
      'Pre-Admission Entry Test mein kam az kam 25 marks (out of 100) lena laazmi hai (Clause IV.1, PDF p. 12). 25 se kam marks par candidate merit ke liye ahl nahi rehta. Lekin seat hasil karne ke liye district merit par zyada marks lana behtar hai.',
    policyRef: 'Clause IV.1, PDF p. 12',
  },
  {
    id: 'faq-merit-pre2026',
    sectionId: 'merit',
    question: 'Agar maine Intermediate 2024 ya 2025 mein pass ki ho to merit kaise calculate hogi?',
    answerRomanUrdu:
      'Clause IV.5–6 (PDF p. 13) ke mutabiq 2024 aur 2025 wale candidates ki merit HSC-II marks par banti hai, aur 2026 se pehle har guzre saal ke liye 1% deduction Intermediate percentage mein se hoti hai. Iske ilawa Matric 10%, Inter 20% aur Entry Test 70% weightage rakhta hai.',
    policyRef: 'Clauses IV.4–6, PDF p. 13',
  },
  {
    id: 'faq-rural-urban',
    sectionId: 'rural-urban',
    question: 'Kya SAU 2027 mein Rural aur Urban domicile ke liye alag 70:30 seats hoti hain?',
    answerRomanUrdu:
      'Bilkul nahi. Clause III.3 (PDF p. 7) wazeh karta hai ke rural ya urban domicile ki bunyad par koi farq ya preference nahi hai — har district ki seats us district ke tamam eligible candidates ke liye strictly open merit par hoti hain.',
    policyRef: 'Clause III.3, PDF p. 7',
  },
  {
    id: 'faq-sf-apply',
    sectionId: 'self-finance-fee',
    question: 'Kya regular merit ke baad khud-ba-khud Self-Finance mein admission ho jata hai?',
    answerRomanUrdu:
      'Nahi. Self-Finance ke liye alag application jama karani hoti hai (Clause II.14(g)) aur interview se pehle ya interview ke waqt Director Admissions ke naam written request dena zaroori hai (Clause I.4(f)).',
    policyRef: 'Clauses I.4(f) & II.14(g)',
  },
  {
    id: 'faq-refund',
    sectionId: 'rules',
    question: 'Agar dakhla cancel karana ho to kitni fee wapas milti hai?',
    answerRomanUrdu:
      'Tuition Fee refund HEC Fee Refund Policy 2024 (Clause II.15, PDF pp. 11–12) ke mutabiq hoti hai: classes shuru hone ke 10th day tak 100%, 15th day tak 80%, 20th day tak 60%, 30th day tak 50%, aur 30th day ke baad koi refund nahi. Registration/Application fees non-refundable hain.',
    policyRef: 'Clause II.15, PDF pp. 11–12',
  },
];

export interface GlossaryTermItem {
  term: string;
  sectionId: GuidanceSectionId;
  meaningRomanUrdu: string;
  policyRef: string;
}

export const ADMISSION_GLOSSARY: GlossaryTermItem[] = [
  {
    term: 'CPN (Composite Percentage Number)',
    sectionId: 'merit',
    meaningRomanUrdu:
      'Woh final merit score jo Matric (10%), Intermediate/HSC-I (20%) aur Entry Test (70%) ke marks ko jor kar banta hai aur jiski bunyad par merit list tayyar hoti hai.',
    policyRef: 'Clause IV.4, PDF p. 13',
  },
  {
    term: 'Deficiency Courses (Zero Semester)',
    sectionId: 'eligibility',
    meaningRomanUrdu:
      'Do additional Mathematics courses (kul 06 credit hours) jo Pre-Medical students ko BSIT, BSCS ya BSSE mein dakhle ke baad pehle saal (zero semester samait) mein pass karne hote hain.',
    policyRef: 'Eligibility Tables, PDF pp. 6–7',
  },
  {
    term: 'Self-Finance Scheme vs SAU Development Program',
    sectionId: 'self-finance-fee',
    meaningRomanUrdu:
      'Self-Finance woh reserved paid seats hain jin par alag merit list aur Table-III seat cost lagti hai. Agar reserved Self-Finance seats bhar jayein aur extra seats available hon to Rs. 1,500,000 lump-sum cost par SAU Development Program offer hota hai.',
    policyRef: 'Table-III, PDF p. 17',
  },
  {
    term: 'Capitation Charges',
    sectionId: 'regular-fee',
    meaningRomanUrdu:
      'Rs. 150,000 ka one-time charge jo Sindh province ke ilawa doosre provinces ke candidates se reserved ya Self-Finance admission par liya jata hai.',
    policyRef: 'Tables I–II, PDF pp. 15–16',
  },
  {
    term: 'District / Divisional / Overall Sindh Merit Stages',
    sectionId: 'rural-urban',
    meaningRomanUrdu:
      'Stage-I mein har district apni seats fill karta hai; khali bachne wali seats Stage-II mein division ke andar fill hoti hain; aur phir bhi bachi hui seats Stage-III mein poore Sindh ke merit par fill hoti hain.',
    policyRef: 'Clauses II.13 & III.4, PDF pp. 7–9',
  },
  {
    term: 'Waiting List Written Consent',
    sectionId: 'rural-urban',
    meaningRomanUrdu:
      'Stage-I ya Stage-II interview mein agar tumhein apni pehli preference na mile to tum kisi aur degree ko finalize karne ke bajaye likhit consent de kar agle stage ki waiting list mein shamil reh sakte ho.',
    policyRef: 'Clause II.13, PDF p. 9',
  },
  {
    term: '1Bill Payment Facility',
    sectionId: 'documents',
    meaningRomanUrdu:
      'HBL account challan ada karne ka official digital tareeqa jiske zariye JazzCash, Easypaisa, mobile banking apps ya ATM se Rs. 3,000 processing fee jama ki ja sakti hai.',
    policyRef: 'Clause I.4(b), PDF p. 2',
  },
  {
    term: 'Hafiz-e-Qur’an Committee Test',
    sectionId: 'merit',
    meaningRomanUrdu:
      'University committee ke samne Hafiz-e-Qur’an test pass karne wale candidate ke Intermediate Science total marks mein percentage calculate karne se pehle 20 marks shamil kiye jate hain.',
    policyRef: 'Clause IV.7, PDF p. 13',
  },
];

export interface OfficialUpdateItem {
  id: string;
  date: string;
  title: string;
  status: VerificationStatus;
  summaryRomanUrdu: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const OFFICIAL_UPDATES_2027: OfficialUpdateItem[] = [
  {
    id: 'upd-ext-630',
    date: '15 November 2026',
    title: 'Extended Deadline (05 Dec 2026) & Test Schedule (13 Dec 2026)',
    status: 'verified',
    summaryRomanUrdu:
      'SAU Press Release No. SAU-Admissions/630 ke mutabiq Undergraduate Admissions 2027 ke liye online apply karne ki aakhri tareekh 05 December 2026 kar di gayi hai (mazeed extension nahi hogi). Main Campus Tandojam aur KCAMS Khairpur ka Entry Test Sunday, 13 December 2026 ko Public School Hyderabad aur IBA Public School Sukkur mein hoga.',
    sourceLabel: 'Official SAU Admission Portal',
    sourceUrl: OFFICIAL_PORTAL_URL,
  },
  {
    id: 'upd-umerkot',
    date: 'Awaiting Confirmation',
    title: 'SAU Campus Umerkot Separate Entry Test Date & Venue',
    status: 'awaiting',
    summaryRomanUrdu:
      'Official notice mein bataya gaya hai ke SAU Campus Umerkot ka Pre-Admission Entry Test alag hoga aur uski tareekh aur venue baad mein announce kiye jayenge. Taaham Umerkot applicants 13 December 2026 ko Public School Hyderabad mein bhi test de sakte hain.',
    sourceLabel: 'Check Portal for New Notice',
    sourceUrl: OFFICIAL_PORTAL_URL,
  },
  {
    id: 'upd-policy-pdf',
    date: 'Session 2026–27',
    title: 'SAU Undergraduate Admission Policy 2027 (22-Page Controlling Document)',
    status: 'verified',
    summaryRomanUrdu:
      'Tamam eligibility criteria, passing-year windows, 100 MCQs entry test pattern, CPN formula, Tables I–IV fees, Tables V–IX seat breakup aur interview/refund rules isi official PDF se tasdeeq shuda hain.',
    sourceLabel: 'Official 2027 Policy PDF',
    sourceUrl: OFFICIAL_POLICY_2027_URL,
  },
];

export function getFaqsForSection(sectionId: GuidanceSectionId): AdmissionFaqItem[] {
  return ADMISSION_FAQS.filter((item) => item.sectionId === sectionId);
}

export function getGlossaryForSection(sectionId: GuidanceSectionId): GlossaryTermItem[] {
  return ADMISSION_GLOSSARY.filter((item) => item.sectionId === sectionId);
}

export const ALL_JOURNEY_SECTION_IDS = GUIDANCE_SECTIONS.map((s) => s.id);

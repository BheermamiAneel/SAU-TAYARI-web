export type GuidanceSectionId =
  | 'overview'
  | 'dates'
  | 'eligibility'
  | 'comparison'
  | 'entry-test'
  | 'merit'
  | 'regular-fee'
  | 'self-finance-fee'
  | 'seats'
  | 'categories'
  | 'rural-urban'
  | 'documents'
  | 'rules'
  | 'sources';

export type VerificationStatus = 'verified' | 'guidance' | 'awaiting';

export interface GuidanceSectionMeta {
  id: GuidanceSectionId;
  order: number;
  title: string;
  shortTitle: string;
  summary: string;
  policyRef: string;
  status: VerificationStatus;
  verifiedBadge: boolean;
}

export const ADMISSION_VERIFICATION_DATE = '02 December 2026';

export const OFFICIAL_POLICY_2027_URL =
  'https://admission.sau.edu.pk/backend/uploads/documents/doc_20261115_211433_ce56f2.pdf';
export const OFFICIAL_PORTAL_URL = 'https://admission.sau.edu.pk/';
export const OFFICIAL_ADMISSIONS_PAGE_URL = 'https://admission.sau.edu.pk/admissions';
export const OFFICIAL_ADMIT_SLIP_URL = 'https://admission.sau.edu.pk/admit-slip';
export const OFFICIAL_RESULTS_URL = 'https://admission.sau.edu.pk/results';
export const OFFICIAL_LIVE_SEATS_URL = 'https://admission.sau.edu.pk/live';
export const OFFICIAL_SAU_WEBSITE_URL = 'https://www.sau.edu.pk/';
export const OFFICIAL_SAU_ADMISSIONS_INFO_URL = 'https://www.sau.edu.pk/admissions.php';

export const GUIDANCE_SECTIONS: GuidanceSectionMeta[] = [
  {
    id: 'overview',
    order: 1,
    title: 'Admission Overview',
    shortTitle: 'Overview',
    summary:
      'SAU ke admission session, campuses aur undergraduate admission process ke bare mein mukammal maloomat hasil karo.',
    policyRef: 'Policy Clauses I–II (PDF pp. 1, 3)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'dates',
    order: 2,
    title: 'Important Dates',
    shortTitle: 'Important Dates',
    summary:
      'Application ki aakhri tareekh, entry test schedule aur university ke zaroori admission events samjho.',
    policyRef: 'Official Portal & Press Release No. SAU-Admissions/630 (15 Nov 2026)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'eligibility',
    order: 3,
    title: 'Programme Eligibility',
    shortTitle: 'Eligibility',
    summary:
      'Har degree ki eligibility, required subjects, minimum marks aur passing-year conditions check karo.',
    policyRef: 'Policy Clause III.1–2 & Eligibility Tables (PDF pp. 4–7)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'comparison',
    order: 4,
    title: 'Programme Comparison',
    shortTitle: 'Compare Degrees',
    summary:
      'Different degree programmes ki eligibility, campus availability aur fee conditions ka muqabla karo.',
    policyRef: 'Policy Clauses II–III & Table-III (PDF pp. 3, 5–7, 17)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'entry-test',
    order: 5,
    title: 'Entry Test Pattern',
    shortTitle: 'Test Pattern',
    summary:
      '100 MCQs ke paper ka complete pattern, subject distribution, passing marks aur test instructions samjho.',
    policyRef: 'Policy Clause IV.1–3 (PDF p. 12)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'merit',
    order: 6,
    title: 'Merit Formula & CPN Explanation',
    shortTitle: 'Merit & CPN',
    summary:
      'Matric, Intermediate aur Entry Test ke 10%, 20% aur 70% weightage, CPN calculation aur misalein samjho.',
    policyRef: 'Policy Clauses III.5 & IV.4–7 (PDF pp. 7, 13)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'regular-fee',
    order: 7,
    title: 'Regular Fee Structure',
    shortTitle: 'Regular Fees',
    summary:
      'Regular merit seats ki semester-wise fees, registration charges aur hostel fees ki tafseel dekho.',
    policyRef: 'Policy Table-I & Table-IV (PDF pp. 15, 18)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'self-finance-fee',
    order: 8,
    title: 'Self-Finance Fee Structure',
    shortTitle: 'Self-Finance Fees',
    summary:
      'Self-Finance ki semester fees, degree-wise seat cost, installments aur government tax rules samjho.',
    policyRef: 'Policy Table-II & Table-III (PDF pp. 16–17)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'seats',
    order: 9,
    title: 'Seat Distribution',
    shortTitle: 'Seat Distribution',
    summary:
      'Main Campus, district-wise Tables VI aur VII, KCAMS Khairpur aur Umerkot Campus ki seats check karo.',
    policyRef: 'Policy Tables V–IX (PDF pp. 19–22)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'categories',
    order: 10,
    title: 'Admission Categories',
    shortTitle: 'Categories',
    summary:
      'District merit, Self-Finance, Sindh reserved quotas aur doosre provinces ya international seats samjho.',
    policyRef: 'Policy Clauses II.14, III.6–12 & Table-V (PDF pp. 7–10, 19)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'rural-urban',
    order: 11,
    title: 'Rural & Urban Policy',
    shortTitle: 'Rural / Urban Policy',
    summary:
      'Rural ya urban farq ke baghair open merit aur District, Divisional aur Sindh merit ke 3 stages samjho.',
    policyRef: 'Policy Clauses II.13, III.3 & III.4 (PDF pp. 7–9)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'documents',
    order: 12,
    title: 'Required Documents',
    shortTitle: 'Documents',
    summary:
      'Online portal uploads, Entry Test day aur interview ke liye original documents checklist check karo.',
    policyRef: 'Policy Clauses I.3, I.4(a,b,e,h) & I.5 (PDF pp. 1–2)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'rules',
    order: 13,
    title: 'Important Admission Rules',
    shortTitle: 'Admission Rules',
    summary:
      'Self-Finance written request, interview attendance, HEC fee refund aur zero-tolerance policy samjho.',
    policyRef: 'Policy Clauses I.4(f), II.1–15, III.3–4 (PDF pp. 2–12)',
    status: 'verified',
    verifiedBadge: true,
  },
  {
    id: 'sources',
    order: 14,
    title: 'Official Sources & Final Preparation',
    shortTitle: 'Sources & Guide',
    summary:
      'Official SAU PDF, portal links, verification status aur offline A4 Admission Guide download karo.',
    policyRef: 'SAU Admission Policy 2027 & admission.sau.edu.pk',
    status: 'guidance',
    verifiedBadge: false,
  },
];

export const ADMISSION_OVERVIEW_DATA = {
  title: 'Undergraduate Admissions 2027',
  sessionLabel: 'Academic Session 2026–27 (Portal Session: Academic Session 2027)',
  university: 'Sindh Agriculture University (SAU), Tandojam',
  overviewRomanUrdu:
    'Sindh Agriculture University (SAU), Tandojam ke Undergraduate Admissions 2027 (Academic Session 2026–27) teen campuses par chalte hain: Main Campus Tandojam, Khairpur College of Agriculture and Management Sciences (KCAMS) Khairpur Mirs, aur SAU Campus Umerkot. Admission process online application, Pre-Admission Entry Test aur 3-stage interview selection ke zariye mukammal hota hai.',
  campuses: [
    'SAU Main Campus, Tandojam',
    'Khairpur College of Agriculture and Management Sciences (KCAMS), Khairpur Mirs',
    'Sindh Agriculture University Campus, Umerkot',
  ],
  controllingDocument: 'SAU Admission Policy (Undergraduate Programs 2027)',
  independentDisclaimer:
    'SAU Tayari ek independent student preparation aur guidance platform hai. Ye Sindh Agriculture University ki official website nahi hai — tamam online applications, bank challans, admit slips aur merit lists sirf official SAU portal ke zariye jaari hoti hain.',
  campusProgramMatrix: [
    { sr: 1, program: 'Doctor of Veterinary Medicine (DVM)', main: true, umerkot: false, kcams: false },
    { sr: 2, program: 'BSc (Agri.) Hons (FASS, FCPT, FCPD)', main: true, umerkot: true, kcams: true },
    { sr: 3, program: 'BE (Agri.)', main: true, umerkot: false, kcams: true },
    { sr: 4, program: 'BS Information Technology', main: true, umerkot: true, kcams: false },
    { sr: 5, program: 'BSc (Hons.) Food Sciences & Technology', main: true, umerkot: false, kcams: true },
    { sr: 6, program: 'BSc (Hons.) Human Nutrition & Dietetics', main: true, umerkot: false, kcams: false },
    { sr: 7, program: 'BS Fisheries & Aquaculture', main: true, umerkot: false, kcams: false },
    { sr: 8, program: 'BS Dairy Technology', main: true, umerkot: false, kcams: false },
    { sr: 9, program: 'BS Poultry Science', main: true, umerkot: false, kcams: false },
    { sr: 10, program: 'BS English (Language & Literature)', main: true, umerkot: true, kcams: true },
    { sr: 11, program: 'BS Agro-Industrial Engineering Technology', main: true, umerkot: false, kcams: false },
    { sr: 12, program: 'BS Environmental Science', main: true, umerkot: false, kcams: false },
    { sr: 13, program: 'BS Computer Science', main: true, umerkot: false, kcams: false },
    { sr: 14, program: 'BS Software Engineering', main: true, umerkot: true, kcams: true },
  ],
  minEnrollmentRule:
    'Policy Clause II.1 (PDF p. 3): Agar kisi bhi degree programme ya campus mein enrollment 20 students se kam ho, to University classes shuru karne ko rok sakti hai aur mutaalliqah students ko kisi doosre eligible programme mein shift ya jama shuda fee wapas kar sakti hai.',
};

export interface ImportantDateItem {
  label: string;
  dateText: string;
  scope: string;
  status: VerificationStatus;
  source: string;
  note: string;
}

export const IMPORTANT_DATES_DATA: ImportantDateItem[] = [
  {
    label: 'Online Application Opening',
    dateText: '15 September 2026',
    scope: 'SAU Undergraduate Admissions 2027',
    status: 'verified',
    source: 'Official Portal (admission.sau.edu.pk/admissions)',
    note: 'SAU official portal par online registration aur admission form bharne ki ibtidaai tareekh.',
  },
  {
    label: 'Extended Final Date to Apply Online',
    dateText: 'Saturday, 05 December 2026',
    scope: 'Main Campus (Tandojam), KCAMS (Khairpur Mirs) & SAU Campus (Umerkot)',
    status: 'verified',
    source: 'SAU Press Release No. SAU-Admissions/630 (15-11-2026) & Official Portal',
    note: 'Doosri universities ke entry tests ki wajah se aakhri tareekh barhayi gayi hai. Official notice ke mutabiq 05 December 2026 ke baad mazeed extension nahi di jayegi.',
  },
  {
    label: 'Pre-Admission Entry Test (Tandojam & KCAMS)',
    dateText: 'Sunday, 13 December 2026',
    scope: 'SAU Main Campus, Tandojam & KCAMS, Khairpur Mirs',
    status: 'verified',
    source: 'SAU Press Release No. SAU-Admissions/630 (15-11-2026) & Official Portal',
    note: 'Confirmed test centres: (1) Public School, Hyderabad aur (2) IBA Public School, Sukkur. Application submit karne ke baad test centre tabdeel nahi hota (Clause I.4(d)).',
  },
  {
    label: 'SAU Campus, Umerkot Pre-Admission Entry Test',
    dateText: 'Awaiting Official Date & Venue Announcement',
    scope: 'SAU Campus, Umerkot Applicants',
    status: 'awaiting',
    source: 'SAU Press Release No. SAU-Admissions/630 (15-11-2026)',
    note: 'Umerkot Campus ka Pre-Admission Entry Test alag hoga aur uski tareekh aur centre baad mein announce kiye jayenge. Albatta agar koi Umerkot applicant 13 December 2026 ko Public School, Hyderabad mein test dena chahe to woh wahan appear ho sakta hai.',
  },
];

export interface ProgramEligibilityRow {
  sr: number;
  program: string;
  facultyOrCampus: string;
  campuses: string;
  subjectGroups: string;
  minimumMarks: string;
  examYearWindow: string;
  ratioNote?: string;
  footnote?: string;
  policyPage: string;
}

export const PROGRAM_ELIGIBILITY_ROWS: ProgramEligibilityRow[] = [
  {
    sr: 1,
    program: 'Doctor of Veterinary Medicine (DVM)',
    facultyOrCampus: 'Faculty of Animal Husbandry & Veterinary Sciences',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate (Pre-Medical) ya equivalent qualification',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 2,
    program: 'BSc (Agri.) Hons. — Crop Production',
    facultyOrCampus: 'Faculty of Crop Production',
    campuses: 'Main Campus (KCAMS aur Umerkot mein bhi offered)',
    subjectGroups: 'Intermediate Pre-Medical aur Pre-Engineering Groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    ratioNote: '80% Pre-Medical & 20% Pre-Engineering (Main Campus)',
    policyPage: 'PDF pp. 5–7',
  },
  {
    sr: 3,
    program: 'BSc (Agri.) Hons. — Crop Protection',
    facultyOrCampus: 'Faculty of Crop Protection',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Medical aur Pre-Engineering Groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    ratioNote: '80% Pre-Medical & 20% Pre-Engineering',
    policyPage: 'PDF pp. 5–6',
  },
  {
    sr: 4,
    program: 'BSc (Agri.) Hons. — Agricultural Social Sciences',
    facultyOrCampus: 'Faculty of Agricultural Social Sciences',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Medical aur Pre-Engineering Groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    ratioNote: '80% Pre-Engineering & 20% Pre-Medical',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 5,
    program: 'BE (Agri.)',
    facultyOrCampus: 'Faculty of Agricultural Engineering & Technology / KCAMS',
    campuses: 'Main Campus, Tandojam & KCAMS, Khairpur Mirs',
    subjectGroups: 'Intermediate Pre-Engineering ya Diploma of Associate Engineering (DAE) ya equivalent',
    minimumMarks: 'Kam az kam 60% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    policyPage: 'PDF pp. 5–6',
  },
  {
    sr: 6,
    program: 'BS Agro-Industrial Engineering Technology (AIET)',
    facultyOrCampus: 'Faculty of Agricultural Engineering & Technology',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Engineering ya recognized Board of Technical Education se DAE',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2022 tak',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 7,
    program: 'BS Information Technology (BSIT)',
    facultyOrCampus: 'Information Technology Center / SAU Campus Umerkot',
    campuses: 'Main Campus, Tandojam & SAU Campus, Umerkot',
    subjectGroups: 'Intermediate Pre-Medical, Pre-Engineering, Pre-Computer / General Science ya IBCC equivalent',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    footnote:
      'Pre-Medical students (jinhon ne HSSC mein Biology, Physics & Chemistry parhi ho aur Mathematics na parhi ho) bhi eligible hain, bashart-e-ke woh pehle saal (zero semester samait) mein 2 additional Mathematics deficiency courses (kul 06 credit hours) complete karein.',
    policyPage: 'PDF pp. 6–7',
  },
  {
    sr: 8,
    program: 'BS Computer Science (BSCS)',
    facultyOrCampus: 'Information Technology Center',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Medical, Pre-Engineering, Pre-Computer / General Science ya IBCC equivalent',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    footnote:
      'Pre-Medical students ko pehle saal (zero semester samait) mein 2 additional Mathematics deficiency courses (kul 06 credit hours) complete karne honge.',
    policyPage: 'PDF p. 6',
  },
  {
    sr: 9,
    program: 'BS Software Engineering (BSSE)',
    facultyOrCampus: 'Information Technology Center / KCAMS / Umerkot',
    campuses: 'Main Campus, Tandojam; KCAMS, Khairpur Mirs; SAU Campus, Umerkot',
    subjectGroups: 'Intermediate Pre-Medical, Pre-Engineering, Pre-Computer / General Science ya IBCC equivalent',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    footnote:
      'Pre-Medical students ko pehle saal (zero semester samait) mein 2 additional Mathematics deficiency courses (kul 06 credit hours) complete karne honge.',
    policyPage: 'PDF pp. 6–7',
  },
  {
    sr: 10,
    program: 'BSc (Hons.) Food Sciences & Technology (FST)',
    facultyOrCampus: 'Institute of Food Sciences & Technology / KCAMS',
    campuses: 'Main Campus, Tandojam & KCAMS, Khairpur Mirs',
    subjectGroups: 'Intermediate Pre-Medical ya Pre-Engineering groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    policyPage: 'PDF p. 6',
  },
  {
    sr: 11,
    program: 'BSc (Hons.) Human Nutrition & Dietetics (HND)',
    facultyOrCampus: 'Institute of Food Sciences & Technology',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Medical ya Pre-Engineering groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    policyPage: 'PDF p. 6',
  },
  {
    sr: 12,
    program: 'BS Dairy Technology',
    facultyOrCampus: 'Faculty of Animal Husbandry & Veterinary Sciences',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate (Pre-Medical) ya equivalent examination',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2022 tak',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 13,
    program: 'BS Fisheries & Aquaculture',
    facultyOrCampus: 'Faculty of Animal Husbandry & Veterinary Sciences',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate (Pre-Medical) ya equivalent examination',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2022 tak',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 14,
    program: 'BS Environmental Science',
    facultyOrCampus: 'Faculty of Agricultural Engineering & Technology',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate Pre-Medical, Pre-Engineering aur Pre-Computer / General Science Groups',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2022 tak',
    policyPage: 'PDF p. 5',
  },
  {
    sr: 15,
    program: 'BS English (Language & Literature)',
    facultyOrCampus: 'Faculty of Agricultural Social Sciences / KCAMS / Umerkot',
    campuses: 'Main Campus, Tandojam; KCAMS, Khairpur Mirs; SAU Campus, Umerkot',
    subjectGroups:
      'Intermediate Pre-Medical, Pre-Engineering, Pre-Computer / General Science, Humanities, Arts, Commerce, FA/F.Sc.',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2024 tak',
    policyPage: 'PDF pp. 5–7',
  },
  {
    sr: 16,
    program: 'BS Poultry Science',
    facultyOrCampus: 'Faculty of Animal Husbandry & Veterinary Sciences',
    campuses: 'Main Campus, Tandojam',
    subjectGroups: 'Intermediate (Pre-Medical) ya equivalent examination',
    minimumMarks: 'Kam az kam 50% marks',
    examYearWindow: 'Annual 2026 ya us se pehle Annual 2022 tak',
    footnote:
      'Verified Policy Correction: BS Poultry Science, BS Fisheries & Aquaculture aur BS Dairy Technology teeno ke liye Annual 2022 tak ki passing-year window laagu hoti hai (jabke DVM ke liye Annual 2024 tak hai).',
    policyPage: 'PDF p. 5',
  },
];

export const ENTRY_TEST_PATTERN_DATA = {
  totalMcqs: 100,
  totalMarks: 100,
  durationMinutes: 100,
  passingMarks: 25,
  modeNote:
    'Pre-Admission Entry Test ka mode halaat ke mutabiq physical ya online ho sakta hai; kisi bhi tabdeeli ki surat mein University barwaqt ittela degi (Policy Clause IV.2, PDF p. 12).',
  exemptionNote:
    '25 marks se kam hasil karne wale candidates admission ke ahl nahi honge. Armed Forces Quota, Overseas Pakistanis, Foreign Nationals aur competent authority ke zariye exempted categories ko sirf merit calculate karne ke liye kam az kam qualifying marks (25 marks) diye jate hain — ye actual test marks nahi samjhe jate (Policy Clause IV.1, PDF p. 12).',
  subjectDistribution: [
    { subject: 'Physics', questions: 25, marks: 25, time: '100 minutes (kul waqt)' },
    { subject: 'Chemistry / Computer', questions: 25, marks: 25, time: '100 minutes (kul waqt)' },
    { subject: 'Biology / Math’s', questions: 25, marks: 25, time: '100 minutes (kul waqt)' },
    { subject: 'English & General Knowledge (80:20%)', questions: 25, marks: 25, time: '100 minutes (kul waqt)' },
  ],
};

export interface MeritCalculationInput {
  matricPercentage: number;
  intermediatePercentage: number;
  entryTestMarks: number;
  passedInterBefore2026?: boolean;
  yearsBefore2026?: number;
}

export interface MeritCalculationResult {
  effectiveMatricPct: number;
  effectiveInterPct: number;
  effectiveEntryTestPct: number;
  yearDeductionPct: number;
  matricComponent: number;
  interComponent: number;
  entryTestComponent: number;
  aggregate: number;
  meetsEntryTestPassThreshold: boolean;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/**
 * Pure SAU 2027 Composite Percentage Number (CPN) calculation per Policy Clause IV.4-6 (PDF p. 13).
 * Aggregate = (Matric % * 0.10) + (Intermediate % * 0.20) + (Entry Test % * 0.70)
 */
export function calculateIndicativeMerit(input: MeritCalculationInput): MeritCalculationResult {
  const effectiveMatricPct = clampPct(input.matricPercentage);
  const rawInterPct = clampPct(input.intermediatePercentage);
  const rawYears =
    input.passedInterBefore2026 && Number.isFinite(input.yearsBefore2026)
      ? Math.max(0, Math.floor(input.yearsBefore2026 ?? 0))
      : 0;
  const yearDeductionPct = Math.min(rawInterPct, rawYears * 1);
  const effectiveInterPct = Math.max(0, rawInterPct - yearDeductionPct);
  const effectiveEntryTestPct = clampPct(input.entryTestMarks);

  const matricComponent = roundToTwo(effectiveMatricPct * 0.1);
  const interComponent = roundToTwo(effectiveInterPct * 0.2);
  const entryTestComponent = roundToTwo(effectiveEntryTestPct * 0.7);
  const aggregate = roundToTwo(
    effectiveMatricPct * 0.1 + effectiveInterPct * 0.2 + effectiveEntryTestPct * 0.7,
  );

  return {
    effectiveMatricPct: roundToTwo(effectiveMatricPct),
    effectiveInterPct: roundToTwo(effectiveInterPct),
    effectiveEntryTestPct: roundToTwo(effectiveEntryTestPct),
    yearDeductionPct,
    matricComponent,
    interComponent,
    entryTestComponent,
    aggregate,
    meetsEntryTestPassThreshold: effectiveEntryTestPct >= ENTRY_TEST_PATTERN_DATA.passingMarks,
  };
}

export interface FeeTableRow {
  head: string;
  semesters: [number, number, number, number, number, number, number, number, number, number];
}

export const REGULAR_FEE_TABLE_I = {
  title: 'TABLE-I: Provisional Breakup of Regular (Merit) Fees (Rupees)',
  scope:
    'SAU Main Campus, Tandojam aur KCAMS, Khairpur Mirs ke tamam faculties mein Regular Merit par dakhla lene wale undergraduate students ke liye (Academic Session 2027).',
  policyRef: 'Policy Table-I (PDF p. 15)',
  rows: [
    { head: 'Admission Fee (Once)*', semesters: [10000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Registration Fee (Per Semester)', semesters: [3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000] },
    { head: 'Tuition Fee (Per Semester)', semesters: [21000, 22050, 23153, 24310, 25524, 26800, 28140, 29547, 31024, 32575] },
    { head: 'Enrolment Card Fee (Once)*', semesters: [1000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Identity Card Fee (Per Semester)', semesters: [500, 0, 500, 0, 500, 0, 500, 0, 500, 0] },
    { head: 'Certificate Verification Fee (Once)*', semesters: [2500, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Pakistan Education & Research Network (PERN) Charges', semesters: [2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000] },
  ] as FeeTableRow[],
  semesterTotals: [40000, 27050, 28653, 29310, 31024, 31800, 33640, 34547, 36524, 37575] as const,
  additionalCharges: [
    'Accreditation Councils Registration Fee: Rs. 1,000 (tamam undergraduate students se sirf ek dafa li jati hai; ye Table-I ke semester total mein shamil nahi hai).',
    'Capitation Charges: Rs. 150,000 (Sindh se bahar ke un candidates se ek dafa li jati hai jo reserved seats ya Self-Finance scheme par dakhla lein).',
    'Students with disabilities: Admission fee, Tuition fee aur Examination fee mein mukammal concession (100% maafi) milti hai.',
    '* Admission Fee, Enrolment Card Fee aur Certificate Verification Fee sirf pehle admission ke waqt li jati hai.',
    'Note: Table-I mein Examination, Transport aur Hostel Fees shamil nahi hain — woh University rules ke mutabiq alag charge ki jati hain.',
  ],
};

export const SELF_FINANCE_FEE_TABLE_II = {
  title: 'TABLE-II: Provisional Breakup of Self-Finance Semester Fees (Rupees)',
  scope:
    'SAU Main Campus, Tandojam aur KCAMS, Khairpur Mirs mein Self-Finance par dakhla lene wale undergraduate students ke liye (Academic Session 2027).',
  policyRef: 'Policy Table-II (PDF p. 16)',
  rows: [
    { head: 'Admission Fee (Once)*', semesters: [10000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Registration Fee (Per Semester)', semesters: [3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000] },
    { head: 'Tuition Fee (Per Semester)', semesters: [25000, 26250, 27563, 28940, 30387, 31906, 33501, 35176, 36935, 38781] },
    { head: 'Enrolment Card Fee (Once)*', semesters: [1000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Identity Card Fee (Per Semester)', semesters: [500, 0, 500, 0, 500, 0, 500, 0, 500, 0] },
    { head: 'Certificate Verification Fee (Once)*', semesters: [2500, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { head: 'Pakistan Education & Research Network (PERN) Charges', semesters: [2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000] },
  ] as FeeTableRow[],
  semesterTotals: [44000, 31250, 33063, 33940, 35887, 36906, 39001, 40176, 42435, 43781] as const,
};

export interface SelfFinanceSeatCostRow {
  sr: number;
  programs: string;
  sindhLumpSum: string;
  sindhInstallments: string;
  otherProvinceLumpSum: string;
  otherProvinceInstallments: string;
}

export const SELF_FINANCE_SEAT_TABLE_III = {
  title: 'TABLE-III: Provisional Self-Financing Seat Cost (Rupees)',
  policyRef: 'Policy Table-III (PDF p. 17)',
  rows: [
    {
      sr: 1,
      programs: 'DVM',
      sindhLumpSum: 'Rs. 750,000',
      sindhInstallments: 'Rs. 150,000 × 10 = Rs. 1,500,000',
      otherProvinceLumpSum: 'Rs. 1,000,000',
      otherProvinceInstallments: 'Rs. 750,000 × 2 = Rs. 1,500,000 (pehle 02 semesters)',
    },
    {
      sr: 2,
      programs: 'BSIT, BS Computer Science, BS Software Engineering',
      sindhLumpSum: 'Rs. 300,000',
      sindhInstallments: 'Rs. 75,000 × 8 = Rs. 600,000',
      otherProvinceLumpSum: 'Rs. 600,000 (sirf BSIT; BSCS/BSSE mein seats nahi)',
      otherProvinceInstallments: 'Rs. 450,000 × 2 = Rs. 900,000 (pehle 02 semesters)',
    },
    {
      sr: 3,
      programs: 'BE (Agri.), BSc (Agri.) Hons., BSc (Hons.) FST, BSc (Hons.) HND',
      sindhLumpSum: 'Rs. 200,000',
      sindhInstallments: 'Rs. 50,000 × 8 = Rs. 400,000',
      otherProvinceLumpSum: 'Rs. 500,000',
      otherProvinceInstallments: 'Rs. 400,000 × 2 = Rs. 800,000 (pehle 02 semesters)',
    },
    {
      sr: 4,
      programs:
        'BS Fisheries & Aquaculture, BS Dairy Technology, BS Poultry Husbandry, BS English (Language & Literature), BS Environmental Science, BS Agro-Industrial Engineering & Technology',
      sindhLumpSum: 'Rs. 200,000',
      sindhInstallments: 'Rs. 50,000 × 8 = Rs. 400,000',
      otherProvinceLumpSum: 'Official table mein darj nahi (------)',
      otherProvinceInstallments: 'Official table mein darj nahi (------)',
    },
  ] as SelfFinanceSeatCostRow[],
  developmentProgram:
    'SAU Development Program (Self-Finance seats ke ilawa): Agar reserved Self-Finance seats khatam ho jayein aur extra seats dastiyab hon to SAU Development Program ke tehat Rs. 1,500,000/- lump-sum cost par admission diya ja sakta hai (applicable government taxes ke sath).',
  taxRule:
    'Government Taxes (FY 2027): Jahan total fees (self-finance seat cost + registration fees + capitation charges) Rs. 500,000 se tajawuz karein, wahan prevailing government rules aur rates ke mutabiq applicable government taxes charge honge. Official Table-III mein koi fixed percentage (jaise 5%) likhi hui nahi hai.',
  installmentNote:
    'Installments ki shart: Installments par Self-Finance seat lene wale candidates ko pehli installment one-time admission fee ke sath admission ke waqt jama karani hogi, aur baqi installments har agle semester ki registration fee ke sath ada karni hongi.',
  otherProvinceNote:
    'Other Provinces Note: BS Computer Science aur BS Software Engineering mein Sindh ke ilawa doosre provinces ke candidates ke liye koi seats allocate nahi ki gayi hain.',
};

export const HOSTEL_FEE_TABLE_IV = {
  title: 'TABLE-IV: Provisional Annual Hostel Accommodation Fees (Rupees)',
  policyRef: 'Policy Table-IV (PDF p. 18)',
  rows: [
    { sr: 1, name: 'Hostel Form', amount: 'Rs. 2,000' },
    { sr: 2, name: 'Hostel Allotment', amount: 'Rs. 2,000' },
    { sr: 3, name: 'Hostel Card', amount: 'Rs. 1,000' },
    { sr: 4, name: 'Room Rent', amount: 'Rs. 13,000' },
  ],
  total: 'Rs. 18,000',
  note: 'Hostel accommodation University ki zimma-dari (liability) nahi hai aur sirf jagah dastiyab hone ki surat mein di jati hai.',
};

export interface TableVRow {
  group: 'A' | 'B' | 'C' | 'D' | 'SubTotal' | 'Total';
  category: string;
  seats: [number, number, number, number, number, number, number, number];
  total: number;
}

export const MAIN_CAMPUS_PROGRAMS_8_COLS = [
  'Crop Prod.',
  'Crop Prot.',
  'Agri. Soc. Sci.',
  'BE (Agri.)',
  'DVM',
  'BSIT (Hons.)',
  'IFST',
  'HN&D',
] as const;

export const TABLE_V_MAIN_CAMPUS_SEATS: TableVRow[] = [
  { group: 'A', category: 'Hyderabad Division', seats: [130, 76, 57, 49, 41, 60, 25, 25], total: 463 },
  { group: 'A', category: 'Mirpur Khas Division', seats: [41, 23, 17, 14, 14, 18, 8, 8], total: 143 },
  { group: 'A', category: 'Shaheed Benazir Abad Division', seats: [53, 30, 21, 19, 19, 25, 8, 8], total: 183 },
  { group: 'A', category: 'Sukkur Division', seats: [56, 29, 21, 20, 19, 24, 7, 7], total: 183 },
  { group: 'A', category: 'Larkana Division', seats: [65, 34, 26, 23, 23, 30, 11, 11], total: 223 },
  { group: 'A', category: 'Karachi Division', seats: [8, 3, 3, 3, 3, 3, 2, 2], total: 27 },
  { group: 'SubTotal', category: 'Sub-Total (A) — District Merit', seats: [353, 195, 145, 128, 119, 160, 61, 61], total: 1222 },
  { group: 'B', category: 'Girls (Sindh Province) – 4%', seats: [14, 8, 6, 5, 5, 6, 2, 2], total: 48 },
  { group: 'B', category: 'Differently Abled Person (Sindh) – 1%', seats: [4, 2, 1, 1, 1, 2, 1, 1], total: 13 },
  { group: 'B', category: 'SAU / Constituent College / Campus Employees’ Relatives – 5%', seats: [18, 10, 7, 6, 6, 8, 3, 3], total: 61 },
  { group: 'B', category: 'Candidates Possessing DAE (Sindh Province)', seats: [0, 0, 0, 7, 0, 0, 0, 0], total: 7 },
  { group: 'B', category: 'Armed Services', seats: [3, 3, 3, 2, 3, 2, 2, 2], total: 20 },
  { group: 'B', category: 'Baluchistan', seats: [17, 10, 10, 8, 6, 1, 1, 1], total: 54 },
  { group: 'B', category: 'Khyber Pakhtunkhwa', seats: [0, 0, 0, 0, 6, 0, 0, 0], total: 6 },
  { group: 'B', category: 'Gilgit Baltistan', seats: [1, 1, 1, 0, 4, 0, 1, 1], total: 9 },
  { group: 'B', category: 'Azad Jammu & Kashmir', seats: [0, 0, 0, 0, 7, 0, 0, 0], total: 7 },
  { group: 'B', category: 'FATA', seats: [1, 1, 1, 0, 0, 1, 1, 1], total: 6 },
  { group: 'B', category: 'Punjab', seats: [2, 2, 2, 2, 0, 2, 2, 2], total: 14 },
  { group: 'B', category: 'Foreigners', seats: [5, 5, 5, 1, 3, 4, 4, 4], total: 31 },
  { group: 'B', category: 'Overseas Pakistanis', seats: [3, 3, 3, 1, 2, 3, 1, 1], total: 17 },
  { group: 'B', category: 'Organization of Islamic Countries (OIC)', seats: [2, 2, 2, 2, 2, 2, 2, 2], total: 16 },
  { group: 'B', category: 'SAU Alumni – 1%', seats: [4, 2, 1, 1, 1, 2, 1, 1], total: 13 },
  { group: 'B', category: 'Religious Minorities – 2%', seats: [7, 4, 3, 3, 2, 3, 1, 1], total: 24 },
  { group: 'B', category: 'Pre-Computer – 20%', seats: [0, 0, 0, 0, 0, 45, 0, 0], total: 45 },
  { group: 'SubTotal', category: 'Sub-Total (B) — Reserved & Special Quotas', seats: [81, 53, 45, 39, 48, 81, 22, 22], total: 391 },
  { group: 'C', category: 'Self-Finance Seats (Sub-Total C)', seats: [36, 32, 23, 9, 54, 30, 7, 7], total: 198 },
  { group: 'D', category: 'Sports Seats (Sindh Province) – 2.5% (Sub-Total D)', seats: [9, 5, 4, 3, 0, 4, 2, 2], total: 29 },
  { group: 'Total', category: 'Grand Total (A+B+C+D)', seats: [479, 285, 217, 179, 221, 275, 92, 92], total: 1840 },
];

export interface DistrictSeatRow {
  division: string;
  district: string;
  isSubTotal?: boolean;
  seats: [number, number, number, number, number, number, number, number];
  total: number;
}

export const TABLE_VI_DISTRICT_MERIT_SEATS: DistrictSeatRow[] = [
  { division: 'Hyderabad Division', district: 'Hyderabad', seats: [38, 20, 15, 13, 9, 15, 5, 5], total: 120 },
  { division: 'Hyderabad Division', district: 'Tando Allahyar', seats: [12, 8, 6, 4, 3, 6, 3, 3], total: 45 },
  { division: 'Hyderabad Division', district: 'Tando Muhammad Khan', seats: [10, 7, 5, 4, 3, 5, 3, 3], total: 40 },
  { division: 'Hyderabad Division', district: 'Matiari', seats: [11, 6, 6, 5, 3, 5, 3, 3], total: 42 },
  { division: 'Hyderabad Division', district: 'Badin', seats: [16, 10, 7, 6, 6, 8, 3, 3], total: 59 },
  { division: 'Hyderabad Division', district: 'Thatta', seats: [10, 5, 5, 4, 4, 6, 1, 1], total: 36 },
  { division: 'Hyderabad Division', district: 'Sujawal', seats: [7, 5, 4, 3, 3, 4, 2, 2], total: 30 },
  { division: 'Hyderabad Division', district: 'Dadu', seats: [16, 10, 5, 6, 6, 7, 2, 2], total: 54 },
  { division: 'Hyderabad Division', district: 'Jamshoro', seats: [10, 5, 4, 4, 4, 4, 3, 3], total: 37 },
  { division: 'Hyderabad Division', district: 'Sub-Total (Hyderabad)', isSubTotal: true, seats: [130, 76, 57, 49, 41, 60, 25, 25], total: 463 },
  { division: 'Mirpurkhas Division', district: 'Mirpurkhas', seats: [16, 10, 7, 5, 5, 8, 3, 3], total: 57 },
  { division: 'Mirpurkhas Division', district: 'Umerkot', seats: [10, 5, 4, 4, 4, 4, 2, 2], total: 35 },
  { division: 'Mirpurkhas Division', district: 'Tharparkar', seats: [15, 8, 6, 5, 5, 6, 3, 3], total: 51 },
  { division: 'Mirpurkhas Division', district: 'Sub-Total (Mirpurkhas)', isSubTotal: true, seats: [41, 23, 17, 14, 14, 18, 8, 8], total: 143 },
  { division: 'Shaheed Benazirabad Division', district: 'Shaheed Benazir Abad', seats: [17, 9, 7, 6, 6, 8, 2, 2], total: 57 },
  { division: 'Shaheed Benazirabad Division', district: 'Noushehro Feroze', seats: [16, 10, 7, 6, 6, 8, 2, 2], total: 57 },
  { division: 'Shaheed Benazirabad Division', district: 'Sanghar', seats: [20, 11, 7, 7, 7, 9, 4, 4], total: 69 },
  { division: 'Shaheed Benazirabad Division', district: 'Sub-Total (Shaheed Benazirabad)', isSubTotal: true, seats: [53, 30, 21, 19, 19, 25, 8, 8], total: 183 },
  { division: 'Sukkur Division', district: 'Sukkur', seats: [15, 7, 6, 5, 5, 7, 2, 2], total: 49 },
  { division: 'Sukkur Division', district: 'Ghotki', seats: [16, 9, 5, 6, 5, 7, 2, 2], total: 52 },
  { division: 'Sukkur Division', district: 'Khairpur', seats: [25, 13, 10, 9, 9, 10, 3, 3], total: 82 },
  { division: 'Sukkur Division', district: 'Sub-Total (Sukkur)', isSubTotal: true, seats: [56, 29, 21, 20, 19, 24, 7, 7], total: 183 },
  { division: 'Larkana Division', district: 'Larkana', seats: [15, 9, 6, 5, 6, 8, 3, 3], total: 55 },
  { division: 'Larkana Division', district: 'Qambar/Shahdad Kot', seats: [14, 7, 6, 5, 5, 6, 2, 2], total: 47 },
  { division: 'Larkana Division', district: 'Shikarpur', seats: [14, 7, 5, 5, 4, 6, 3, 3], total: 47 },
  { division: 'Larkana Division', district: 'Jacobabad', seats: [11, 6, 4, 4, 4, 5, 2, 2], total: 38 },
  { division: 'Larkana Division', district: 'Kashmore', seats: [11, 5, 5, 4, 4, 5, 1, 1], total: 36 },
  { division: 'Larkana Division', district: 'Sub-Total (Larkana)', isSubTotal: true, seats: [65, 34, 26, 23, 23, 30, 11, 11], total: 223 },
  { division: 'Karachi Division', district: 'Karachi Division', seats: [8, 3, 3, 3, 3, 3, 2, 2], total: 27 },
];

export const TABLE_VII_BS_COLS = [
  'BS-Dairy',
  'BS-Fish',
  'BS-Poul',
  'BS-Eng',
  'BS-Envi',
  'BS-Agro',
  'BS-Comp',
  'BS-Soft',
] as const;

export const TABLE_VII_ADDITIONAL_BS_SEATS: DistrictSeatRow[] = [
  { division: 'Hyderabad Division', district: 'Hyderabad', seats: [6, 6, 6, 6, 6, 6, 5, 5], total: 46 },
  { division: 'Hyderabad Division', district: 'Tando Allahyar', seats: [5, 5, 5, 5, 5, 5, 5, 5], total: 40 },
  { division: 'Hyderabad Division', district: 'Tando Muhammad Khan', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Hyderabad Division', district: 'Matiari', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Hyderabad Division', district: 'Badin', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Hyderabad Division', district: 'Thatta', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Hyderabad Division', district: 'Sujawal', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Hyderabad Division', district: 'Dadu', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Hyderabad Division', district: 'Jamshoro', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Hyderabad Division', district: 'Sub-Total (Hyderabad)', isSubTotal: true, seats: [24, 24, 24, 24, 24, 24, 20, 20], total: 184 },
  { division: 'Mirpurkhas Division', district: 'Mirpurkhas', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Mirpurkhas Division', district: 'Umerkot', seats: [3, 3, 3, 3, 3, 3, 3, 3], total: 24 },
  { division: 'Mirpurkhas Division', district: 'Tharparkar', seats: [3, 3, 3, 3, 3, 3, 3, 3], total: 24 },
  { division: 'Mirpurkhas Division', district: 'Sub-Total (Mirpurkhas)', isSubTotal: true, seats: [9, 9, 9, 9, 9, 9, 8, 8], total: 70 },
  { division: 'Shaheed Benazirabad Division', district: 'Shaheed Benazir Abad', seats: [3, 3, 3, 3, 3, 3, 3, 3], total: 24 },
  { division: 'Shaheed Benazirabad Division', district: 'Noushehro Feroze', seats: [4, 4, 4, 4, 4, 4, 3, 3], total: 30 },
  { division: 'Shaheed Benazirabad Division', district: 'Sanghar', seats: [4, 4, 4, 4, 4, 4, 3, 3], total: 30 },
  { division: 'Shaheed Benazirabad Division', district: 'Sub-Total (Shaheed Benazirabad)', isSubTotal: true, seats: [11, 11, 11, 11, 11, 11, 9, 9], total: 84 },
  { division: 'Sukkur Division', district: 'Sukkur', seats: [3, 3, 3, 3, 3, 3, 3, 3], total: 24 },
  { division: 'Sukkur Division', district: 'Ghotki', seats: [3, 3, 3, 3, 3, 3, 3, 3], total: 24 },
  { division: 'Sukkur Division', district: 'Khairpur', seats: [5, 5, 5, 5, 5, 5, 3, 3], total: 36 },
  { division: 'Sukkur Division', district: 'Sub-Total (Sukkur)', isSubTotal: true, seats: [11, 11, 11, 11, 11, 11, 9, 9], total: 84 },
  { division: 'Larkana Division', district: 'Larkana', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Larkana Division', district: 'Qambar/ShahdadKot', seats: [4, 4, 4, 4, 4, 4, 3, 3], total: 30 },
  { division: 'Larkana Division', district: 'Shikarpur', seats: [3, 3, 3, 3, 3, 3, 2, 2], total: 22 },
  { division: 'Larkana Division', district: 'Jacobabad', seats: [2, 2, 2, 2, 2, 2, 2, 2], total: 16 },
  { division: 'Larkana Division', district: 'Kashmore', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Larkana Division', district: 'Sub-Total (Larkana)', isSubTotal: true, seats: [13, 13, 13, 13, 13, 13, 10, 10], total: 98 },
  { division: 'Karachi Division', district: 'Karachi Division', seats: [2, 2, 2, 2, 2, 2, 2, 2], total: 16 },
  { division: 'Reserved & Self-Finance', district: 'Differently Abled Person (Sindh Province)', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Reserved & Self-Finance', district: 'SAU Alumni', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Reserved & Self-Finance', district: 'Religious Minorities', seats: [1, 1, 1, 1, 1, 1, 1, 1], total: 8 },
  { division: 'Reserved & Self-Finance', district: 'Sports (Sindh Province)', seats: [2, 2, 2, 2, 2, 2, 2, 2], total: 16 },
  { division: 'Reserved & Self-Finance', district: 'Pre-Computer', seats: [0, 0, 0, 0, 0, 0, 12, 12], total: 24 },
  { division: 'Reserved & Self-Finance', district: 'Self-Finance', seats: [10, 10, 10, 10, 10, 10, 10, 10], total: 80 },
  { division: 'Reserved & Self-Finance', district: 'Sub-Total (Reserved & Self-Finance)', isSubTotal: true, seats: [15, 15, 15, 15, 15, 15, 27, 27], total: 144 },
];

export const TABLE_VIII_KCAMS_SEATS = {
  title: 'TABLE-VIII: Seats at Khairpur College of Agriculture and Management Sciences (KCAMS)',
  policyRef: 'Policy Table-VIII (PDF p. 22)',
  rows: [
    { sr: 1, program: 'B.E. (Agri.)', seats: 60 },
    { sr: 2, program: 'BSc (Agri.) Hons', seats: 84 },
    { sr: 3, program: 'BSc (Hons) in FST', seats: 42 },
    { sr: 4, program: 'BS Software Engineering', seats: 70 },
    { sr: 5, program: 'BS English (Language & Literature)', seats: 70 },
  ],
  total: 326,
  note: 'Table-VIII mein sirf programme-wise total seats (326) darj hain; KCAMS ki district-wise sub-distribution 2027 Policy PDF mein print nahi hui (Awaiting Official Confirmation agar University alag notice jaari kare).',
};

export const TABLE_IX_UMERKOT_SEATS = {
  title: 'TABLE-IX: Seats at Sindh Agriculture University Campus, Umerkot',
  policyRef: 'Policy Table-IX (PDF p. 22)',
  rows: [
    { sr: 1, program: 'BSc (Agri.) Hons', seats: 75 },
    { sr: 2, program: 'BSIT', seats: 65 },
    { sr: 3, program: 'BS (Hons) English (Language & Literature)', seats: 45 },
    { sr: 4, program: 'BS Software Engineering', seats: 65 },
  ],
  total: 250,
  note: 'Table-IX mein sirf programme-wise total seats (250) darj hain; SAU Campus Umerkot ki district-wise sub-distribution 2027 Policy PDF mein print nahi hui (Awaiting Official Confirmation agar University alag notice jaari kare).',
};

export interface AdmissionCategoryItem {
  name: string;
  policyRef: string;
  summary: string;
}

export const ADMISSION_CATEGORIES_DATA: AdmissionCategoryItem[] = [
  {
    name: 'Open / District, Divisional & Sindh Merit',
    policyRef: 'Clauses II.13, III.3 & III.4 (PDF pp. 7–9)',
    summary:
      'Sindh ke tamam districts ke liye bunyadi merit seats (Table-VI mein 1,222 seats aur Table-VII mein 536 district merit seats) jo pehle Stage-I District Merit, phir Stage-II Divisional Merit aur aakhir mein Stage-III Overall Sindh Merit interviews ke zariye fill ki jati hain.',
  },
  {
    name: 'Self-Finance Scheme & SAU Development Program',
    policyRef: 'Clauses I.4(f), II.14(g) & Table-III (PDF pp. 2, 10, 17)',
    summary:
      'Table-V mein 198 aur Table-VII mein 80 Self-Finance seats alag Self-Finance merit list par di jati hain. Iske liye alag application aur interview se pehle ya interview ke waqt Director Admissions ko written request dena zaroori hai. Reserved Self-Finance seats ke baad agar extra seats available hon to SAU Development Program ke tehat Rs. 1,500,000 lump-sum seat cost laagu hoti hai.',
  },
  {
    name: 'Sindh Provincial Reserved Quotas',
    policyRef: 'Clauses III.11–12 & Tables V, VII (PDF pp. 8, 19, 21)',
    summary:
      'Is mein Girls (4% = 48 seats Table-V mein), Differently Abled Persons (1% = 13 Table-V + 8 Table-VII; mukammal Admission, Tuition & Exam fee concession), SAU / Constituent College / Campus Employees ke Relatives (5% = 61 Table-V mein), SAU Alumni (1% = 13 Table-V + 8 Table-VII; SAU Alumni Association ke registered members), Religious Minorities (2% = 24 Table-V + 8 Table-VII), Sports Quota (2.5% = 29 Table-V + 16 Table-VII; Self-Finance candidates Sports seat par compete nahi kar sakte), DAE Sindh (7 BE Agri seats), aur Pre-Computer (20% = 45 BSIT seats + 24 BSCS/BSSE seats) shamil hain.',
  },
  {
    name: 'Other Provinces, Federal, Armed Forces & International Quotas',
    policyRef: 'Clauses III.6–10 & Table-V (PDF pp. 7–8, 19)',
    summary:
      'Baluchistan (54 seats — Department of Livestock aur Agri. Extension ki nominations se), KP (6), Gilgit-Baltistan (9), AJK (7); direct applications FATA (6) aur Punjab (14); Armed Services (20 seats, 70% Army/GHQ : 30% Naval HQ ratio); Foreigners (31), Overseas Pakistanis (17) aur OIC (16). Nominations Entry Test shuru hone se pehle SAU ko milna zaroori hain (Clause III.8).',
  },
];

export const RURAL_URBAN_POLICY_DATA = {
  heading: 'Strict Open Merit — Zero Rural / Urban Distinction',
  clauseIII3:
    'Clause III.3 (PDF p. 7) ka wazeh usool: Tamam undergraduate degree programmes mein admission sirf open merit ki bunyad par hoga. Kisi candidate ke rural ya urban domicile, rehaish ki jagah, district ya division ki bunyad par koi farq ya tarjeeh nahi rakhi jayegi. Tamam eligible candidates apne district aur qanooni quotas ke andar barabar merit par compete karenge.',
  clarification:
    'Aham Wazahat: SAU Undergraduate Admission Policy 2027 mein koi 70:30 rural/urban split mojood NAHI hai. Har district ki merit seats us district ke rural aur urban dono domiciled candidates ke liye barabar open hoti hain.',
  stages: [
    {
      stage: 'Stage-I: District Merit Selection',
      clause: 'Clause II.13(a) & III.4 (PDF pp. 7–9)',
      detail:
        'Eligible candidates ko university ke interview schedule ke mutabiq district-wise bulaya jata hai aur har district ki allocated seats strictly district merit par di jati hain. Agar candidate ko apni pehli preference mil jaye to admission foran finalize ho jata hai; warna woh doosri dastiyab preference chun sakta hai ya Stage-II ke liye written waiting consent de sakta hai.',
    },
    {
      stage: 'Stage-II: Divisional Merit Selection',
      clause: 'Clause II.13(b) & III.4 (PDF pp. 7, 9)',
      detail:
        'Stage-I ke baad kisi division ke mukhtalif districts mein jo seats khali reh jayein, unhein us division mein pool kar diya jata hai aur Stage-I mein written waiting consent dene wale aur us division ke eligible candidates ko divisional merit par offer ki jati hain.',
    },
    {
      stage: 'Stage-III: Overall Sindh Merit Selection',
      clause: 'Clause II.13(c) & III.4 (PDF pp. 7, 9)',
      detail:
        'Stage-II (Divisional Merit) ke baad bhi poore Sindh mein jo seats baqi reh jayein, unhein ek sath pool karke baghair kisi district ya division ki qaid ke Overall Sindh Merit par fill kiya jata hai. Stage-III mukammal hone ke baad admission ka koi mazeed daawa qabil-e-qubool nahi hota.',
    },
  ],
};

export const REQUIRED_DOCUMENTS_DATA = {
  onlineRequirements: [
    {
      title: 'Passport-Size Color Photograph',
      clause: 'Clause I.4(e)(i) (PDF p. 2)',
      detail: 'Taza passport-size front-facing color tasveer jiska background white ya blue ho.',
    },
    {
      title: 'Paid Bank Challan or 1Bill Payment Receipt',
      clause: 'Clause I.4(e)(ii) & I.4(b) (PDF pp. 1–2)',
      detail:
        'HBL Account No. 00427991859703 ke khilaf jama shuda paid challan (kisi bhi HBL branch par) ya 1Bill mobile banking (JazzCash, Easypaisa, mobile wallets, ATM) receipt. Har muntakhib seat/category/quota ke liye Rs. 3,000 non-refundable processing fee alag lagti hai.',
    },
    {
      title: 'Mandatory Registration Details & Portal Fields',
      clause: 'Clause I.3 & I.4(a) (PDF p. 1)',
      detail:
        'Valid CNIC / Form-B, active email address, mobile number, WhatsApp number aur live admission portal (admission.sau.edu.pk) par maange gaye zaroori scans aur maloomat.',
    },
  ],
  interviewAndTestRequirements: [
    {
      title: 'Entry Test Day Requirements',
      clause: 'Clause I.4(h) (PDF p. 2)',
      detail: 'Official portal se download aur print kiya hua Entry Test Admit Slip aur uske sath original CNIC / Form-B.',
    },
    {
      title: 'Original Documents Verification at Interview',
      clause: 'Clause I.5 (PDF p. 2)',
      detail:
        'Interview ke waqt TAMAM original documents (academic certificates/mark sheets, domicile/PRC aur category certificates) physical verification ke liye saath lana laazmi hai. Kisi bhi ghalat ya jhooti maloomat par admission cancel aur 3 saal ke liye debarment ho sakti hai.',
    },
  ],
  portalNote:
    'Kyunke Policy PDF mein online upload scans ki mukammal fixed list darj nahi hai aur portal fields update ho sakte hain, is liye final submit karne se pehle https://admission.sau.edu.pk/ par apna active form checklist zaroor check karo.',
};

export interface PolicyClauseItem {
  clauseRef: string;
  title: string;
  detail: string;
  pageRef: string;
}

export const IMPORTANT_ADMISSION_RULES: PolicyClauseItem[] = [
  {
    clauseRef: 'Clause I.4(f)',
    title: 'Self-Finance Written Request',
    detail:
      'Self-Finance Scheme ki reserved seats par apply karne wale candidates ko interview se pehle ya interview ke waqt Admission Committee ke samne Director Admissions (Undergraduate) ke naam written request jama karani hogi.',
    pageRef: 'PDF p. 2',
  },
  {
    clauseRef: 'Clause II.14(b)',
    title: 'Single Category Selection at Interview',
    detail:
      'Agar kisi candidate ne ek se zyada admission categories mein apply kiya ho to interview ke waqt use sirf EK category select karni hogi.',
    pageRef: 'PDF p. 10',
  },
  {
    clauseRef: 'Clause II.14(f)',
    title: 'Reserved Categories Separate Schedule',
    detail:
      'Reserved categories (Sports, Employees’ Children, Differently Abled Persons, Minority Quota, Foreign Students waghera) ka interview schedule, venue aur selection tareeqa Admission Committee alag notify karti hai.',
    pageRef: 'PDF p. 10',
  },
  {
    clauseRef: 'Clause II.14(g)',
    title: 'Separate Self-Finance Application & Merit List',
    detail:
      'Self-Finance Scheme ke liye alag application aur prescribed procedure follow karna hota hai; interview ke baad har degree programme ke liye eligible Self-Finance applicants ki alag merit list banti hai. Ye regular merit ke baad automatic upgrade nahi hoti.',
    pageRef: 'PDF p. 10',
  },
  {
    clauseRef: 'Clause II.14(a), (d) & (e)',
    title: 'Program Finalization, Fee Deadline & No Post-Confirmation Change',
    detail:
      'Interview mein jab degree programme finalize aur confirm ho jaye to kisi bhi surat discipline, faculty ya degree tabdeel karne ki darkhwast qabool nahi ki jati. Muqarrara waqt mein fee jama na karane par admission offer khud-ba-khud cancel ho jati hai.',
    pageRef: 'PDF p. 10',
  },
  {
    clauseRef: 'Clause II.14(h)',
    title: 'Live Interview Attendance Responsibility',
    detail:
      'Interview process live aur time-bound hota hai. Apne muqarrara waqt aur slot par hazir na hone ki surat mein Admission Committee seat agle eligible candidate ko de sakti hai, aur schedule na dekhne ya communication delay ka uzr qabool nahi hoga.',
    pageRef: 'PDF pp. 10–11',
  },
  {
    clauseRef: 'Clause II.15',
    title: 'HEC Fee Refund Policy 2024',
    detail:
      'Provisional merit admission cancel karane par Tuition Fee refund HEC Policy 2024 ke mutabiq hoti hai: classes ke 10th day tak 100%, 15th day tak 80%, 20th day tak 60%, 30th day tak 50%, aur 30th day ke baad koi refund nahi. Registration/Application fees non-refundable hain.',
    pageRef: 'PDF pp. 11–12',
  },
  {
    clauseRef: 'Clause III.3 & III.4',
    title: 'Open Merit & Three-Stage Vacancy Filling',
    detail:
      'Rural/urban domicile par koi farq nahi (Clause III.3). Kisi district ki khali seats pehle Divisional Merit aur phir Overall Sindh Merit par fill hoti hain (Clause III.4).',
    pageRef: 'PDF p. 7',
  },
  {
    clauseRef: 'Clause I.4(k) & II.4',
    title: 'Zero Tolerance for Forged Documents',
    detail:
      'Jhoote, jaali ya chhupaye gaye documents pesh karne par foran admission cancel, tamam fees zabt, qanooni karwai aur 3 saal (03 years) ke liye SAU se debarment ki saza ho sakti hai.',
    pageRef: 'PDF pp. 2, 4',
  },
];

export interface VerificationMatrixRow {
  topic: string;
  classification: VerificationStatus;
  sourceRef: string;
  details: string;
}

export const VERIFICATION_MATRIX: VerificationMatrixRow[] = [
  {
    topic: '2027 Policy Rules, Eligibility, Entry Test Pattern, CPN Formula, Fees (Tables I–IV) & Seats (Tables V–IX)',
    classification: 'verified',
    sourceRef: 'SAU Undergraduate Admission Policy 2027 PDF (22 pages)',
    details:
      'doc_20261115_211433_ce56f2.pdf ke tamam 22 pages se barah-e-rast check aur verify kiya gaya (Table VI aur VII ke har district row samait).',
  },
  {
    topic: 'Extended Application Deadline (05 Dec 2026) & Tandojam/KCAMS Entry Test (13 Dec 2026)',
    classification: 'verified',
    sourceRef: 'admission.sau.edu.pk & Press Release No. SAU-Admissions/630 (15-11-2026)',
    details:
      'Official SAU admission portal ke live popup notice aur admissions schedule se check aur verify kiya gaya.',
  },
  {
    topic: 'Roman Urdu Explanations, CPN Examples, Comparison Notes & SAU Mentor Advice',
    classification: 'guidance',
    sourceRef: 'SAU Tayari Student Guidance Layer',
    details:
      'Verified policy rules par mabni aasan Roman Urdu samjhauta aur indicative misalein — official merit list ya university decision ka mutabadil nahi.',
  },
  {
    topic: 'SAU Campus, Umerkot Separate Entry Test Date & Venue',
    classification: 'awaiting',
    sourceRef: 'SAU Press Release No. SAU-Admissions/630 (15-11-2026)',
    details:
      'Official notice ke mutabiq Umerkot Campus ka separate test date aur venue baad mein announce hoga (albatta Umerkot candidates 13 Dec 2026 ko Public School Hyderabad mein appear ho sakte hain).',
  },
  {
    topic: 'KCAMS & Umerkot District-Wise Seat Sub-Splits (beyond Table VIII & IX Totals)',
    classification: 'awaiting',
    sourceRef: 'Policy Tables VIII & IX (PDF p. 22)',
    details:
      '2027 Policy PDF mein KCAMS (326 seats) aur Umerkot (250 seats) ke sirf programme-wise totals diye gaye hain; district sub-rows print nahi hue.',
  },
];

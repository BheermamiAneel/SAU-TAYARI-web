import type { AnnouncementRecord, CelebrationSettings, SiteSettings } from './types';

export const DEFAULT_CELEBRATION_SETTINGS: CelebrationSettings = {
  welcomeEnabled: true,
  newYearEnabled: false,
  newYearCampaignName: 'New Year 2027',
  newYearCampaignId: 'new-year-2027',
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'SAU TAYARI',
  tagline: 'Your SAU Entry Test Preparation Partner',
  slogan: 'Prepare Smart. Achieve More.',
  heroHeading: 'Prepare for Your SAU Entry Test with Confidence.',
  heroDescription:
    'Take mock tests, practise previous papers and prepare confidently for your Sindh Agriculture University entry test.',
  campusImageUrl: '/images/sau-campus.png',
  logoUrl: '/assets/aistudio/file_000000001c6882118e5741e7a33f7943_8e778858.png',
  footerDescription:
    'An independent student preparation platform helping aspirants practice mock tests, past papers, and track verified Sindh Agriculture University admission notices.',
  footerDisclaimer:
    'SAU Tayari is an independent student preparation platform and is not an official website of Sindh Agriculture University.',
  officialLinks: {
    websiteUrl: 'https://www.sau.edu.pk/',
    admissionsInfoUrl: 'https://www.sau.edu.pk/admissions.php',
    admissionPortalUrl: 'https://admission.sau.edu.pk/',
    cmsPortalUrl: 'https://applyonline.sau.edu.pk/',
  },
  celebrations: DEFAULT_CELEBRATION_SETTINGS,
  updatedAt: '2026-11-18T12:00:00.000Z',
};

export const SEED_ANNOUNCEMENTS: AnnouncementRecord[] = [
  {
    id: 'ann-ug-2027',
    title: 'SAU Undergraduate Admissions 2027 — Extended Application Schedule',
    session: 'Academic Session 2027',
    category: 'Undergraduate Admissions',
    shortDescription:
      'Sindh Agriculture University, Tandojam has extended the final date to apply online to 05 December 2026. Pre-Admission Entry Test is scheduled for Sunday, 13 December 2026.',
    fullDetails:
      'Sindh Agriculture University, Tandojam has extended the last date for submission of online admission applications for Undergraduate Academic Session 2027 in view of Pre-Admission Entry Tests scheduled by sister universities.\n\nTest Centres:\n• Public School, Hyderabad\n• IBA Public School, Sukkur\n\nImportant Information for Umerkot Campus Applicants:\nThe Pre-Admission Entry Test for Sindh Agriculture University Campus, Umerkot will be conducted separately, and its date will be announced later. However, Umerkot Campus applicants who wish to appear at Public School, Hyderabad on 13 December 2026 may also appear in the test at that centre.',
    publicationDate: '2026-11-15',
    applicationStartDate: '2026-10-15',
    applicationDeadline: '2026-12-05',
    entryTestDate: '2026-12-13',
    instructions:
      'Submit your application directly on the official SAU Admission Portal (admission.sau.edu.pk). No further extension will be granted after 05 December 2026.',
    officialSourceLink: 'https://admission.sau.edu.pk/',
    applyOnlineLink: 'https://admission.sau.edu.pk/',
    attachmentUrl: 'https://admission.sau.edu.pk/backend/uploads/documents/doc_20261115_211433_ce56f2.pdf',
    isImportant: true,
    isPublished: true,
    isArchived: false,
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 'ann-entry-test-2027',
    title: 'Pre-Admission Entry Test Schedule — Undergraduate Session 2027',
    session: 'Academic Session 2027',
    category: 'Entry Test Schedule',
    shortDescription:
      'Pre-Admission Entry Test for Undergraduate Admissions 2027 will be held on Sunday, 13 December 2026 at Public School Hyderabad and IBA Public School Sukkur.',
    fullDetails:
      'Candidates who complete their online admission form and fee challan before 05 December 2026 will be able to download their Entry Test Admit Slip with Roll Number from admission.sau.edu.pk/admit-slip.\n\nBring your printed Admit Slip, original CNIC / B-Form, and a ballpoint pen to your designated centre.',
    publicationDate: '2026-11-15',
    applicationStartDate: '2026-10-15',
    applicationDeadline: '2026-12-05',
    entryTestDate: '2026-12-13',
    instructions:
      'Download your admit slip from the official SAU admission portal once issued and verify your assigned examination centre.',
    officialSourceLink: 'https://admission.sau.edu.pk/',
    applyOnlineLink: 'https://admission.sau.edu.pk/',
    isImportant: true,
    isPublished: true,
    isArchived: false,
    createdAt: '2026-11-15T10:15:00.000Z',
    updatedAt: '2026-11-15T10:15:00.000Z',
  },
  {
    id: 'ann-diploma-2027',
    title: '2-Year Diploma Program Admissions — Last Date 05 December 2026',
    session: 'Diploma Admissions 2026-27',
    category: 'Diploma Admissions',
    shortDescription:
      'Applications are open for the 2-Year Diploma Program at Sindh Agriculture University. Last date to apply online is 05 December 2026.',
    fullDetails:
      'Eligible candidates interested in the 2-Year Diploma Program may apply online through the official SAU Admission Portal before 05 December 2026.',
    publicationDate: '2026-11-12',
    applicationStartDate: '2026-10-20',
    applicationDeadline: '2026-12-05',
    entryTestDate: '',
    instructions: 'Check eligibility and fee challan instructions on admission.sau.edu.pk.',
    officialSourceLink: 'https://admission.sau.edu.pk/',
    applyOnlineLink: 'https://admission.sau.edu.pk/',
    isImportant: false,
    isPublished: true,
    isArchived: false,
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
  },
  {
    id: 'ann-pg-2026',
    title: 'Postgraduate Admissions (Spring 2026) — Deadline 08 December 2026',
    session: 'Spring 2026',
    category: 'Postgraduate Admissions',
    shortDescription:
      'Online applications for Postgraduate Spring 2026 programs are open until 08 December 2026 on the official SAU admission portal.',
    fullDetails:
      'Prospective MS/MPhil and PhD applicants can review department requirements and submit applications through admission.sau.edu.pk before 08 December 2026.',
    publicationDate: '2026-11-10',
    applicationStartDate: '2026-10-15',
    applicationDeadline: '2026-12-08',
    entryTestDate: '',
    instructions: 'Verify departmental requirements on sau.edu.pk/admissions.php before applying.',
    officialSourceLink: 'https://www.sau.edu.pk/admissions.php',
    applyOnlineLink: 'https://admission.sau.edu.pk/',
    isImportant: false,
    isPublished: true,
    isArchived: false,
    createdAt: '2026-11-10T09:00:00.000Z',
    updatedAt: '2026-11-10T09:00:00.000Z',
  },
];

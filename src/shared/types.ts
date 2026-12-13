export type UserRole = 'student' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface UserPublic {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  welcomeShown?: boolean;
  createdAt: string;
}

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface MCQOptions {
  A: string;
  B: string;
  C: string;
  D: string;
}

export interface MCQItem {
  id: string;
  question: string;
  options: MCQOptions;
  correctOption: OptionKey;
  explanation: string;
  order: number;
}

export interface PublicMCQItem {
  id: string;
  question: string;
  options: MCQOptions;
  order: number;
}

export type TestKind = 'mock' | 'past_paper' | 'expected_paper';

export interface TestVersionData {
  title: string;
  category: string;
  description: string;
  year?: number;
  durationMinutes: number;
  displayOrder: number;
  mcqs: MCQItem[];
}

export interface TestRecord {
  id: string;
  kind: TestKind;
  isPublished: boolean;
  isArchived?: boolean;
  hasUnpublishedDraft: boolean;
  publishedVersion: TestVersionData | null;
  draftVersion: TestVersionData;
  createdAt: string;
  updatedAt: string;
}

export interface PublicTestSummary {
  id: string;
  kind: TestKind;
  title: string;
  category: string;
  description: string;
  year?: number;
  durationMinutes: number;
  totalMcqs: number;
  displayOrder: number;
  availability: 'Available' | 'Coming Soon';
  isArchived?: boolean;
}

export interface AdminTestSummary {
  id: string;
  kind: TestKind;
  title: string;
  category: string;
  description: string;
  year?: number;
  durationMinutes: number;
  displayOrder: number;
  mcqCount: number;
  isPublished: boolean;
  isArchived?: boolean;
  hasUnpublishedDraft: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface McqCategory {
  id: string;
  name: string;
  slug: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewStats {
  totalStudents: number;
  totalMockTests: number;
  totalPastPapers: number;
  totalExpectedPapers: number;
  totalMcqs: number;
  publishedAnnouncements: number;
}

export type AnnouncementCategory =
  | 'Undergraduate Admissions'
  | 'Postgraduate Admissions'
  | 'Diploma Admissions'
  | 'Entry Test Schedule'
  | 'Application Deadline'
  | 'Merit List'
  | 'Important Notice'
  | 'Other';

export type AnnouncementKind = 'official' | 'custom';

export interface AnnouncementRecord {
  id: string;
  announcementKind?: AnnouncementKind;
  title: string;
  session: string;
  category: AnnouncementCategory;
  shortDescription: string;
  fullDetails: string;
  publicationDate: string;
  applicationStartDate: string;
  applicationDeadline: string;
  entryTestDate: string;
  instructions: string;
  officialSourceLink: string;
  applyOnlineLink: string;
  attachmentUrl?: string;
  isImportant: boolean;
  isPublished: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AttemptReviewItem {
  mcqId: string;
  order: number;
  question: string;
  options: MCQOptions;
  selectedOption: OptionKey | null;
  correctOption: OptionKey;
  status: 'correct' | 'incorrect' | 'skipped';
  marksAwarded: number;
  explanation: string;
}

export interface TestAttempt {
  id: string;
  studentId: string;
  studentName: string;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testCategory: string;
  testYear?: number;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  status: 'in_progress' | 'completed';
  durationSecondsUsed: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks: number;
  percentage: number;
  answers: Record<string, OptionKey | null>;
  snapshotMcqs: MCQItem[];
  reviewItems: AttemptReviewItem[];
}

export interface PublicTestAttemptSummary {
  id: string;
  testId: string;
  testKind: TestKind;
  testTitle: string;
  testCategory: string;
  testYear?: number;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  obtainedMarks: number;
  percentage: number;
}

export interface OfficialLinksConfig {
  websiteUrl: string;
  admissionsInfoUrl: string;
  admissionPortalUrl: string;
  cmsPortalUrl: string;
}

export interface CelebrationSettings {
  welcomeEnabled: boolean;
  newYearEnabled: boolean;
  newYearCampaignName: string;
  newYearCampaignId: string;
  newYearRevision?: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  slogan: string;
  heroHeading: string;
  heroDescription: string;
  campusImageUrl: string;
  logoUrl: string;
  footerDescription: string;
  footerDisclaimer: string;
  officialLinks: OfficialLinksConfig;
  notesLibraryTitle?: string;
  notesLibrarySubtitle?: string;
  notesLibraryCoverUrl?: string;
  celebrations?: CelebrationSettings;
  updatedAt: string;
}

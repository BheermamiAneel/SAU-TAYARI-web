import type { AnnouncementRecord, SiteSettings, TestRecord } from '../shared/types';
import {
  DEFAULT_SITE_SETTINGS,
  SEED_ANNOUNCEMENTS,
} from '../shared/seedDefaults';

export { DEFAULT_SITE_SETTINGS, SEED_ANNOUNCEMENTS };

/**
 * Dynamically loads sample MCQ seed papers only when an admin explicitly
 * bootstraps an empty database, keeping sample MCQ payloads out of the
 * initial public homepage JavaScript bundle.
 */
export async function loadSeedTests(): Promise<TestRecord[]> {
  const { SEED_TESTS } = await import('../../server/seed');
  return SEED_TESTS;
}

export type DefaultSiteSettingsType = SiteSettings;
export type SeedAnnouncementType = AnnouncementRecord;
export type SeedTestType = TestRecord;

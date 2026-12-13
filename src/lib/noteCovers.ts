import libraryHeroImg from '../assets/images/notes_library_hero_1795680229667.webp';
import biologyCoverImg from '../assets/images/cover_biology_1795680229763.webp';
import chemistryCoverImg from '../assets/images/cover_chemistry_1795680229585.webp';
import physicsCoverImg from '../assets/images/cover_physics_1795680230354.webp';
import englishGkCoverImg from '../assets/images/cover_english_gk_1795680231949.webp';
import {
  isValidNoteCoverImageUrl,
  mapSubjectIdToDisplayName,
} from '../shared/notesTypes';

export const DEFAULT_NOTES_LIBRARY_TITLE = 'SAU Tayari Notes Library';
export const DEFAULT_NOTES_LIBRARY_SUBTITLE =
  'Access high-yield, chapter-wise PDF study notes curated for Sindh Agriculture University Entry Test preparation.';
export const DEFAULT_NOTES_LIBRARY_COVER = libraryHeroImg;

export const SUBJECT_COVER_MAP: Record<string, string> = {
  biology: biologyCoverImg,
  subj_biology: biologyCoverImg,
  chemistry: chemistryCoverImg,
  subj_chemistry: chemistryCoverImg,
  physics: physicsCoverImg,
  subj_physics: physicsCoverImg,
  english: englishGkCoverImg,
  subj_english: englishGkCoverImg,
  gk: englishGkCoverImg,
  'general knowledge': englishGkCoverImg,
  subj_general_knowledge: englishGkCoverImg,
};

export const NOTE_COVER_PRESETS: Array<{
  key: string;
  label: string;
  subject: string;
  src: string;
}> = [
  { key: 'preset:library', label: 'Library Default', subject: '', src: libraryHeroImg },
  { key: 'preset:biology', label: 'Biology Academic', subject: 'Biology', src: biologyCoverImg },
  { key: 'preset:chemistry', label: 'Chemistry Academic', subject: 'Chemistry', src: chemistryCoverImg },
  { key: 'preset:physics', label: 'Physics Academic', subject: 'Physics', src: physicsCoverImg },
  { key: 'preset:english', label: 'English & GK Academic', subject: 'English', src: englishGkCoverImg },
];

const PRESET_COVER_SRC_MAP: Record<string, string> = {
  'preset:library': libraryHeroImg,
  'preset:biology': biologyCoverImg,
  'preset:chemistry': chemistryCoverImg,
  'preset:physics': physicsCoverImg,
  'preset:english': englishGkCoverImg,
  'preset:gk': englishGkCoverImg,
};

export function getDefaultSubjectCover(subjectOrId?: string): string {
  const clean = (subjectOrId || '').trim().toLowerCase();
  if (!clean) return libraryHeroImg;
  if (SUBJECT_COVER_MAP[clean]) return SUBJECT_COVER_MAP[clean];
  const display = mapSubjectIdToDisplayName(clean).toLowerCase();
  if (SUBJECT_COVER_MAP[display]) return SUBJECT_COVER_MAP[display];
  if (clean.includes('bio')) return biologyCoverImg;
  if (clean.includes('chem')) return chemistryCoverImg;
  if (clean.includes('phys')) return physicsCoverImg;
  if (clean.includes('eng') || clean.includes('gk') || clean.includes('knowledge')) {
    return englishGkCoverImg;
  }
  return libraryHeroImg;
}

export function resolveLibraryHeroCoverSrc(customCoverUrl?: string): string {
  const clean = (customCoverUrl || '').trim();
  const presetSrc = PRESET_COVER_SRC_MAP[clean.toLowerCase()];
  if (presetSrc) return presetSrc;
  if (clean && isValidNoteCoverImageUrl(clean)) {
    return clean;
  }
  return DEFAULT_NOTES_LIBRARY_COVER;
}

export function resolveNoteCoverSrc(customCoverUrl?: string, subjectOrId?: string): string {
  const clean = (customCoverUrl || '').trim();
  const presetSrc = PRESET_COVER_SRC_MAP[clean.toLowerCase()];
  if (presetSrc) return presetSrc;
  if (clean && isValidNoteCoverImageUrl(clean)) {
    return clean;
  }
  return getDefaultSubjectCover(subjectOrId);
}

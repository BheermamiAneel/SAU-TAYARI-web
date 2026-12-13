export interface AboutOfferingItem {
  id: string;
  title: string;
  description: string;
  to: string;
  actionLabel: string;
}

export interface FounderProfileInfo {
  fullName: string;
  designation: string;
  introduction: string;
  imageAlt: string;
}

export const ABOUT_HERO_COPY = {
  kicker: 'ABOUT SAU TAYARI',
  heading: 'Your Journey. Your Preparation. Your Future.',
  description:
    'SAU Tayari is my personal initiative—a digital learning platform I created to help students prepare for Sindh Agriculture University admission tests through accessible study notes, mock tests, past papers, and organized guidance.',
  imageAlt: 'Editorial illustration of open study textbooks, botanical notes, laptop analytics, and a compass on a study desk.',
} as const;

export const ABOUT_STORY_COPY = {
  kicker: 'My Story',
  heading: 'Why I Created SAU Tayari',
  paragraphs: [
    'SAU Tayari started with a personal vision.',
    'While searching for quality mock tests and past papers to prepare for the SAU entry test, I realized how difficult it was to find a single platform that offered the preparation resources I needed, especially for free.',
    'Instead of waiting for such a platform to exist, I decided to create one myself.',
    'I started building SAU Tayari with a simple mission: to bring mock tests, past papers, study notes and helpful guidance together in one place, making quality preparation more accessible to students.',
    'What began as my personal idea has grown into a platform that I hope will help other students prepare with confidence, practice smarter and move closer to their academic goals.',
    "SAU Tayari is my effort to make a difference in every student's preparation journey.",
    'Created with purpose, built for students.',
  ],
} as const;

export const ABOUT_OFFERINGS_HEADING = 'Everything for Your Preparation';

export const ABOUT_OFFERINGS: readonly AboutOfferingItem[] = [
  {
    id: 'study-notes',
    title: 'Study Notes',
    description: 'Organized learning materials I brought together for admission-test preparation.',
    to: '/notes',
    actionLabel: 'Open Notes Library',
  },
  {
    id: 'mock-tests',
    title: 'Mock Tests',
    description: 'Practice tests designed to help you evaluate and strengthen your preparation.',
    to: '/mock-tests',
    actionLabel: 'Explore Mock Tests',
  },
  {
    id: 'past-papers',
    title: 'Past Papers',
    description: 'Previous admission-test papers organized for focused learning and practice.',
    to: '/past-papers',
    actionLabel: 'Browse Past Papers',
  },
  {
    id: 'sau-mentor',
    title: 'SAU Mentor',
    description: 'Interactive admission guidance assistant for verified 2027 educational support.',
    to: '/admission-guidance',
    actionLabel: 'Open SAU Mentor',
  },
  {
    id: 'performance-tracking',
    title: 'Performance Tracking',
    description: 'Tools to review your practice performance and spot weak areas early.',
    to: '/my-results',
    actionLabel: 'View My Results',
  },
  {
    id: 'preparation-guidance',
    title: 'Preparation Guidance',
    description: 'Helpful updates and organized guidance so SAU applicants feel supported.',
    to: '/announcements',
    actionLabel: 'View Admission Updates',
  },
] as const;

export const ABOUT_MISSION_COPY = {
  heading: 'My Mission',
  statement:
    'My goal is to make quality entry-test preparation more accessible, organized, and free so every SAU applicant feels supported throughout their preparation journey.',
} as const;

export const ABOUT_VISION_COPY = {
  heading: 'My Vision',
  statement:
    'I envision a learning space where every aspiring student can access organized study resources, practice tests, and helpful guidance to prepare with confidence.',
} as const;

export const FOUNDER_SECTION_KICKER = 'Founder & Creator';
export const FOUNDER_SECTION_HEADING = 'A Personal Note for SAU Aspirants';

export const FOUNDER_PROFILE: FounderProfileInfo = {
  fullName: 'Aneel Kumar Bheermani',
  designation: 'Founder & Creator – SAU Tayari',
  introduction:
    'I created SAU Tayari after seeing how hard it was to find free, organized mock tests and past papers in one place. My aim is simple: to give every aspiring SAU student a structured, dependable space to practice smarter and move closer to their academic goals.',
  imageAlt: 'Aneel Kumar Bheermani, Founder & Creator of SAU Tayari',
};

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

function sectionBetween(startMarker: string, endMarker?: string): string {
  const start = rulesText.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing section marker: ${startMarker}`);
  if (!endMarker) return rulesText.slice(start);
  const end = rulesText.indexOf(endMarker, start);
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return rulesText.slice(start, end);
}

test('firestore.rules starts with global default deny fallback', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('isAdmin enforces verified email and strict case-insensitive email match', () => {
  assert.match(rulesText, /request\.auth\.token\.email != null/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.auth\.token\.email\.lower\(\) == 'aneelbheermani@gmail\.com'/);
});

test('test connection check doc allows only get on connection and blocks list/write', () => {
  const testSection = sectionBetween('match /test/{docId}', 'match /users/{userId}');
  assert.match(testSection, /allow get: if docId == 'connection';/);
  assert.match(testSection, /allow list, write: if false;/);
});

test('users collection blocks email/verification spoofing, privilege escalation, and deletion', () => {
  const usersSection = sectionBetween('match /users/{userId}', 'match /mockTests/{testId}');
  assert.match(usersSection, /allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(usersSection, /allow list: if isAdmin\(\);/);
  assert.match(usersSection, /allow delete: if false;/);
  assert.match(usersSection, /isValidUser\(incoming\(\), userId\)/);
  assert.match(usersSection, /incoming\(\)\.email == request\.auth\.token\.email\.lower\(\)/);
  assert.match(usersSection, /incoming\(\)\.emailVerified == \(request\.auth\.token\.email_verified == true\)/);
  assert.match(usersSection, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(usersSection, /incoming\(\)\.status == existing\(\)\.status/);
  assert.match(usersSection, /existing\(\)\.status == 'active'/);
  assert.match(
    usersSection,
    /incoming\(\)\.emailVerified == existing\(\)\.emailVerified \|\|\s*incoming\(\)\.emailVerified == \(request\.auth\.token\.email_verified == true\)/,
  );
  assert.match(
    usersSection,
    /request\.auth\.token\.email_verified == true\s*&& incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['welcomeShown', 'updatedAt'\]\)\s*&& 'welcomeShown' in existing\(\)\s*&& existing\(\)\.welcomeShown == false\s*&& 'welcomeShown' in incoming\(\)\s*&& incoming\(\)\.welcomeShown == true/,
  );
  assert.match(usersSection, /'welcomeShown' in incoming\(\)\s*&& incoming\(\)\.welcomeShown == false/);
  assert.match(
    rulesText,
    /hasOnly\(\['uid', 'fullName', 'email', 'role', 'status', 'emailVerified', 'attemptsCount', 'welcomeShown', 'createdAt', 'updatedAt'\]\)/,
  );
  assert.match(rulesText, /!\('welcomeShown' in data\) \|\| data\.welcomeShown is bool/);
});

test('mockTests requires authentication, blocks unpublished/archived tests, and shields draft MCQs from students', () => {
  const mockSection = sectionBetween('match /mockTests/{testId}', 'match /pastPapers/{paperId}');
  assert.match(
    mockSection,
    /allow get: if isValidId\(testId\) && \(\s*isAdmin\(\) \|\|\s*\(isSignedIn\(\) && \(resource == null \|\| \(existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\)\)\)\s*\);/,
  );
  assert.match(
    mockSection,
    /allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\);/,
  );
  assert.match(mockSection, /allow create: if isValidId\(testId\)\s*&& isAdmin\(\)/);
  assert.match(mockSection, /allow update: if isValidId\(testId\)\s*&& isAdmin\(\)/);
  assert.match(mockSection, /allow delete: if isValidId\(testId\) && isAdmin\(\);/);
  assert.match(
    mockSection,
    /docId == 'published' && isSignedIn\(\) && get\(\/databases\/\$\(database\)\/documents\/mockTests\/\$\(testId\)\)\.data\.isPublished == true/,
  );
  assert.match(mockSection, /allow list: if isAdmin\(\);/);
  assert.match(rulesText, /data\.mcqs\.size\(\) <= 250/);
  assert.match(rulesText, /!\(data\.isPublished == true && 'isArchived' in data && data\.isArchived == true\)/);
});

test('pastPapers requires authentication, blocks unpublished/archived papers, and shields draft MCQs from students', () => {
  const papersSection = sectionBetween('match /pastPapers/{paperId}', 'match /testAttempts/{attemptId}');
  assert.match(
    papersSection,
    /allow get: if isValidId\(paperId\) && \(\s*isAdmin\(\) \|\|\s*\(isSignedIn\(\) && \(resource == null \|\| \(existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\)\)\)\s*\);/,
  );
  assert.match(
    papersSection,
    /allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\);/,
  );
  assert.match(papersSection, /allow create: if isValidId\(paperId\)\s*&& isAdmin\(\)/);
  assert.match(papersSection, /allow update: if isValidId\(paperId\)\s*&& isAdmin\(\)/);
  assert.match(papersSection, /allow delete: if isValidId\(paperId\) && isAdmin\(\);/);
  assert.match(
    papersSection,
    /docId == 'published' && isSignedIn\(\) && get\(\/databases\/\$\(database\)\/documents\/pastPapers\/\$\(paperId\)\)\.data\.isPublished == true/,
  );
  assert.match(papersSection, /allow list: if isAdmin\(\);/);
});

test('testAttempts blocks existence probing, enforces ownership, active status, atomic attemptsCount increment, and immutable completed state', () => {
  const attemptsSection = sectionBetween('match /testAttempts/{attemptId}', 'match /announcements/{announcementId}');
  assert.doesNotMatch(attemptsSection, /resource == null/);
  assert.match(
    attemptsSection,
    /allow get: if isValidId\(attemptId\) && isSignedIn\(\) && \(\s*isAdmin\(\) \|\|\s*existing\(\)\.studentId == request\.auth\.uid\s*\);/,
  );
  assert.match(attemptsSection, /allow list: if isSignedIn\(\) && \(isAdmin\(\) \|\| existing\(\)\.studentId == request\.auth\.uid\);/);
  assert.match(attemptsSection, /incoming\(\)\.studentId == request\.auth\.uid/);
  assert.match(
    attemptsSection,
    /get\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)\.data\.status == 'active'/,
  );
  assert.match(
    attemptsSection,
    /getAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)\.data\.attemptsCount == get\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)\.data\.attemptsCount \+ 1/,
  );
  assert.match(attemptsSection, /allow update, delete: if isValidId\(attemptId\) && isAdmin\(\);/);
  assert.match(rulesText, /data\.obtainedMarks is int && data\.obtainedMarks == data\.correctCount/);
  assert.match(rulesText, /data\.percentage is number && data\.percentage >= 0 && data\.percentage <= 100/);
  assert.doesNotMatch(rulesText, /data\.correctCount - data\.incorrectCount/);
});

test('announcements block archived records and existence probing while restricting writes to admin', () => {
  const annSection = sectionBetween('match /announcements/{announcementId}', 'match /websiteSettings/{settingId}');
  assert.doesNotMatch(annSection, /resource == null/);
  assert.match(rulesText, /!\(data\.isPublished == true && data\.isArchived == true\)/);
  assert.match(
    annSection,
    /allow get: if isValidId\(announcementId\) && \(\s*isAdmin\(\) \|\|\s*\(existing\(\)\.isPublished == true && existing\(\)\.isArchived == false\)\s*\);/,
  );
  assert.match(
    annSection,
    /allow list: if isAdmin\(\) \|\| \(existing\(\)\.isPublished == true && existing\(\)\.isArchived == false\);/,
  );
  assert.match(annSection, /allow create: if isValidId\(announcementId\)\s*&& isAdmin\(\)/);
  assert.match(annSection, /allow update: if isValidId\(announcementId\)\s*&& isAdmin\(\)/);
  assert.match(annSection, /allow delete: if isValidId\(announcementId\) && isAdmin\(\);/);
});

test('websiteSettings restricts writes to admin and global doc only, including celebrations map', () => {
  const settingsSection = sectionBetween('match /websiteSettings/{settingId}', 'match /noteSubjects/{subjectId}');
  assert.match(settingsSection, /allow get: if settingId == 'global'/);
  assert.match(settingsSection, /allow list: if false/);
  assert.match(settingsSection, /allow create, update: if settingId == 'global'\s*&& isAdmin\(\)/);
  assert.match(settingsSection, /allow delete: if false/);
  assert.match(rulesText, /function isValidCelebrationSettings\(celebrations\)/);
  assert.match(
    rulesText,
    /celebrations\.keys\(\)\.hasOnly\(\['welcomeEnabled', 'newYearEnabled', 'newYearCampaignName', 'newYearCampaignId', 'newYearRevision'\]\)/,
  );
  assert.match(rulesText, /isValidId\(celebrations\.newYearCampaignId\)/);
  assert.match(
    rulesText,
    /!\('newYearRevision' in celebrations\) \|\| \(celebrations\.newYearRevision is int && celebrations\.newYearRevision >= 1 && celebrations\.newYearRevision <= 1000000\)/,
  );
  assert.match(rulesText, /!\('celebrations' in data\) \|\| isValidCelebrationSettings\(data\.celebrations\)/);
});

test('noteSubjects and noteTopics allow signed-in reads only for active records and admin-only writes', () => {
  const subjSection = sectionBetween('match /noteSubjects/{subjectId}', 'match /noteTopics/{topicId}');
  assert.match(subjSection, /isAdmin\(\) \|\|\s*\(isSignedIn\(\) && existing\(\)\.isActive == true\)/);
  assert.match(subjSection, /allow create: if isValidId\(subjectId\)\s*&& isAdmin\(\)/);
  assert.match(subjSection, /allow update: if isValidId\(subjectId\)\s*&& isAdmin\(\)/);

  const topicSection = sectionBetween('match /noteTopics/{topicId}', 'match /notes/{noteId}');
  assert.match(topicSection, /isAdmin\(\) \|\|\s*\(isSignedIn\(\) && existing\(\)\.isActive == true\)/);
  assert.match(topicSection, /existsAfter\(\/databases\/\$\(database\)\/documents\/noteSubjects\/\$\(incoming\(\)\.subjectId\)\)/);
});

test('notes blocks drafts, unpublished/archived notes, non-PDF mimeTypes, and non-admin deletion', () => {
  const notesSection = sectionBetween('match /notes/{noteId}', 'match /noteBookmarks/{bookmarkId}');
  assert.match(
    notesSection,
    /allow get: if isValidId\(noteId\) && \(\s*isAdmin\(\) \|\|\s*\(isSignedIn\(\) && existing\(\)\.status == 'published' && existing\(\)\.isArchived == false\)\s*\);/,
  );
  assert.match(
    notesSection,
    /allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && existing\(\)\.status == 'published' && existing\(\)\.isArchived == false\);/,
  );
  assert.match(notesSection, /allow delete: if isValidId\(noteId\) && isAdmin\(\);/);
  assert.match(rulesText, /data\.mimeType == 'application\/pdf'/);
  assert.match(rulesText, /!\(data\.status == 'published' && data\.isArchived == true\)/);
  assert.match(rulesText, /data\.status in \['draft', 'published', 'unpublished'\]/);
  assert.match(rulesText, /'coverImageUrl'/);
  assert.match(rulesText, /'driveUrl'/);
  assert.match(rulesText, /'displayOrder'/);
});

test('noteBookmarks and noteActivity enforce owner isolation, active student status, and published note checks', () => {
  const bookmarkSection = sectionBetween('match /noteBookmarks/{bookmarkId}', 'match /noteActivity/{activityId}');
  assert.match(bookmarkSection, /existing\(\)\.userId == request\.auth\.uid/);
  assert.match(bookmarkSection, /incoming\(\)\.userId == request\.auth\.uid/);
  assert.match(bookmarkSection, /data\.status == 'active'/);
  assert.match(bookmarkSection, /data\.status == 'published'/);
  assert.match(bookmarkSection, /allow update: if false;/);

  const activitySection = sectionBetween('match /noteActivity/{activityId}', 'match /driveIntegration/{docId}');
  assert.match(activitySection, /incoming\(\)\.viewCount == 1/);
  assert.match(activitySection, /incoming\(\)\.viewCount == existing\(\)\.viewCount \+ 1/);
  assert.match(activitySection, /affectedKeys\(\)\.hasOnly\(\['viewCount', 'lastViewedAt'\]\)/);
});

test('notificationState enforces strict per-student owner isolation, bounded readIds, and server timestamps', () => {
  const usersSection = sectionBetween('match /users/{userId}', 'match /mockTests/{testId}');
  assert.match(usersSection, /match \/notificationState\/\{stateId\}/);
  assert.match(usersSection, /stateId == 'default'/);
  assert.match(usersSection, /isValidStudentNotificationState\(incoming\(\), userId\)/);
  assert.match(rulesText, /data\.readIds\.size\(\) <= 200/);
  assert.match(rulesText, /data\.readAllBeforeMs is int\s*&& data\.readAllBeforeMs >= 0/);
  assert.match(rulesText, /'announcementKind'/);
});

test('driveIntegration restricts reads and writes strictly to verified admin and blocks secret fields', () => {
  const driveSection = sectionBetween('match /driveIntegration/{docId}', 'match /expectedPapers/{paperId}');
  assert.match(driveSection, /allow get: if docId == 'global' && isAdmin\(\);/);
  assert.match(driveSection, /allow list: if false;/);
  assert.match(driveSection, /allow create, update: if docId == 'global'\s*&& isAdmin\(\)/);
  assert.match(driveSection, /allow delete: if false;/);
  assert.doesNotMatch(rulesText, /refreshToken|accessToken|clientSecret/);
});

test('expectedPapers requires authentication, blocks unpublished/archived papers, and shields draft MCQs from students', () => {
  const expectedSection = sectionBetween('match /expectedPapers/{paperId}', 'match /mcqCategories/{categoryId}');
  assert.match(
    expectedSection,
    /allow get: if isValidId\(paperId\) && \(\s*isAdmin\(\) \|\|\s*\(isSignedIn\(\) && \(resource == null \|\| \(existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\)\)\)\s*\);/,
  );
  assert.match(
    expectedSection,
    /allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && existing\(\)\.isPublished == true && \(!\('isArchived' in existing\(\)\) \|\| existing\(\)\.isArchived == false\)\);/,
  );
  assert.match(expectedSection, /allow create: if isValidId\(paperId\)\s*&& isAdmin\(\)/);
  assert.match(expectedSection, /allow update: if isValidId\(paperId\)\s*&& isAdmin\(\)/);
  assert.match(expectedSection, /allow delete: if isValidId\(paperId\) && isAdmin\(\);/);
  assert.match(
    expectedSection,
    /docId == 'published' && isSignedIn\(\) && get\(\/databases\/\$\(database\)\/documents\/expectedPapers\/\$\(paperId\)\)\.data\.isPublished == true/,
  );
  assert.match(expectedSection, /allow list: if isAdmin\(\);/);
  assert.match(rulesText, /data\.testKind in \['mock', 'past_paper', 'expected_paper'\]/);
  assert.match(rulesText, /incoming\(\)\.testKind == 'expected_paper'/);
});

test('mcqCategories allows signed-in reads and strictly limits writes and deletions to verified admin', () => {
  const categoriesSection = sectionBetween('match /mcqCategories/{categoryId}');
  assert.match(categoriesSection, /allow get: if isValidId\(categoryId\) && isSignedIn\(\);/);
  assert.match(categoriesSection, /allow list: if isSignedIn\(\);/);
  assert.match(categoriesSection, /allow create: if isValidId\(categoryId\)\s*&& isAdmin\(\)/);
  assert.match(categoriesSection, /allow update: if isValidId\(categoryId\)\s*&& isAdmin\(\)/);
  assert.match(categoriesSection, /allow delete: if isValidId\(categoryId\) && isAdmin\(\);/);
});

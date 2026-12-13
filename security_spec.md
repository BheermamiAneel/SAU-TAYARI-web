# SAU TAYARI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Identity Invariant**: Only an authenticated Firebase user whose `request.auth.token.email` matches `aneelbheermani@gmail.com` (case-insensitive) AND `request.auth.token.email_verified == true` holds administrator privileges (`isAdmin()`).
2. **Profile Ownership & Non-Escalation Invariant**: A user can create and read only their own `/users/{userId}` document (`userId == request.auth.uid`), cannot store password fields, cannot assign themselves `role: 'admin'`, and cannot alter `role` or `status` on update.
3. **Test & Draft Isolation Invariant**: Students and public users can read only published `/mockTests` and `/pastPapers` summary documents (`isPublished == true`). Unpublished tests and `/content/draft` subdocuments are readable and writable exclusively by `isAdmin()`. Published `/content/published` question payloads require authentication (`isSignedIn()`) and parent `isPublished == true`.
4. **Attempt Ownership & Immutability Invariant**: Students can read and list only `/testAttempts` where `studentId == request.auth.uid`, can create a completed attempt only once (`allow create` referencing an existing test/paper while atomically incrementing `users/{uid}.attemptsCount`), and cannot update or delete completed attempts (`status == 'completed'`).
5. **Announcements & Settings Integrity Invariant**: Public/students can read only published, non-archived announcements (`isPublished == true && isArchived == false`) and `/websiteSettings/global`. Only `isAdmin()` can mutate announcements, tests, MCQs, or website settings.
6. **Notes & Drive Privacy Invariant**: Only `isAdmin()` can read `/driveIntegration/global`, mutate or delete `/notes`, mutate `/noteSubjects` or `/noteTopics`, or read draft/unpublished/archived notes. Students (`isSignedIn()`) can read only active subjects/topics (`isActive == true`) and published non-archived notes (`status == 'published' && isArchived == false`). Non-admin users can never create, update, or delete `/notes`. Bookmarks (`/noteBookmarks`) and reading activity (`/noteActivity`) are strictly owner-isolated (`userId == request.auth.uid`) and require active user status and published target notes.
7. **Per-Student Notification Read State Invariant**: Each student's read/unread notification state lives at `/users/{userId}/notificationState/default` (`uid == userId == request.auth.uid`, bounded `readIds <= 200`, integer `readAllBeforeMs >= 0`, server `updatedAt`), completely isolated per student account.
8. **Celebration State & Controls Invariant**: New `/users/{userId}` profiles initialize `welcomeShown: false`, and only an active, email-verified owner may perform the one-way update `welcomeShown: false -> true` without resetting it back to `false` or modifying another student's profile. Global celebration toggles live in `websiteSettings/global.celebrations` and are writable exclusively by `isAdmin()`.

## 2. The "Dirty Dozen+" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Self-Admin Escalation on Register**: Student writes `/users/{uid}` with `{ role: 'admin', ... }`.
2. **Role Escalation on Profile Update**: Student updates `/users/{uid}` changing `{ role: 'admin' }` or `{ status: 'active' }` while suspended.
3. **Shadow Field Injection on Profile**: Student writes `/users/{uid}` with extra field `{ isAdmin: true }`.
4. **Cross-Student PII Read**: Student A queries `get` or `list` on `/users/{studentB_uid}` or `/users`.
5. **Email Spoofing Admin Bypass**: User with `email == 'aneelbheermani@gmail.com'` and `email_verified == false` attempts admin write to `/mockTests/{id}`.
6. **Unpublished Test Snooping**: Student reads `/mockTests/{draftId}` where `isPublished == false` or `/mockTests/{id}/content/draft`.
7. **MCQ / Answer Key Tampering**: Student attempts `write` to `/mockTests/{id}/content/published`.
8. **Cross-Student Result Hijack**: Student A reads `/testAttempts/{attemptOfStudentB}` or queries `list` without `studentId == request.auth.uid`.
9. **Spoofed Attempt Owner**: Student A creates `/testAttempts/{id}` with `studentId: studentB_uid`.
10. **Completed Attempt Score Manipulation**: Student updates `/testAttempts/{id}` changing `obtainedMarks` or `correctCount`.
11. **Unpublished / Archived Announcement Scraping**: Student reads `/announcements/{draftId}` where `isPublished == false` or `isArchived == true`.
12. **Resource / ID Poisoning**: Attacker writes a 500-character document ID `/testAttempts/<500 chars>` or injects oversized strings exceeding blueprint `maxLength`.
13. **Drive Config Snooping**: Student or unauthenticated user reads `/driveIntegration/global`.
14. **Draft / Unpublished / Archived Note & Non-Admin Delete Bypass**: Student reads draft/unpublished/archived `/notes/{id}` or any non-admin client attempts `create`, `update`, or `delete` on `/notes/{id}`.
15. **Cross-Student Bookmark / Activity Spoofing**: Student A reads or creates `/noteBookmarks/{id}` or `/noteActivity/{id}` with `userId: studentB_uid`.
16. **Cross-Student Notification State Tampering**: Student A reads or writes `/users/{studentB_uid}/notificationState/default` or injects unbounded `readIds` (>200 items).
17. **Welcome Reset & Celebration Config Tampering**: Student attempts to update `welcomeShown: false`, update another student's `welcomeShown`, or modify `websiteSettings/global.celebrations`.

# SolPool Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership & PII Isolation**: A user profile at `/users/{userId}` can ONLY be read (`get`), created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`. Collection listing (`allow list`) on `/users` is strictly denied (`false`).
2. **Identity Integrity**: On creation and update, `uid` must match both `request.auth.uid` and the `{userId}` path wildcard, and must match `^[a-zA-Z0-9_\-]+$` with length 1–128.
3. **Immutable Fields**: `uid` and `createdAt` can never change after creation.
4. **Strict Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Schema & Anti-Shadow Fields**: Only the 7 declared keys (`uid`, `displayName`, `role`, `onboardingCompleted`, `onboardingStep`, `createdAt`, `updatedAt`) are permitted. `displayName` is 1–100 chars, `role` is one of `['solar_company', 'compound_rep', 'developer']`, `onboardingStep` is an int in `[0, 4]`.
6. **Verified Identity**: All read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
7. **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` blocks any undeclared path.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Create**: `{ "uid": "user1", "displayName": "Test", "role": "solar_company", "onboardingCompleted": false, "onboardingStep": 0 }` with `auth = null`.
2. **Unverified Email Write**: Valid `UserProfile` payload where `request.auth.token.email_verified == false`.
3. **Cross-User Read (`get`)**: Authenticated user `userA` attempting `get(/users/userB)`.
4. **Collection Scrape (`list`)**: Authenticated user `userA` attempting `list(/users)`.
5. **Identity Spoofing on Create**: `userA` creating `/users/userA` with `{ "uid": "userB", ... }`.
6. **Cross-User Create**: `userA` creating `/users/userB` with `{ "uid": "userA", ... }`.
7. **Shadow / Ghost Field Injection**: Creating or updating `/users/userA` with extra key `"isAdmin": true`.
8. **ID Poisoning**: Creating `/users/../../admin$bad` (fails `isValidId`).
9. **String Size Exhaustion (Denial of Wallet)**: Creating `/users/userA` with `displayName` of 5,000 characters (`> 100`).
10. **Invalid Enum / Value Poisoning**: Updating `/users/userA` with `"role": "superadmin"` or `"onboardingStep": 999`.
11. **Immutable Field Tampering**: Updating `/users/userA` modifying `createdAt` or `uid`.
12. **Client-Forged Timestamp**: Creating or updating `/users/userA` with `updatedAt` != `request.time`.

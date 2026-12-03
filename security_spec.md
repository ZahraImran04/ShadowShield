# ShadowShield Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document in `cases`, `roadmaps`, and `checks` MUST belong strictly to `request.auth.uid` via `ownerUid`.
2. Every document ID (`caseId`, `roadmapId`, `checkId`) and foreign key (`roadmapId`, `stepId`, `ownerUid`) MUST match `^[a-zA-Z0-9_-]+$` and be at most 128 chars.
3. All `createdAt` values MUST equal `request.time`, and `expiresAt` MUST be a timestamp strictly greater than `request.time`.
4. A `checks` document cannot exist without an existing parent `roadmaps` document owned by the same `request.auth.uid`.
5. `cases` and `checks` are immutable once written (`allow update: if false`). `roadmaps` allow updates ONLY to `steps` while `ownerUid` and `createdAt` remain immutable.
6. All strings and arrays enforce strict size bounds to prevent resource exhaustion and shadow-field injection (`keys().hasAll(...) && keys().hasOnly(...)`).
7. No screenshot binary data, unredacted PII fields, or email/phone columns exist in stored schemas.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/list on `/cases` or `/roadmaps`.
2. Cross-user `get` on `/cases/{otherUidCase}` where `existing().ownerUid != request.auth.uid`.
3. Cross-user `list` without `where('ownerUid', '==', uid)` filter.
4. Identity spoofing `create` on `/cases/{id}` with `ownerUid: "someone-else"`.
5. Ghost/shadow field injection on `/cases/{id}` (`isAdmin: true` or `rawImageBase64: "..."`).
6. Poisoned document ID (`/cases/bad..id..with..dots` or >128 chars).
7. Forged `createdAt` timestamp backdated in client payload (`createdAt != request.time`).
8. Invalid `expiresAt` in the past (`expiresAt <= request.time`).
9. Orphaned `checks` write referencing a non-existent or another user's `roadmapId`.
10. Illegal `update` on `/cases/{id}` attempting to rewrite `riskLevel`.
11. Illegal `update` on `/roadmaps/{id}` trying to alter immutable `ownerUid`, `createdAt`, or `goal`.
12. Unbounded string/array payload (`extractedText.size() > 20480` or `findings.size() > 20`).

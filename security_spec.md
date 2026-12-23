# Security Specification — Reading.mn Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied.
2. **Verified Identity**: Write operations require a signed-in user with `request.auth.token.email_verified == true`.
3. **School Ownership**: A school (`schools/{schoolCode}`) can only be created with `ownerId == request.auth.uid`, and can only be read, updated, or deleted by its owning teacher (`ownerId == request.auth.uid`) or a verified admin.
4. **Class Master Gate**: A class (`classes/{classCode}`) cannot exist without an existing parent `schools/{schoolCode}` whose `ownerId == request.auth.uid` (unless written by an admin).
5. **Student Progress Integrity**: A `studentProgress/{progressId}` document cannot exist without an existing `classes/{classCode}`, must store `teacherId == get(classes/{classCode}).data.ownerId` and `ownerId == request.auth.uid` on create, and only the student owner, class teacher, or admin can read it.
6. **Immutable Anchors & Server Timestamps**: `ownerId`, `teacherId`, `schoolCode`, `classCode`, `progressId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated School Create**: Unauthenticated client posts to `schools/SCH-9999` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` claims admin email -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on School**: Owner sends extra ghost field `isOfficial: true` -> `PERMISSION_DENIED` via `hasOnly()`.
4. **Owner Spoofing on Create**: User A creates school with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Orphan Class Create**: Teacher creates `classes/MN-9999` referencing nonexistent `schoolCode: "SCH-NOPE"` -> `PERMISSION_DENIED` via `exists()`.
6. **Cross-Tenant Class Hijack**: Teacher B creates `classes/MN-9999` referencing Teacher A's `schoolCode` -> `PERMISSION_DENIED` via `get(...).ownerId == request.auth.uid`.
7. **Orphan Student Progress**: Student creates `studentProgress/MN-NOPE_uid` for missing class -> `PERMISSION_DENIED`.
8. **Teacher ID Forgery on Progress**: Student creates progress setting `teacherId` to someone other than the class owner -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Client writes to `schools/` with 200-char or invalid-character ID -> `PERMISSION_DENIED` via `isValidId()`.
10. **Array Exhaustion**: Student writes `completedStories` with 51 elements or string elements -> `PERMISSION_DENIED`.
11. **Immutable Field Mutation**: Student updates `ownerId` or `createdAt` on `studentProgress` -> `PERMISSION_DENIED`.
12. **Blanket List Scraping**: Non-owner user runs `getDocs(collection(db, 'studentProgress'))` without matching `ownerId`/`teacherId` -> `PERMISSION_DENIED`.

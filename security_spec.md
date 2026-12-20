# Belma Beauty Designer Monthly Report — Security Specification

## 1. Data Invariants
1. **Strict Single-Owner Isolation**: Every document (`users`, `settingsHistory`, `projects`, `activities`, `projectStatusHistory`, `optionalFees`, `workSchedules`, `monthlyReports`, `auditLogs`) belongs strictly to `request.auth.uid` and can only be read/written by its verified owner.
2. **No Shadow Fields**: Every `create` operation enforces both `hasAll(required)` and `hasOnly(allowed)`. Every `update` operation enforces `affectedKeys().hasOnly(...)`.
3. **Referential Integrity**: An `activity` or `projectStatusHistory` entry cannot be created unless its `projectId` exists in `/projects/{projectId}` and belongs to `request.auth.uid`.
4. **Immutable Audit Trails**: `projectStatusHistory` and `monthlyReports/{reportId}/auditLogs` cannot be updated or deleted once created.
5. **Financial Integrity**: `optionalFees.totalFee` must strictly equal `feeAmount * quantity`, both non-negative bounded numbers. `monthlyReports.regularSalary` cannot exceed `targetSalary`.
6. **Finalized Report Lock**: Once a `monthlyReports` document reaches `Finalized` or `Exported`, direct content edits are rejected. Only two named transitions are permitted: `Finalized -> Exported` (after PDF export) or `Finalized/Exported -> Draft` with a required `lastReopenReason` (min 5 chars) and incremented `reopenCount`.
7. **Temporal Integrity**: `createdAt` and `updatedAt` (and `timestamp` on audit records) must strictly equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `GET /users/{userA}` → denied (`request.auth.uid != uid`).
2. **Identity spoofing on create**: User A creates `/projects/p1` with `uid: "userB"` → denied (`data.uid == request.auth.uid`).
3. **Shadow field injection**: User A creates `/projects/p1` with extra field `isAdmin: true` → denied (`hasOnly`).
4. **ID poisoning**: User A creates `/projects/../../bad` or a 200-char ID → denied (`isValidId`).
5. **Orphan activity**: User A creates `/activities/a1` referencing nonexistent `projectId: "missing"` → denied (`exists()`).
6. **Cross-user project reference**: User A creates `/activities/a1` referencing User B's `projectId` → denied (`get().data.uid == request.auth.uid`).
7. **Tampered Optional Fee math**: User A creates `/optionalFees/f1` with `feeAmount: 100000`, `quantity: 2`, `totalFee: 999999` → denied (`totalFee == feeAmount * quantity`).
8. **Regular salary inflation**: User A saves `/monthlyReports/r1` with `targetSalary: 2300000`, `regularSalary: 3000000` → denied (`regularSalary <= targetSalary`).
9. **Silent edit of Finalized report**: User A updates `completedDesigns` on a `Finalized` report → denied (terminal lock).
10. **Reopen without reason**: User A sets `reportStatus: "Draft"` on a `Finalized` report with empty `lastReopenReason` → denied (`size() >= 5`).
11. **Mutate audit log**: User A updates/deletes `/projectStatusHistory/h1` → denied (`allow update, delete: if false`).
12. **Blanket list scraping**: User B executes `LIST /activities` without `where('uid', '==', userB)` → denied (`resource.data.uid == request.auth.uid`).

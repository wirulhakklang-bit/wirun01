# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document under `/users/{userId}` and its subcollections (`categories`, `transactions`, `receipts`, `budgets`) belongs strictly to `userId`. Only an authenticated, email-verified user whose `request.auth.uid == userId` may read or write within that tree.
2. **Master Gate Parent Existence**: No subcollection document (`category`, `transaction`, `receipt`, `budget`) can be created, updated, read, or deleted unless the parent `/users/{userId}` profile document exists and its `uid` matches `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `userId` (or `uid` on UserProfile) and `createdAt` are immutable after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
4. **Numeric & Volumetric Bounds**: Transaction `amount` and Budget `limitAmount` must be positive numbers (`> 0 && <= 1000000000`). All strings and document IDs are strictly bounded in size and validated against regex patterns.
5. **No Shadow Fields**: Both `create` and `update` reject unexpected keys via `keys().hasAll(...) && keys().hasOnly(...)` on create and `diff(existing()).affectedKeys().hasOnly(...)` on update, combined with `isValid[Entity](incoming())`.
6. **PII Isolation**: User profile documents containing `email` do not permit `list` queries and restrict `get` strictly to the verified owner.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` or `list` on `/users/userA/transactions`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User A attempts to create a transaction under `/users/userA/transactions/tx1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` attempts to create a transaction or category. Expected: `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection on Create**: User A sends a valid transaction payload plus `isAdmin: true` or `verified: true`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection on Update**: User A updates a transaction title and slips in `amount: -500` or `extraFlag: true`. Expected: `PERMISSION_DENIED`.
6. **Negative or Zero Amount**: User A creates a transaction with `amount: -100` or `amount: 0`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates a transaction with `createdAt` set to a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User A updates a transaction trying to change `createdAt` or `userId`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning**: User A tries to create a document with ID containing spaces, slashes, or >128 chars (e.g. `tx$bad id`). Expected: `PERMISSION_DENIED`.
10. **Denial-of-Wallet Oversized Note/Receipt**: User A tries to save a 1MB `note` (>500 chars) or oversized `imageData` (>400,000 chars). Expected: `PERMISSION_DENIED`.
11. **Invalid Enum / Regex**: User A tries to create a category with `type: "crypto"` or `color: "red"` (not `#RRGGBB`), or transaction `dateKey: "07-12-2026"`. Expected: `PERMISSION_DENIED`.
12. **Blanket User List Scraping**: Any signed-in user attempts `list` on `/users`. Expected: `PERMISSION_DENIED`.

## 3. Relationship Mapping
- Master Source of Truth: `/users/{userId}` (`uid == request.auth.uid`).
- Subcollections (`/categories/{categoryId}`, `/transactions/{transactionId}`, `/receipts/{receiptId}`, `/budgets/{budgetId}`) verify parent ownership via `get(/databases/$(database)/documents/users/$(userId)).data.uid == request.auth.uid` as well as path binding `userId == request.auth.uid` and `incoming().userId == request.auth.uid`.

# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 2

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| RBAC Permission Key Mismatch | `src/pages/AdminDetailDrawer.tsx` | 89 | UI permission checks used mismatched permission keys (`onboardings.links`, `onboardings.edit_status`, `onboardings.checklist`, `onboardings.notes`, `onboardings.export`) instead of the server catalog keys, causing action controls to diverge from actual server permissions and rendering a blank portal link path when `publicToken` was hidden. | Medium | Fixed | Aligned every client check with `src/shared/rbac.ts` keys (`onboardings.links_manage`, `onboardings.edit`, `onboardings.request_correction`, `onboardings.approve`, `onboardings.complete`, `checklist.update`, `notes.create`, `documents.download`) and masked restricted link actions cleanly. |
| Missing Legal Config Export & Scope Gate | `src/pages/AdminDashboardPage.tsx` | 196 | Referenced `onboardings.view` instead of `onboardings.view_all` / `onboardings.view_assigned` and imported missing `DEFAULT_LEGAL_PRIVACY_CONFIG` / `SecurityPolicySettings` symbols from `src/shared/legalSchema.ts`. | Medium | Fixed | Exported `SecurityPolicySettings` and neutral `DEFAULT_LEGAL_PRIVACY_CONFIG` (with empty controller fields rather than fabricated defaults) and gated workspace tabs on `onboardings.view_all` or `onboardings.view_assigned`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Authentication & Password Policy | `server/auth.ts` | Uses per-user salted `crypto.scryptSync` password hashing with timing-safe verification and enforces a minimum 10-character policy with uppercase, lowercase, and numeric characters. |
| TOTP MFA & Session Lifecycle | `server/crypto.ts`, `server/routesSecurityGovernance.ts` | Implements RFC 6238 TOTP enrollment (QR code + Base32 secret + 6 single-use hashed recovery codes), mandatory MFA enforcement for `superadmin` and `admin`, server-backed `user_sessions` with idle and absolute expiration, and immediate revocation on logout or password/MFA reset. |
| Brute-Force Lockout & Rate Limiting | `server/routes.ts`, `server/securityMiddleware.ts` | Locks internal accounts for 15 minutes after 5 failed authentication attempts and applies sliding-window IP rate limits on auth, portal, CEP, and public privacy routes. |
| Server-Side RBAC & Record Scoping | `src/shared/rbac.ts`, `server/routes.ts`, `server/routesSecurityGovernance.ts` | Enforces 23 granular permissions server-side across all admin routes and restricts `operational` users to onboarding records explicitly assigned to their user ID. |
| CSRF & Origin Validation | `server/securityMiddleware.ts` | Rejects cross-origin state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) whose `Origin` or `Referer` host does not match the expected host or configured `APP_URL`. |
| Parameterized Database Queries | `server/db.ts`, `server/routes.ts`, `server/audit.ts` | All SQLite (`node:sqlite`) operations use prepared statements with bound parameters instead of interpolated SQL strings. |
| Encryption at Rest | `server/crypto.ts`, `server/routes.ts` | Encrypts onboarding JSON payloads, attachment files on disk, MFA secrets, and backup snapshots with AES-256-GCM when `ONBOARD360_ENCRYPTION_KEY` is configured in the server environment (currently flagged as pending external secret setup in `.env.example`). |
| Path Traversal & Upload Restrictions | `server/routes.ts`, `server/routesSecurityGovernance.ts` | Normalizes attachment and backup file paths with `path.basename` / `path.resolve` and enforces base-directory `path.sep` confinement alongside extension allowlists and a 10 MB size cap. |
| Immutable Audit Trail | `server/db.ts`, `server/audit.ts` | Protects `audit_logs` via SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers, chains every record using SHA-256 (`prev_hash` / `entry_hash`), and redacts sensitive keys (`password`, `token`, `secret`, `authorization`). |
| Session Token Storage Hygiene | `src/pages/AdminDashboardPage.tsx`, `src/components/CookieConsentManager.tsx` | Keeps internal Bearer session tokens strictly in React memory (never `localStorage` or `sessionStorage`), and gates optional theme persistence (`onboard360_theme`) behind explicit cookie preference consent. |

## PoC Verification

### 1. Unauthenticated Admin Endpoint & Cross-Origin Mutation Guard
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication / Cross-Site Request Forgery |
| Impact | High |
| Affected File | `server/auth.ts:154`, `server/securityMiddleware.ts:22` |
| Test Scenario | Unauthenticated `GET` calls to `/api/admin/onboardings`, `/api/admin/audit-logs`, `/api/admin/users`, `/api/admin/governance`, and `/api/admin/security/backups`, plus cross-origin `POST /api/privacy/requests` with `Origin: https://evil.example`. |

#### How It Was Fixed
Protected every internal endpoint with `requireInternalAuth` + `requirePermission`, and mounted `enforceSameOriginOnMutations` before route handlers in `server/routes.ts`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Requests arrive at `http://localhost:3000/api/admin/*` without an `Authorization: Bearer` header. | Enters `requireInternalAuth` (`server/auth.ts:154`). |
| 2 | `verifySessionToken` finds no valid Bearer token or active `user_sessions` record. | Returns HTTP `401` across all 5 tested admin endpoints. |
| 3 | Cross-origin `POST /api/privacy/requests` with `Origin: https://evil.example` arrives at `enforceSameOriginOnMutations` (`server/securityMiddleware.ts:55`). | Host check fails, logs a `csrf_origin_mismatch` security event, and returns HTTP `403`. |

#### Conclusion
**Fix Verified** - Unauthenticated admin access returns HTTP `401` and cross-origin mutations are blocked with HTTP `403`.

### 2. Granular RBAC Record Scoping, Brute-Force Lockout & Immutability Verification
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Access Control / Brute Force / Audit Tampering |
| Impact | High |
| Affected File | `server/routes.ts:1150`, `server/routes.ts:362`, `server/db.ts:169` |
| Test Scenario | Isolated E2E test suite running against a clean temporary SQLite database: (a) `operational` user attempting to read unassigned onboarding and audit logs; (b) `auditor` attempting write operations; (c) 5 consecutive wrong login attempts; (d) `UPDATE` and `DELETE` statements on `audit_logs`; (e) AES-256-GCM at-rest persistence, backup creation, isolated `PRAGMA integrity_check` restore verification, and immediate Bearer token invalidation after `/api/auth/logout`. |

#### How It Was Fixed
Enforced `canAccessOnboardingRecord` on record endpoints, per-action `requirePermission` middleware, 5-attempt account lockout (`locked_until`), SQLite `BEFORE UPDATE`/`BEFORE DELETE` immutability triggers with SHA-256 chaining, and DB-backed session revocation.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `operational` account calls `GET /api/admin/onboardings/:id` for a record assigned to `superadmin`, and `auditor` calls `POST /api/admin/onboardings/:id/notes`. | Server returns HTTP `403` for both requests and records security/audit events. |
| 2 | 5 consecutive failed logins occur on `op@onboard360.test`. | Attempts 1 through 4 return `401`; attempt 5 triggers a 15-minute lock returning HTTP `423`. |
| 3 | `UPDATE audit_logs` and `DELETE FROM audit_logs` execute directly against SQLite. | SQLite triggers abort both mutations with `"Registros de auditoria sao imutaveis..."` and `verifyAuditChain()` remains `true`. |
| 4 | Encrypted backup is generated and verified via `POST /api/admin/security/backups/:id/verify`, followed by `POST /api/auth/logout` and `GET /api/auth/me`. | Restore test decrypts snapshot, verifies SHA-256 and `PRAGMA integrity_check` (`"aprovado"`), and `/api/auth/me` immediately returns `401` post-logout. |

#### Conclusion
**Fix Verified** - All 14 automated isolated end-to-end security verification assertions passed without errors.

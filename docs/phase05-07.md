# Phases 05–07 — implementation and acceptance

All schema changes are additive new tables (`backend/app/tenancy_models.py`); `create_all` creates them and never alters existing tables. No existing column changed. Test on an isolated database before deployment.

## Phase 07 — RBAC

| Item | Implementation |
| --- | --- |
| Granular permissions for every ERP operation | `backend/app/permissions.py` registers every API operation (`OPERATIONS`) with an **audience** (roles whose data-scoping the handler implements; a hard ceiling) and the **(page, action)** permissions that authorize it. Every route uses `Depends(require_op("<operation>"))`; `require_roles` is no longer used by routes. Item creation additionally checks the page for the item kind (homework, assignment, exam, timetable). |
| Configurable custom permissions | `PUT/DELETE /api/v1/permissions/overrides` — per-institution grants/denials for a whole role or a single user (user-level wins). Ceilings: Student, Parent / Guardian and Auditor can never receive write actions; `manage_users`, `manage_branding`, `onboard` are Institution Admin only; pages must be in the role's navigation; administrator recovery permissions cannot be denied; admins cannot restrict themselves. Denying `view` hides the page from navigation. UI: Users & Roles → Custom permissions; Auditor → Compliance shows a read-only policy review. Every change is audited. |
| Campus-level restrictions | `backend/app/campus_policy.py`: Teacher, Student and Campus Admin are bound to the campus in their active token scope; Institution Admin, Auditor, Accounts and HR are institution-wide; guardians are scoped by student link. Campus Admin now gets read-only, campus-scoped academic groups, rosters and attendance (Campus Attendance page), but not homework/submission content. |
| Complete role-wise security testing | `backend/tests/test_rbac_security.py`: fails if any `/api/v1` route lacks an operation guard (except public/auth routes); compares each operation's default roles to a hand-written expectation table derived from the old guards; calls every guarded route as every role and unauthenticated; forged-scope tokens; override ceilings; campus isolation; tenant isolation; membership revocation. A widened audience is caught by both the registry and HTTP checks. |

Behaviour changes vs. before: Campus Admin can read campus academic groups/rosters/attendance; teachers trying to create timetable items get the generic operation-denied message.

## Phase 06 — Multi-institution

| Item | Implementation |
| --- | --- |
| Multi-institution user membership | `institution_memberships`: an account from another institution gets a role and campus here (`/api/v1/admin/memberships`). Any role except Student and Institution Admin; suspending or changing role revokes switched tokens immediately. Members appear in `/users`, can be allocated as teachers and linked as guardians. |
| Authorized institution switching | `GET /api/v1/session/scopes`, `POST /api/v1/session/switch` re-issue the access token for an authorized (institution, campus, role). `current_user` re-validates the scope on every request (`tenancy.apply_token_scope`); scope fields on the user object are read-only. The last switched scope is remembered and reused for new tokens (login/refresh). Switches are audited in both institutions. Sidebar selector in the web app. |
| Institution onboarding workflow | `POST /api/v1/institutions` creates a new institution (new tenant id, first campus, creator as its administrator) in *Onboarding*. Checklist at `/institutions/current/onboarding`; activation requires profile, campus, hierarchy down to Section, and at least one account. Non-admins cannot use an institution until it is active. |
| School / college / university hierarchy | `hierarchy_nodes` with levels enforced per type — School: Stage → Grade → Section; College: Department → Program → Year → Section; University: Faculty → Department → Program → Semester → Section. Academic groups are placed at Section (`PUT /academic/groups/{id}/placement`). Type cannot change while a hierarchy exists. |
| Campus assignment management | Additional campuses (`/api/v1/admin/campus-assignments`) let staff switch campus; `PUT /admin/accounts/{id}/campus` moves the primary campus and signs the person out; students with groups on the old campus must be reallocated first. Campus rename: `PUT /api/v1/campuses/{code}`. |
| Institution-specific branding | `PUT /api/v1/institutions/current/branding`: display name, tagline, colours (#RRGGBB) and a PNG/JPEG/WebP logo ≤150 KB, verified by magic bytes (no SVG). Text colour on brand colours is chosen server-side for contrast. Applied as CSS variables across the app. |

Known limitations: students belong to one home institution (no student membership). The login response body (owned by `auth.py`) reports the home scope; the web shell corrects it from `/auth/me`.

## Phase 05 — Mobile UI/UX

| Item | Implementation |
| --- | --- |
| All-screen mobile refinement | `web/src/theme.css` (loaded last from `main.jsx`): tables become labelled stacked cards ≤560 px (`web/src/responsive-tables.js` labels cells and keeps ARIA table roles; report cards excluded), single-column forms, 44 px targets, 16 px inputs (no iOS zoom), visible focus, reduced motion, baseline styling for un-classed buttons/labels/inputs that Tailwind preflight had stripped, and contrast fixes (avatar, table headers, empty states, guardian cards, login headline). `<html lang="en">`; labelled record-form controls; Audit table scrolls and has an empty state. |
| Accessibility testing | `web/e2e/mobile-a11y.spec.cjs` runs axe-core (WCAG 2.0/2.1 A+AA) on every page for every role at 360 and 1440 px; serious/critical violations fail. |
| Different screen-size testing | Same spec: 320, 360, 390, 414, 768, 1024, 1440 px for every role and page — page overflow, elements beyond the viewport, touch targets, back navigation; screenshots at 360/768/1440. |
| Physical device visual acceptance | `scripts/phase05-device-visual.sh` (refuses emulators) captures portrait, landscape, 130 % font and dark mode for all eight roles and writes a sign-off checklist. **Needs a person with a physical device**; not executed. |

## Acceptance results (2026-12-04, local, isolated SQLite)

- Backend: full suite 310 passed, 1 skipped (PostgreSQL race test needs `ACADEMY_TEST_POSTGRES`); `test_rbac_security.py` alone 279 passed. Web unit tests 13/13.
- Browser matrix (`phase05-07-check.sh`): 8 roles × every page × 7 widths, plus the login screen: 9/9 passed with 0 serious/critical axe violations after fixes. The first run found about 680 issues (touch targets, missing `lang`, contrast, unlabeled select, an overflowing table); all were fixed.
- `academic-browser-check.sh`: 3/3 passed and the PDF was verified, after (a) fixing logout so local tokens are cleared before the network revoke call and (b) switching the spec's dropdown lookups to `getByRole("combobox")`. The masters test also failed on the committed `HEAD` frontend, so that failure was pre-existing.
- Physical device: not run (no device attached).

## Running

```bash
bash scripts/phase05-07-check.sh          # backend suites, web unit tests, build, browser matrix
ANDROID_SERIAL=... VITE_API_URL=https://... bash scripts/phase05-device-visual.sh
```

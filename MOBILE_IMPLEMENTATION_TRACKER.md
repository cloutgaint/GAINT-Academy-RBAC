# Mobile parity implementation tracker

Target: Capacitor shared web frontend; legacy Expo retained unchanged.
Source changes only; no deployment.

| Requirement | Status | Evidence / next action |
|---|---|---|
| M01 module parity | Implemented – Testing Pending | Shared Shell; eight-role responsive navigation tests added |
| M02 institution/campus isolation | Implemented – Testing Pending | Remount workspace on identity or scope change; verify real scope switching |
| M03 mobile forms and responsiveness | Partially Implemented | Audit every module on Android |
| M04 native payments | Implemented – Testing Pending | Android SDK bridge and server confirmation; Gradle build and real checkout not verified |
| M05 background tracking | Partially Implemented | Android lifecycle and consent |
| M06 camera QR downloads | Partially Implemented | Native QR fallback and file handling |
| M07 push and deep links | Partially Implemented | Provider/device acceptance |
| M08 offline sync | Not Started | Secure cache and conflict handling |
| M09 languages | Not Started | Translation and preferences |
| M10 security | Partially Implemented | Session and scope regression |
| M11 performance | Not Started | Device profiling |
| M12 E2E | Partially Implemented | Browser navigation tests authored, not executed; physical Android unavailable |
| M13 release | Blocked | Signing approval and device acceptance |

Resume: run the acceptance workflow, fix failures, add scope-switch tests and module-specific functional assertions. Navigation checks alone do not establish feature parity. Phase 19 remains open.

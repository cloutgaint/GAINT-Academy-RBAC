# Phase 01J — Foundation acceptance

Run from the repository root: `bash scripts/phase01-acceptance.sh`.

This runs isolated backend tests, web production build, mobile dependency compatibility, both npm audits and Android JavaScript export. It does not deploy or use the production database. Audit failures (including registry errors) block automated acceptance.

## Manual gates (pending until evidence is recorded)

- Expo Go or native development client opens on a physical device.
- Local API connectivity and authentication for all eight roles.
- Role-specific navigation and unauthorized access rejection.
- Native APK compilation and installation.
- SecureStore session restoration after restart, logout and expired-session handling.
- Review generated native files and configuration synchronization before deciding whether to track them.

Expo Go is optional for development and does not substitute for native APK testing. A successful JavaScript export does not establish runtime compatibility. Do not freeze Phase 01 until required runtime checks and automated checks pass. No deployment is part of this phase.

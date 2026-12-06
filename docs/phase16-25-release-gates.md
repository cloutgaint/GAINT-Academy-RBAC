# Phases 16–25: release gates
16: institution-wide in-app notices and per-user read state implemented; private messaging, FCM/APNs delivery not implemented.
17: existing foreground GPS/SOS prototype; transport assignment, consent governance, retention, background tracking and device validation pending.
18: existing local camera/QR prototype; secure document upload, scanning, retention and access controls pending.
19: payment integration not implemented. Require tenant-specific gateway credentials, server-calculated invoice amounts, verified webhook signatures, idempotency, reconciliation and sandbox testing. Never accept client payment success as settlement.
20: encrypted tenant/user-scoped offline reads, attendance/submission queue, reconnection replay, conflict recovery, logout purge, status UI and English/Telugu/Hindi common navigation are implemented. Domain-copy translation review and physical-device offline acceptance remain release gates.
21: Capacitor uses permanent ID `com.gaint.academy`; native plugins, permissions, deterministic icon/splash generation and debug APK build are implemented. Physical-device validation remains required.
22: local automated regression verified on 2026-12-06: browser 26/26, SQLite 610 passed with one PostgreSQL-only skip, PostgreSQL 611/611 including concurrency. The backend includes 24 role/institution isolation cases. Native hardware and complete institution workflow acceptance remain open; see phase22-23-acceptance.md.
23: vulnerable backend dependencies remediated; backend and web/mobile/Capacitor audits passed. Local SQLite/PostgreSQL load/query baselines and 85-table content-verified restores passed. Production SLOs/recovery, independent assessment, DPDP governance/evidence, authorized provider tests and signed institution UAT remain open; see phase23-external-acceptance.md.
24: package/version/build/signature verification, reproducible lockfile, release script, Play listing and privacy/data-safety drafts are prepared. Signed APK/AAB require the approved production API, organization-owned keystore and management approval.
25: technical/API/database/user/institution/installation/security/testing/release/maintenance documentation and tracker are prepared. Formal handover signatures and external acceptance evidence remain required.
No server changes. Earlier incomplete ERP workflows remain open.

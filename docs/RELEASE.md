# Android release record

Authoritative metadata is [release.json](../native-app/release.json): `com.gaint.academy`, version `2.0.0`, version code `20000`, minimum API 24 and target API 36.

## Release notes — 2.0.0

Initial controlled GAINT Academy ERP release with eight role dashboards, academic workflows, accounts/finance, HR, campus operations, compliance/audit, communication, native device tools, encrypted sessions, permitted offline access/synchronization and English/Telugu/Hindi common navigation.

## Outputs

- Debug validation: `artifacts/gaint-academy-debug.apk` — not distributable.
- Approved release: `artifacts/release-2.0.0/app-release.apk` and `app-release.aab`.
- Evidence: `SHA256SUMS`, `SOURCE_COMMIT`, `RELEASE.json`, `BUILD_EVIDENCE` and signer output.

Release artifacts remain intentionally absent until the organization supplies its keystore, approved HTTPS API origin and explicit approval after all gates pass. A substitute key would break Play update ownership and falsely represent approval.

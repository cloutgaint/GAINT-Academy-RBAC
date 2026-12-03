# Release acceptance
Signing script produces signed candidate APK/AAB, not production approval.
Current package ID com.gaint.academy.poc is provisional. Confirm permanent application ID, version code/name, Play upload key ownership and architecture before publication.
Create or obtain an organization-owned keystore outside the repository. Back up securely. Never commit secrets. Supply ACADEMY_KEYSTORE, ACADEMY_KEY_ALIAS, ACADEMY_STORE_PASSWORD, ACADEMY_KEY_PASSWORD via secure local environment. Use read -rs for passwords. Do not enable shell tracing.
Run scripts/phase16-25-check.sh and scripts/android-device-check.sh against isolated test data.
Acceptance evidence must include source commit, test logs, device and APK hash, reviewer, date, defects and retest results.
Required gates: all eight roles, tenant isolation, academic lifecycle, finance reconciliation, HR, campus, payment sandbox, push delivery, offline conflict handling, device permissions, session expiry/logout, backup/restore, security and performance, accessibility, UAT and rollback. Outstanding functionality is a failed gate, not a waiver.
Only after review set ACADEMY_RELEASE_APPROVAL=APPROVED and run scripts/android-sign-release.sh. This environment variable is a manual acknowledgement, not automated proof of UAT.
Verify signer fingerprints against organization records. No deployment or Play upload is performed.

# Installation and deployment guide

## Backend

Requirements: Python 3.12, PostgreSQL, a strong secret manager, HTTPS reverse proxy and SMTP/provider credentials as applicable.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
export DATABASE_URL='postgresql+psycopg://...'
export SECRET_KEY='a-secret-manager-value-of-at-least-32-characters'
export ENABLE_DEMO_SEED=false
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Expose only through an approved HTTPS proxy. Configure `CORS_ORIGINS` with exact web origins; do not use wildcard credentials. Provider secrets belong in a secret manager, never `.env` committed to Git.

## Web

```bash
cd web
npm ci
VITE_API_URL=https://api.example.edu npm run build
```

Serve `web/dist` as immutable hashed assets with `index.html` uncached or short-lived. Route unknown application paths to `index.html`. Permit the service worker and manifest. Apply CSP, HSTS, frame, MIME and referrer protections at the HTTPS edge.

## Android debug

```bash
BUILD_ANDROID=1 VITE_API_URL=https://api.example.edu bash scripts/phase03-05-native.sh
```

Install the resulting `artifacts/gaint-academy-debug.apk` only on authorized test devices. The production API must have a publicly trusted TLS certificate reachable from the handset.

## Signed Android release

Use [release-signing-acceptance.md](release-signing-acceptance.md). The organization owns and backs up the upload key. Run the signing script only after device/UAT/security/backup evidence and management approval. Do not place credentials in shell history or repository files.

## Post-deployment checks

Verify `/health`, login/MFA/refresh/logout, tenant/campus isolation, one workflow per role, payment callback signature, notification delivery, offline synchronization, logs/alerts, database backup and rollback. Record the deployed source commit and artifact checksums.

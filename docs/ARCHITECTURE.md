# GAINT Academy system architecture

## Runtime topology

The responsive React/Vite application is delivered by an HTTPS web host or embedded in the Capacitor Android shell. Both use the same FastAPI HTTPS API. FastAPI enforces authentication, operation permissions and tenant/campus/ownership scope before SQLAlchemy accesses PostgreSQL. External providers are isolated behind server-side adapters for payment, email, SMS and push; callbacks return through signature-verified endpoints.

```text
Browser / Capacitor Android
  ├─ React role workspace (8 roles)
  ├─ encrypted tenant:user offline cache + limited sync queue
  └─ native Camera / GPS / QR / Push / Keystore plugins
                 │ HTTPS + JWT
                 ▼
FastAPI application
  ├─ auth/MFA/session/tenant/permission policy
  ├─ academics, finance, HR, campus, communication, compliance
  ├─ audit and integrity seals
  └─ provider adapters and signed callbacks
                 │ least-privileged SQL
                 ▼
PostgreSQL ── encrypted verified backups / restore environment
```

## Client architecture

`web/src/App.jsx` owns authentication state. `Shell.jsx` loads server-authorized navigation and dispatches role modules. Axios attaches tokens, rotates refresh tokens and invokes the offline policy only after network failure. The service worker caches static shell resources but never API responses. IndexedDB API cache and eligible attendance/submission mutations are AES-GCM encrypted with non-exportable per-tenant/user keys and purged at logout.

Capacitor package `com.gaint.academy` embeds the production web build. Android Keystore protects access and refresh tokens. Cleartext traffic is disabled. Native integrations are Camera, Geolocation, ML Kit Barcode Scanning, Push Notifications, Network, Splash Screen and Status Bar.

## Server architecture

FastAPI routers separate identity/tenancy, academics, finance/gateway, HR, campus/transport/safety, communication/notices, compliance/audit and shared role workflows. `permissions.py` maps protected operations to allowed audiences and page/action policy. Dependencies authenticate first; handlers then apply tenant, campus, relationship and workflow-state checks. Authentication uses password hashing, short-lived access tokens, rotating refresh sessions, MFA, recovery, account state and credential versions.

## Data, deployment and trust

PostgreSQL is authoritative. Documents/evidence have type, size and digest controls. Payment state is authoritative only after server/provider verification and reconciliation. Communication maintains delivery/receipt state. Audit seals provide tamper evidence.

The edge terminates trusted TLS and applies HSTS/CSP/rate limits. Web assets, API, database, provider credentials, signing-key custody, backup storage and Play Console are separate trust domains. Secrets and signing keys never enter source control. Production changes require reviewed source, migration, tests/UAT, approval, checksums and rollback.

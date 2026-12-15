# GAINT Academy — RBAC Corrected Full-Stack Source

This package implements the master functional design as a production-oriented starter:

- Web: React + Vite
- Mobile target: Capacitor sharing the React web application (`native-app` / `native-poc`); legacy Expo retained in `mobile`
- API: FastAPI + SQLAlchemy
- Database: SQLite for local development, PostgreSQL-ready
- JWT authentication
- 8 demo roles
- Role-specific dashboards and navigation
- RBAC enforced in backend
- Parent ↔ Student linkage
- Student live-location safety APIs
- Parent child tracking
- Campus live-location monitor
- Generic enterprise/add-on records workspace
- Audit logging
- Docker Compose
- Swagger/OpenAPI
- Backend tests

## Demo Password

All demo users use:

`Password@123`

## Demo Accounts

All three demo institutions provide the same eight roles. All accounts use the
demo password shown above.

| Institution | Institution Admin | Teacher | Student | Parent / Guardian | Accounts | HR | Campus Admin | Auditor |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GAINT Demo University | `admin@gaintacademy.com` | `teacher@gaintacademy.com` | `student@gaintacademy.com` | `parent@gaintacademy.com` | `accounts@gaintacademy.com` | `hr@gaintacademy.com` | `campus@gaintacademy.com` | `auditor@gaintacademy.com` |
| GAINT School | `school.admin@gaintacademy.com` | `school.teacher@gaintacademy.com` | `school.student@gaintacademy.com` | `school.parent@gaintacademy.com` | `school.accounts@gaintacademy.com` | `school.hr@gaintacademy.com` | `school.campus@gaintacademy.com` | `school.auditor@gaintacademy.com` |
| GAINT College | `college.admin@gaintacademy.com` | `college.teacher@gaintacademy.com` | `college.student@gaintacademy.com` | `college.parent@gaintacademy.com` | `college.accounts@gaintacademy.com` | `college.hr@gaintacademy.com` | `college.campus@gaintacademy.com` | `college.auditor@gaintacademy.com` |

## Start Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:ENABLE_DEMO_SEED="true"
uvicorn app.main:app --reload --port 8000
```

On Linux or macOS, start the demo backend with
`ENABLE_DEMO_SEED=true uvicorn app.main:app --reload --port 8000`.

Open: <http://127.0.0.1:8000/docs>

## Start Web

```powershell
cd web
npm install
npm run dev
```

Open: <http://localhost:5173>

## Mobile target

The current implementation target is Capacitor, as selected for module parity. Use
`scripts/mobile-native-check.ps1` with an approved HTTPS API origin and JDK 21
to generate a local Android test build. See `docs/mobile-catalogue-acceptance.md`
for implemented workflows and remaining device/release gates.

## Start legacy Expo (not the parity target)

```powershell
cd mobile
npm install
npx expo start
```

For Android emulator use:

```env
EXPO_PUBLIC_API_URL=http://10.0.2.2:8000
```

For a real phone, use your PC LAN IP, for example:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:8000
```

## Production Notes

This source implements the functional architecture and working flows. External production integrations still require your real provider credentials and contracts:

- Google Maps / Mapbox
- FCM / APNs
- Payment gateway
- SMS / WhatsApp
- Email
- School bus GPS hardware / IoT
- Cloud object storage
- Production AI provider

Location tracking is implemented as a safety feature with role checks and `ParentStudentLink` authorization.

Replace demo coordinates and simulation controls with real mobile GPS and your approved privacy/retention policy before production.

## RBAC Correction

This build removes generic CRUD controls from read-only roles and enforces the same permissions in the backend through:

`/api/v1/module-access/{page}`

and record mutation checks.

## Phase 22–23 verification

Current results and remaining release requirements are recorded in
[Phase 22–23 acceptance](docs/phase22-23-acceptance.md). Use Python 3.12 with
`backend/requirements-testing.txt` and locked npm dependencies for regression.
On Windows, run `scripts/phase22-23-acceptance.ps1 -Python <python.exe>`;
on Unix, run `bash scripts/phase22-23-acceptance.sh`. These commands run local
fixtures and do not establish physical-device, live-provider or institution UAT
acceptance.

For the latest continuous bus, QR fallback and native PDF/document implementation,
see [mobile implementation and terminal checks](docs/mobile-bus-qr-downloads.md).
Windows native build: `./scripts/mobile-native-check.ps1 -ApiOrigin <approved-HTTPS-API> -Python <Python-3.12-executable>`.


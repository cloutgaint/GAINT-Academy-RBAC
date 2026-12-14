> Historical Expo architecture/acceptance snapshot. The 2026-12-07 user decision
> selects Capacitor for current parity work; see [current decision](phase02-decision.md)
> and [catalogue acceptance](mobile-catalogue-acceptance.md). Prior evidence does
> not certify the current native build or replace remaining device gates.

# Phase 02 — Mobile architecture

The final production choice is Expo SDK 58 / React Native. The Capacitor work
below is retained as a proof of concept and does not own the production package
identity. See [phase02-04-acceptance.md](phase02-04-acceptance.md) for the
approved decision and verified results.

## Review
The existing Vite React application uses a shared Shell, backend-provided role navigation, role dashboards and Axios. It uses localStorage bearer tokens and a build-time VITE_API_URL. FastAPI restricts CORS to configured origins. The shell includes desktop-oriented sidebar navigation and a hardcoded institution label. Generic module actions and sample data are not evidence of complete role workflows.

## Isolated prototype
Use Node 22 and run from the repository root:
```bash
VITE_API_URL=http://127.0.0.1:8000 bash scripts/phase02-capacitor-poc.sh
```
This builds web assets into a fresh temporary directory, installs Capacitor 8 packages there with exact resolved versions, creates a separate Android app ID, and syncs assets. It does not modify the Expo project or deploy anything. The package major is a provisional choice; compatibility and resolved versions must be checked locally. Save the printed directory and lockfile for reproducibility. No production credentials or data.

For actual device API testing, use a reachable test API with trusted HTTPS and add https://localhost to the local backend CORS_ORIGINS. Loopback on a phone is not the computer; USB reverse or a reachable test host is needed. HTTP from the HTTPS WebView may be blocked; do not weaken production transport settings. The initial script only generates the native project.

## Acceptance gates
- Native Gradle build and physical Android launch.
- Responsive navigation, safe areas, keyboard and back behavior.
- All eight role logins and backend authorization.
- Replace localStorage tokens for native production with reviewed secure storage.
- Validate GPS, camera, notifications, permission handling and iOS feasibility.
- Compare Expo and Capacitor build cost, performance and maintenance.
- Keep the Capacitor package isolated; Expo remains the production application.

Physical Android hardware and macOS/iOS runtime acceptance remain external
release gates.

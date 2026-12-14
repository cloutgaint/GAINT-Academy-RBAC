# VPS production deployment

This Compose deployment is a production configuration scaffold for mobile clients, not a claim that the service is deployed or approved for production. It uses Caddy for HTTPS, a private PostgreSQL network, malware scanning, and the retention workers. The public hostname serves the API plus only the auxiliary `/account-deletion` and `/reset-password` pages; it does not expose a general browser portal.

## Required before starting

- A maintained Linux VPS with Docker Engine and the Compose plugin.
- A DNS A/AAAA record for `API_DOMAIN` pointing to the VPS. Permit inbound TCP 80/443 and UDP 443; do not expose PostgreSQL or the API port.
- A production SMTP relay and approved sender address. Password reset and MFA email are not usable without it.
- A secure secret store or a root-owned environment file. Do not commit credentials.
- A verified backup location outside this VPS and an agreed recovery objective.

Copy `.env.production.example` to `.env.production`, set the real API hostname, ACME email and SMTP settings, and replace both secret placeholders. Generate URL-safe values, for example:

```sh
openssl rand -hex 32
```

Use separate generated values for `POSTGRES_PASSWORD` and `SECRET_KEY`. Restrict access to the environment file (`chmod 600 .env.production`). The database password must be hexadecimal because Compose forms the SQLAlchemy URL from it without URL-encoding.

The configured mobile API origin is `https://${API_DOMAIN}`. The public deletion instructions are at `https://${API_DOMAIN}/account-deletion`; password-reset emails link to `https://${API_DOMAIN}/reset-password`. The production public-pages build rejects non-HTTPS and localhost API origins. CORS allows the exact API origin and the Capacitor Android/iOS origins (`https://localhost` and `capacitor://localhost`); it does not use a wildcard.

## Start and operate

Validate the resolved configuration without printing it to shared logs:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
docker compose --env-file .env.production -f docker-compose.production.yml build
docker compose --env-file .env.production -f docker-compose.production.yml up -d
docker compose --env-file .env.production -f docker-compose.production.yml ps
```

Caddy obtains and renews TLS certificates. Keep its `/data` volume persistent. PostgreSQL data and ClamAV signatures also use named volumes; do not remove them during updates.

Use an encrypted off-host PostgreSQL backup with retention that meets institutional and legal requirements. Test a restore before production use and periodically afterward. One manual dump can be made with:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > gaint-academy.sql
```

That command writes an unencrypted dump to the current directory; encrypt and transfer it to approved off-host storage immediately, and remove local copies according to policy. It is not a scheduled backup solution.

## Release controls and known gates

- Back up and verify restore before upgrades. The backend currently creates missing tables at startup; there is no versioned database migration framework, so schema-changing upgrades require a reviewed migration plan and rollback strategy.
- Set the app-signing secrets and approved production API origin only in the authorized CI/secret store. Do not distribute unsigned artifacts.
- Validate the external deletion-request policy, privacy disclosures, subprocessors, children’s data, data-retention periods, and institution-specific support process before accepting real data.
- Validate the production domains, SMTP delivery, antivirus database refresh and upload scans, push provider, payment callbacks, restore procedure, backups and recovery operations.
- Complete mobile builds, regression, physical-device trials, and institution, security, and privacy sign-off. This configuration does not provision a VPS, create DNS records, supply credentials, or perform a deployment.

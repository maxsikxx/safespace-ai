# Deployment and operations

## Evaluation

From the repository root, copy `.env.example` to `.env`, then `docker compose up -d --build`. Open http://localhost:8080. Redis is internal, PostgreSQL is not required, and disabled integrations keep readiness healthy. Compose uses log rotation, health dependencies, memory limits, internal networking, non-root application users and read-only application roots. The evaluation config is not a public-production policy.

## Production host

Use Docker Compose 2.24.4+ (the production overlay uses `!override`). Set:

```dotenv
APP_ENV=production
PUBLIC_APP_URL=https://YOUR_REAL_DOMAIN
ALLOWED_ORIGINS=https://YOUR_REAL_DOMAIN
RATE_LIMIT_SECRET=YOUR_RANDOM_64_HEX_SECRET
```

Generate secrets with `python -c "import secrets; print(secrets.token_hex(32))"` in a private terminal; set restrictive `.env` file permissions and never commit it. Run:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
curl --fail http://127.0.0.1:8080/api/v1/health/ready
```

Keep internal service ports private. Allow the host TLS proxy to bind ports 80/443 and forward to loopback 8080. Do not use `docker compose config` without `--quiet` in logs because it expands secrets.

Example host Nginx configuration after installing a trusted certificate for **your actual domain**:

```nginx
server {
    listen 80;
    server_name YOUR_REAL_DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 301 https://$host$request_uri; }
}
server {
    listen 443 ssl;
    server_name YOUR_REAL_DOMAIN;
    ssl_certificate /etc/letsencrypt/live/YOUR_REAL_DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/YOUR_REAL_DOMAIN/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=31536000" always;
    client_max_body_size 128k;
    access_log off;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 180s;
    }
}
```

For an Ubuntu host with an existing Nginx installation, install the distribution's `certbot` and `python3-certbot-nginx` packages, point your DNS A/AAAA records to the host, then run `sudo certbot --nginx -d YOUR_REAL_DOMAIN` and `sudo certbot renew --dry-run`. Inspect the final merged Nginx configuration with `sudo nginx -t`. Never claim a certificate exists before issuance. Renew automatically and monitor expiry.

**Trusted forwarding:** the container trusts only Nginx at 172.30.0.10, which replaces X-Real-IP. A host TLS proxy can cause all users to share a rate bucket. Before real multi-user launch, identify the exact trusted host-proxy source address, configure `set_real_ip_from EXACT_TRUSTED_PROXY_IP; real_ip_header X-Forwarded-For;` in the container Nginx config, rebuild, and test spoofed headers are ignored. Do not trust all networks. Changing the internal subnet also requires changing the backend's exact trusted proxy address. Add upstream abuse protection for internet exposure.

## Enable a receiving organization

Obtain recipient agreement, verified operational contacts, a privacy policy, successful synthetic receipt/callback tests, and a response procedure first. Set random POSTGRES_PASSWORD (URL-encode if necessary), ASSISTANCE_WEBHOOK_SECRET and ASSISTANCE_TOKEN_SECRET to separate secrets. Configure:

```dotenv
POSTGRES_DB=safespace
POSTGRES_USER=safespace
POSTGRES_PASSWORD=YOUR_RANDOM_DATABASE_PASSWORD
DATABASE_URL=postgresql+psycopg://safespace:URL_ENCODED_PASSWORD@postgres:5432/safespace
ASSISTANCE_MODE=disabled
ASSISTANCE_VERIFIED=true
ASSISTANCE_ORGANIZATION=REAL_KAZAKH_ORGANIZATION_NAME
ASSISTANCE_PRIVACY_URL=https://RECIPIENT/privacy
ASSISTANCE_WEBHOOK_URL=https://RECIPIENT/safespace/receive
ASSISTANCE_ALLOWED_HOST=RECIPIENT
ASSISTANCE_WEBHOOK_SECRET=YOUR_RANDOM_SIGNING_SECRET
ASSISTANCE_TOKEN_SECRET=YOUR_SEPARATE_RANDOM_TOKEN_SECRET
```

Start the database and migrate **before** switching to live mode:

```sh
docker compose --profile assistance up -d postgres
docker compose --profile assistance run --rm migrate
```

Set ASSISTANCE_MODE=live and recreate the backend. Production uses both Compose files for that recreation. Do not blindly start all profile services in parallel on a new database: the backend readiness depends on the migration. Migration is an explicit one-shot job. Migration revision `0001` creates only minimal metadata, no descriptions or contact details. Never set POSTGRES_HOST_AUTH_METHOD=trust. Default disabled mode must remain available during outages.

Recipient must implement [API delivery and callback contracts](API.md), including idempotency, nonce freshness, exact receipt identifiers and authenticated transitions. Test SSRF rejection, receipt mismatch, crash after submission and callback replay. A lost response leaves delivery unconfirmed; reconcile with the recipient instead of blindly replaying the private description.

## Backups and restore

PostgreSQL is the only persistent server volume. Redis is disposable short-lived operational state. The browser controls its own history; it is not backed up by the server.

On a POSIX host, securely back up enabled assistance metadata:

```sh
umask 077
docker compose exec -T postgres pg_dump -U safespace -d safespace --format=custom > safespace-backup.dump
```

Use encrypted backup storage with controlled retention. A dump contains metadata, so treat it as sensitive. Restore only into an approved target database, with the application stopped and after verifying the target and backup:

```sh
docker compose stop backend
docker compose exec -T postgres pg_restore -U safespace -d safespace --clean --if-exists < safespace-backup.dump
docker compose start backend
```

These redirections are POSIX examples; avoid PowerShell versions that corrupt binary redirection. Use `docker cp` and file-based pg_dump/pg_restore in that case. Retention cleanup runs hourly and on new requests, deleting expired metadata. Backup and recipient retention must be managed separately. Token-secret rotation invalidates old status tokens; coordinate migration or expiry rather than silently rotating.

## Monitoring, upgrade and rollback

Monitor health status, aggregate status/error counts, resource usage, certificate expiry and recipient response times without message bodies, raw IPs or query strings. The app logs only a generic retention-failure event; investigate connection/schema health without enabling SQL parameter logging. Use synthetic smoke requests. Do not log provider HTTP bodies, headers or keys.

Before upgrade, save image digests and a database backup; read migration changes, rebuild with locks, execute tests and apply migrations intentionally. Roll back application images only if schema-compatible; otherwise restore a verified backup during a maintenance window. Regularly update dependency locks and base-image digests with tests and audit. Public rollout requires a named operational owner, incident response and retention enforcement; the repository alone cannot provide these.

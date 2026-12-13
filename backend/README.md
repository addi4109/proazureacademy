# ProAzure backend (AWS EC2)

Node.js/Express API that runs as a long-lived process on AWS EC2, backed by
DynamoDB and S3.

## Folder structure

```
backend/
├── index.js            # Entry point (imports server.js)
├── server.js           # Bootstraps DB/indexes/workers then app.listen()
├── app.js              # Express app: middleware pipeline + route mounting
├── database.js         # DynamoDB-backed collection adapter
├── config.js           # Central env/config
├── routes/             # Express routers, mounted under /api
├── controllers/        # Request handlers (thin, delegate to services)
├── services/           # Business logic (auth, storage, mail, certificates, ...)
├── models/             # DynamoDB collection accessors + index setup
├── repositories/       # DynamoDB repository helpers
├── middlewares/        # Auth, CORS, CSRF, rate limit, security, validation
├── lib/                # Dynamo client, DynamoDB collection layer, logging, firebase
├── jobs/               # Background workers (lifecycle, graduation)
├── validators/         # Zod request schemas
├── scripts/            # Dev/ops utilities (env check)
├── deploy/             # EC2 systemd service + setup script
├── nginx/              # nginx reverse-proxy config
└── ecosystem.config.cjs# PM2 config (optional process manager)
```

## Quick start on EC2

1. Provision an EC2 instance (Ubuntu 22.04, Node.js 20).
2. Run `deploy/setup-ec2.sh` (or follow its steps).
3. Upload `proazure-backend-ec2.zip` and extract it to `/opt/proazure/backend`:
   ```bash
   sudo mkdir -p /opt/proazure/backend
   sudo unzip proazure-backend-ec2.zip -d /opt/proazure/backend
   cd /opt/proazure/backend
   ```
   (`node_modules` is intentionally excluded from the archive.)
4. `npm ci`
5. `cp .env.example .env` and fill in values (AWS region, S3 bucket, secrets, SMTP, etc.).
6. Attach an IAM role with DynamoDB, S3 and Secrets Manager access (no static keys needed).
7. `sudo systemctl enable --now proazure-backend`
8. Configure nginx using `nginx/proazure.conf` and reload nginx.

## Health check

`GET /api/v1/health`

## AWS production notes

- DynamoDB access supports two modes:
  - Single table (EC2 default): `ProAzureAcademy` (PK, SK), set `DYNAMODB_TABLE_NAME`.
  - Multi-table (AWS CDK): set `DYNAMODB_TABLE_PREFIX` (e.g. `proazure-prod-`); one table per collection is used.
- One S3 bucket is used: `proazure-academy-storage-2026-576605350885-ap-southeast-2-an`.
- AWS credentials come from the EC2 IAM role. Do not set static keys in production.
- Set `USE_IN_MEMORY_DB=false` in production.

## Start and verify

```bash
sudo systemctl status proazure-backend
pm2 status
curl -sS http://127.0.0.1:4000/api/v1/health
```

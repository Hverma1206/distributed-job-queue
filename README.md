# Distributed Job Queue

A small distributed job processing system that simulates how production apps run background tasks asynchronously. Jobs are stored in PostgreSQL, queued in Redis, and processed by one or more workers with retries and a dead-letter queue.

## What it does
- Create jobs via REST API
- Store job metadata in Postgres
- Push job IDs to Redis for fast scheduling
- Workers process jobs and update status
- Retries with attempts tracking
- Dead-letter queue + dead jobs API
- Requeue dead jobs for retry

## Stack
- Node.js + TypeScript
- Express
- Redis (ioredis)
- PostgreSQL

## Job Status Lifecycle

```
PENDING → PROCESSING → COMPLETED
                     ↘ (error) → RETRYING  (re-enqueued, attempts < 3)
                                          ↘ DEAD  (attempts >= 3, moved to dead_jobs)

DEAD → PENDING  (via POST /dead-jobs/:id/retry)
```

| Status | Description |
|--------|-------------|
| PENDING | Job created, waiting in queue |
| PROCESSING | Worker picked it up |
| COMPLETED | Worker finished successfully |
| RETRYING | Failed, will be re-enqueued |
| DEAD | Exhausted all retries, in dead-letter queue |

## Run locally

1. Copy env file and fill in your values

```
cp .env.example .env
```

2. Install dependencies

```
npm install
```

3. Run migrations

```
psql -h localhost -U himanshuverma -d queue_system -f db/migrations/001_create_jobs.sql
psql -h localhost -U himanshuverma -d queue_system -f db/migrations/002_add_attempts_to_jobs.sql
psql -h localhost -U himanshuverma -d queue_system -f db/migrations/003_create_dead_jobs.sql
```

4. Start API server

```
npm run dev
```

5. Start a worker

```
npx ts-node src/jobs/worker.ts
```

6. Create a job

```
curl -X POST http://localhost:3000/jobs \
  -H "Content-Type: application/json" \
  -d '{"type":"email","payload":{"to":"a@b.com","body":"hello"}}'
```

## Running multiple workers

Each worker gets a unique ID for log tracing. Run as many as you need in separate terminals:

```
WORKER_ID=worker-1 npx ts-node src/jobs/worker.ts
WORKER_ID=worker-2 npx ts-node src/jobs/worker.ts
```

Workers shut down cleanly on `SIGTERM` / `SIGINT` — they finish the current job before exiting.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_USER` | `himanshuverma` | PostgreSQL user |
| `DB_PASSWORD` | _(empty)_ | PostgreSQL password |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `queue_system` | PostgreSQL database name |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `PORT` | `3000` | Express server port |
| `WORKER_ID` | _(random)_ | Worker identifier shown in logs |

## APIs

### Jobs
- `POST /jobs` — create a job `{ type, payload }`
- `GET /jobs` — list all jobs
- `GET /jobs/:id` — get job by ID
- `GET /jobs/status/:status` — filter by status (`PENDING`, `PROCESSING`, `COMPLETED`, `RETRYING`, `DEAD`)
- `DELETE /jobs/:id` — delete a job

### Dead jobs
- `GET /dead-jobs` — list all dead jobs
- `GET /dead-jobs/:id` — get dead job by ID
- `POST /dead-jobs/:id/retry` — requeue a dead job (resets attempts to 0, status back to PENDING)

### System
- `GET /health` — health check → `{ "status": "ok" }`
- `GET /metrics` — job counts by status + Redis queue sizes
- `GET /` — connectivity test (Redis + Postgres)

## Metrics example

```
GET /metrics

{
  "totalJobs": 42,
  "statusCounts": {
    "PENDING": 5,
    "PROCESSING": 2,
    "COMPLETED": 30,
    "FAILED": 0,
    "RETRYING": 1,
    "DEAD": 4
  },
  "queues": {
    "jobs": 6,
    "dead_jobs": 4
  },
  "generatedAt": "2026-06-05T10:00:00.000Z"
}
```

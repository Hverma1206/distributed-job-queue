import "dotenv/config"
import { JobQueue } from "./job.queue";
import { db } from "../config/db";

const queue = new JobQueue();
const deadQueue = new JobQueue("dead_jobs");

const workerId =
  process.env.WORKER_ID ??
  `worker-${Math.random().toString(36).slice(2, 8)}`;

const metrics = {
  processed: 0,
  failed: 0,
  retried: 0,
  dead: 0,
  startedAt: new Date(),
};

let running = true;

function shutdown() {
  console.log(`[${workerId}] Shutting down gracefully...`);
  running = false;
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

function logMetrics() {
  console.log(
    `[${workerId}] metrics processed=${metrics.processed} failed=${metrics.failed} retried=${metrics.retried} dead=${metrics.dead}`
  );
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startWorker() {
  console.log(`[${workerId}] Worker started`);

  while (running) {
    const result = await queue.dequeue(5);

    if (!result) continue;

    const jobId = Number(result[1]);

    try {
      console.log(`\n[${workerId}] Processing Job ${jobId}`);

      await db.query(
        `
        UPDATE jobs
        SET status = 'PROCESSING',
            updated_at = NOW()
        WHERE id = $1
        `,
        [jobId]
      );

      await sleep(3000);

      const shouldFail = Math.random() < 0.4;

      if (shouldFail) {
        throw new Error("Simulated Failure");
      }

      await db.query(
        `
        UPDATE jobs
        SET status = 'COMPLETED',
            updated_at = NOW()
        WHERE id = $1
        `,
        [jobId]
      );

      metrics.processed += 1;
      console.log(`[${workerId}] Completed Job ${jobId}`);
      if (metrics.processed % 5 === 0) {
        logMetrics();
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";

      metrics.failed += 1;
      console.error(`[${workerId}] Job ${jobId} failed`, error);

      const retryResult = await db.query(
        `
        UPDATE jobs
        SET attempts = attempts + 1,
            status = CASE
              WHEN attempts + 1 < 3 THEN 'RETRYING'
              ELSE 'DEAD'
            END,
            updated_at = NOW()
        WHERE id = $1
        RETURNING attempts, status
        `,
        [jobId]
      );

      const retryRow = retryResult.rows[0];

      if (!retryRow) {
        console.error(`Job ${jobId} not found for retry`);
        continue;
      }

      if (retryRow.status === "RETRYING") {
        await queue.enqueue(jobId);
        metrics.retried += 1;
        console.log(
          `[${workerId}] Job ${jobId} retrying (attempt ${retryRow.attempts})`
        );
      } else {
        await db.query(
          `
          INSERT INTO dead_jobs (job_id, type, payload, attempts, reason)
          SELECT id, type, payload, attempts, $2
          FROM jobs
          WHERE id = $1
          ON CONFLICT (job_id)
          DO UPDATE SET
            attempts = EXCLUDED.attempts,
            reason = EXCLUDED.reason,
            dead_at = NOW()
          `,
          [jobId, reason]
        );

        await deadQueue.enqueue(jobId);

        metrics.dead += 1;
        console.log(
          `[${workerId}] Job ${jobId} moved to DEAD (attempt ${retryRow.attempts})`
        );
      }
    }
  }
}

startWorker();
import { randomUUID } from "crypto";
import { JobQueue } from "./job.queue";
import { db } from "../config/db";
import { redis } from "../config/redis";

const queue = new JobQueue();
const deadQueue = new JobQueue("dead_jobs");
const workerId = process.env.WORKER_ID ?? `worker-${randomUUID()}`;
const heartbeatKey = `worker:heartbeat:${workerId}`;
const metricsKey = `worker:metrics:${workerId}`;
const activeWorkersKey = "workers:active";
const heartbeatTtlSeconds = 30;
const heartbeatIntervalMs = 10_000;

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function registerWorker() {
  await redis.sadd(activeWorkersKey, workerId);
  await redis.hset(metricsKey, {
    started_at: new Date().toISOString(),
    processed: "0",
    failed: "0",
    retried: "0",
    dead: "0",
  });
  await refreshHeartbeat();
}

async function refreshHeartbeat() {
  await redis.set(heartbeatKey, "1", "EX", heartbeatTtlSeconds);
  await redis.hset(metricsKey, "last_seen", new Date().toISOString());
}

function startHeartbeat() {
  setInterval(() => {
    refreshHeartbeat().catch((error) => {
      console.error(`[${workerId}] heartbeat failed`, error);
    });
  }, heartbeatIntervalMs);
}

async function startWorker() {
  await registerWorker();
  startHeartbeat();
  console.log(`[${workerId}] Worker started`);

  while (true) {
    const result = await queue.dequeue();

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

      // Simulate processing time
      await sleep(3000);

      // Simulate random failures (40% chance)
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

      await redis.hincrby(metricsKey, "processed", 1);
      console.log(`[${workerId}] Completed Job ${jobId}`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";

      console.error(`[${workerId}] Job ${jobId} failed`, error);
      await redis.hincrby(metricsKey, "failed", 1);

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
        await redis.hincrby(metricsKey, "retried", 1);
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

        await redis.hincrby(metricsKey, "dead", 1);

        console.log(
          `[${workerId}] Job ${jobId} moved to DEAD (attempt ${retryRow.attempts})`
        );
      }
    }
  }
}

startWorker();
import { JobQueue } from "./job.queue";
import { db } from "../config/db";

const queue = new JobQueue();

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startWorker() {
  console.log("Worker started");

  while (true) {
    const result = await queue.dequeue();

    if (!result) continue;

    const jobId = Number(result[1]);

    try {
      console.log(`\nProcessing Job ${jobId}`);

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

      console.log(`Completed Job ${jobId}`);
    } catch (error) {
      console.error(`Job ${jobId} failed`, error);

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
        console.log(`Job ${jobId} retrying (attempt ${retryRow.attempts})`);
      } else {
        console.log(`Job ${jobId} moved to DEAD (attempt ${retryRow.attempts})`);
      }
    }
  }
}

startWorker();
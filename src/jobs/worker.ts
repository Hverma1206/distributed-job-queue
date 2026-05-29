import { JobQueue } from "./job.queue";
import { db } from "../config/db";

const queue = new JobQueue();

async function startWorker() {

  console.log("Worker started");

  while (true) {

    const result = await queue.dequeue();

    if (!result) continue;

    const jobId = Number(result[1]);

    console.log(`Processing Job ${jobId}`);

    await db.query(
      `
      UPDATE jobs
      SET status = 'PROCESSING',
          updated_at = NOW()
      WHERE id = $1
      `,
      [jobId]
    );

    // simulate work
    await new Promise((resolve) =>
      setTimeout(resolve, 3000)
    );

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
  }
}

startWorker();
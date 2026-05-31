import { db } from "../config/db";
import { JobQueue } from "./job.queue";

const queue = new JobQueue();

export class JobService {
  async createJob(type: string, payload: any) {
    const result = await db.query(
      `
      INSERT INTO jobs(type, payload)
      VALUES($1, $2)
      RETURNING *
      `,
      [type, payload]
    );

    const job = result.rows[0];

    await queue.enqueue(job.id);

    return job;
  }
}
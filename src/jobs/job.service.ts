import { db } from "../config/db";
import { JobQueue } from "./job.queue";
import { JobStatus } from "./types";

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

  async listJobs() {
    const result = await db.query(
      `
      SELECT id, type, payload, status, attempts, created_at, updated_at
      FROM jobs
      ORDER BY created_at DESC
      `
    );

    return result.rows;
  }

  async getJobById(jobId: number) {
    const result = await db.query(
      `
      SELECT id, type, payload, status, attempts, created_at, updated_at
      FROM jobs
      WHERE id = $1
      `,
      [jobId]
    );

    return result.rows[0];
  }

  async deleteJobById(jobId: number) {
    const result = await db.query(
      `
      DELETE FROM jobs
      WHERE id = $1
      RETURNING id, type, payload, status, attempts, created_at, updated_at
      `,
      [jobId]
    );

    return result.rows[0];
  }

  async listJobsByStatus(status: JobStatus) {
    const result = await db.query(
      `
      SELECT id, type, payload, status, attempts, created_at, updated_at
      FROM jobs
      WHERE status = $1
      ORDER BY created_at DESC
      `,
      [status]
    );

    return result.rows;
  }
}
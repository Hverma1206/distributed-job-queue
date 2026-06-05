import { db } from "../config/db";
import { JobQueue } from "./job.queue";

const queue = new JobQueue();

export class DeadJobService {
  async listDeadJobs() {
    const result = await db.query(
      `
      SELECT job_id, type, payload, attempts, reason, dead_at
      FROM dead_jobs
      ORDER BY dead_at DESC
      `
    );

    return result.rows;
  }

  async getDeadJobById(jobId: number) {
    const result = await db.query(
      `
      SELECT job_id, type, payload, attempts, reason, dead_at
      FROM dead_jobs
      WHERE job_id = $1
      `,
      [jobId]
    );

    return result.rows[0];
  }

  async retryDeadJob(jobId: number) {
    const client = await db.connect();

    try {
      await client.query("BEGIN");

      const deadCheck = await client.query(
        `SELECT job_id FROM dead_jobs WHERE job_id = $1`,
        [jobId]
      );

      if (deadCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return null;
      }

      const jobResult = await client.query(
        `
        UPDATE jobs
        SET status = 'PENDING', attempts = 0, updated_at = NOW()
        WHERE id = $1
        RETURNING id, type, payload, status, attempts, created_at, updated_at
        `,
        [jobId]
      );

      await client.query(`DELETE FROM dead_jobs WHERE job_id = $1`, [jobId]);

      await client.query("COMMIT");

      const job = jobResult.rows[0];
      await queue.enqueue(job.id);

      return job;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

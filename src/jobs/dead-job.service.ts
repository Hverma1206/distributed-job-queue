import { db } from "../config/db";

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
}

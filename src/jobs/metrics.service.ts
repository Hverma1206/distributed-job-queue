import { db } from "../config/db";
import { redis } from "../config/redis";
import { JOB_STATUSES, JobStatus } from "./types";

const JOB_QUEUE_KEY = "jobs";
const DEAD_QUEUE_KEY = "dead_jobs";

type StatusCounts = Record<JobStatus, number>;

export class MetricsService {
  async getMetrics() {
    const statusCounts: StatusCounts = JOB_STATUSES.reduce(
      (acc, status) => {
        acc[status] = 0;
        return acc;
      },
      {} as StatusCounts
    );

    const statusResult = await db.query(
      `
      SELECT status, COUNT(*)::int AS count
      FROM jobs
      GROUP BY status
      `
    );

    for (const row of statusResult.rows) {
      if (row.status in statusCounts) {
        statusCounts[row.status as JobStatus] = Number(row.count);
      }
    }

    const totalJobs = Object.values(statusCounts).reduce(
      (sum, value) => sum + value,
      0
    );

    const [queueSize, deadQueueSize] = await Promise.all([
      redis.llen(JOB_QUEUE_KEY),
      redis.llen(DEAD_QUEUE_KEY),
    ]);

    return {
      totalJobs,
      statusCounts,
      queues: {
        jobs: queueSize,
        dead_jobs: deadQueueSize,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}

export const JOB_STATUSES = [
	"PENDING",
	"PROCESSING",
	"COMPLETED",
	"FAILED",
	"RETRYING",
	"DEAD",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export function normalizeJobStatus(status: string): JobStatus | null {
	const normalized = status.trim().toUpperCase();

	if (JOB_STATUSES.includes(normalized as JobStatus)) {
		return normalized as JobStatus;
	}

	return null;
}

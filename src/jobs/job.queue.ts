import { redis } from "../config/redis"

const DEFAULT_QUEUE_KEY = "jobs"

export class JobQueue {
	private readonly queueKey: string

	constructor(queueKey: string = DEFAULT_QUEUE_KEY) {
		this.queueKey = queueKey
	}

	async enqueue(jobId: number): Promise<number> {
		return redis.rpush(this.queueKey, String(jobId))
	}

	async dequeue(timeoutSeconds = 0): Promise<[string, string] | null> {
		const result = await redis.blpop(this.queueKey, timeoutSeconds)

		if (!result) return null

		return [result[0], result[1]]
	}
}

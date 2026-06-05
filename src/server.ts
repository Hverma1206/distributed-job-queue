import "dotenv/config"
import express from "express"
import { redis } from "./config/redis"
import { db } from "./config/db"
import jobRoutes from "./jobs/job.controller";
import deadJobRoutes from "./jobs/dead-job.controller";
import { MetricsService } from "./jobs/metrics.service";
const app = express()
const metricsService = new MetricsService()

app.use((req, _res, next) => {
  console.log(`[request] ${req.method} ${req.url}`)
  next()
})

app.use("/jobs", jobRoutes)
app.use("/dead-jobs", deadJobRoutes)

app.get("/health", (_req, res) => {
  res.json({ status: "ok" })
})

app.get("/metrics", async (_, res) => {
  try {
    const metrics = await metricsService.getMetrics()
    res.json(metrics)
  } catch (error) {
    console.error(error)
    res.status(500).json({
      message: "Failed to fetch metrics",
    })
  }
})

app.get("/", async (_, res) => {

  // Redis test
  await redis.set("project", "queue-system")

  const redisValue = await redis.get("project")

  // Postgres test
  const result = await db.query("SELECT NOW()")

  res.json({
    redis: redisValue,
    postgres: result.rows[0]
  })
})

app.use((req, res) => {
  res.status(404).json({ message: "Not found" })
})

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error)
  res.status(500).json({ message: "Internal server error" })
})

app.listen(3000, () => {
  console.log("Server running on port 3000")
})
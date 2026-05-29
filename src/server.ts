import express from "express"
import { redis } from "./config/redis"
import { db } from "./config/db"

const app = express()

app.use(express.json())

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

app.listen(3000, () => {
  console.log("Server running on port 3000")
})
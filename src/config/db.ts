import { Pool } from "pg"

export const db = new Pool({
  user: process.env.DB_USER ?? "himanshuverma",
  host: process.env.DB_HOST ?? "localhost",
  database: process.env.DB_NAME ?? "queue_system",
  password: process.env.DB_PASSWORD ?? "",
  port: Number(process.env.DB_PORT ?? 5432),
})
import { Pool } from "pg"

export const db = new Pool({
  user: "himanshuverma",
  host: "localhost",
  database: "queue_system",
  password: "",
  port: 5432,
})
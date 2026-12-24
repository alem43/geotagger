import {db} from "./db.js";
import {sql} from "drizzle-orm";

export async function ensureSchema() {
  await db.run(sql`CREATE TABLE IF NOT EXISTS password_resets (
    token_hash text PRIMARY KEY NOT NULL,
    user_id text NOT NULL REFERENCES users(id) ON DELETE cascade,
    created_at integer NOT NULL
  )`);
}

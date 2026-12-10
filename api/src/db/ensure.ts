import {db} from "./db.js";
import {sql} from "drizzle-orm";

/**
 * Creates tables added after the production database was set up, so a deploy
 * works without a manual migration step. Matches drizzle/0006_*.sql.
 */
export async function ensureSchema() {
  await db.run(sql`CREATE TABLE IF NOT EXISTS password_resets (
    token_hash text PRIMARY KEY NOT NULL,
    user_id text NOT NULL REFERENCES users(id) ON DELETE cascade,
    created_at integer NOT NULL
  )`);
}

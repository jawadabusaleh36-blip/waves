import "server-only";
import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import type { ContentStorage, SettingsStorage } from "./storage";

let pool: Pool | undefined;

function db() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required for PostgreSQL storage.");
  pool ??= new Pool({ connectionString, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
  return pool;
}

async function transaction<T>(lock: number, work: (client: PoolClient) => Promise<T>) {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(834213, $1)", [lock]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function readContent(client: Pool | PoolClient) {
  const { rows } = await client.query("SELECT document FROM waves_content WHERE id = 1");
  return rows[0]?.document ?? null;
}

async function readSettings(client: Pool | PoolClient, key: string) {
  const { rows } = await client.query("SELECT document FROM waves_settings WHERE key = $1", [key]);
  return rows[0]?.document ?? null;
}

export const postgresContentStorage: ContentStorage = {
  read: () => readContent(db()),

  async mutate(change) {
    return transaction(1, async (client) => {
      const { content, result } = change(await readContent(client));
      if (content) {
        const { rows } = await client.query(
          `INSERT INTO waves_content (id, document) VALUES (1, $1)
           ON CONFLICT (id) DO UPDATE SET document = EXCLUDED.document, modified_at = clock_timestamp()
           RETURNING modified_at`,
          [JSON.stringify(content)],
        );
        await client.query("INSERT INTO waves_revisions VALUES ($1, $2, $3)", [
          randomUUID(), JSON.stringify(content), rows[0].modified_at,
        ]);
        await client.query(
          `DELETE FROM waves_revisions WHERE id IN
           (SELECT id FROM waves_revisions ORDER BY saved_at DESC, id DESC OFFSET 30)`,
        );
      }
      return result;
    });
  },

  async stat() {
    const { rows } = await db().query(
      "SELECT octet_length(document::text) AS size, modified_at AS modified FROM waves_content WHERE id = 1",
    );
    return rows[0] ?? null;
  },

  async history() {
    const { rows } = await db().query(
      'SELECT saved_at AS "savedAt", document::text AS json FROM waves_revisions ORDER BY saved_at DESC, id DESC',
    );
    return rows;
  },
};

export const postgresSettingsStorage: SettingsStorage = {
  read: (key) => readSettings(db(), key),

  async mutate(key, change) {
    return transaction(2, async (client) => {
      const { document, result } = change(await readSettings(client, key));
      await client.query(
        `INSERT INTO waves_settings VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET document = EXCLUDED.document`,
        [key, JSON.stringify(document)],
      );
      return result;
    });
  },
};

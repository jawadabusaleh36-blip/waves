import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { siteContentSchema } from "../src/lib/content/schema.ts";
import { authSettingsSchema } from "../src/lib/auth/schema.ts";

const action = process.argv[2];
const database = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;
const storage = path.resolve(process.argv[3] || process.env.CONTENT_DIR || "storage");

async function optionalRead(work, fallback) {
  try {
    return await work();
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function migrate(client) {
  await client.query("SELECT pg_advisory_xact_lock(834213, 0)");
  await client.query("CREATE TABLE IF NOT EXISTS waves_migrations (name text PRIMARY KEY)");
  const directory = new URL("../db/migrations/", import.meta.url);
  const names = (await readdir(directory)).filter((name) => /^\d+_.*\.sql$/.test(name)).sort();
  for (const name of names) {
    const { rowCount } = await client.query(
      "INSERT INTO waves_migrations VALUES ($1) ON CONFLICT DO NOTHING", [name],
    );
    if (rowCount) await client.query(await readFile(new URL(name, directory), "utf8"));
  }
}

async function importStorage(client) {
  const root = path.join(storage, "site-content.json");
  const auth = path.join(storage, "settings", "admin-auth.json");
  const history = path.join(storage, "history");
  const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
  const current = await optionalRead(async () => ({
    document: siteContentSchema.parse(await readJson(root)),
    modified: (await stat(root)).mtime,
  }), null);
  const settings = await optionalRead(async () => authSettingsSchema.parse(await readJson(auth)), null);
  const names = await optionalRead(() => readdir(history), []);
  const revisions = [];
  for (const name of names.filter((entry) => entry.endsWith(".json"))) {
    const file = path.join(history, name);
    const stamp = /^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3}Z)\.json$/.exec(name);
    const date = stamp ? new Date(`${stamp[1]}:${stamp[2]}:${stamp[3]}.${stamp[4]}`) : null;
    const savedAt = date && Number.isFinite(date.getTime()) ? date : (await stat(file)).mtime;
    const json = JSON.stringify(siteContentSchema.parse(await readJson(file)));
    const id = "legacy:" + createHash("sha256").update(name).update("\0").update(json).digest("hex");
    revisions.push({ id, json, savedAt });
  }
  if (!current && !settings && !revisions.length) throw new Error("No source records");

  await client.query("SELECT pg_advisory_xact_lock(834213, 1)");
  await client.query("SELECT pg_advisory_xact_lock(834213, 2)");
  if (current) {
    await client.query(
      "INSERT INTO waves_content VALUES (1, $1, $2) ON CONFLICT DO NOTHING",
      [JSON.stringify(current.document), current.modified],
    );
  }
  if (settings) {
    await client.query(
      "INSERT INTO waves_settings VALUES ('admin-auth', $1) ON CONFLICT DO NOTHING",
      [JSON.stringify(settings)],
    );
  }
  for (const { id, json, savedAt } of revisions) {
    const added = await client.query("INSERT INTO waves_imports VALUES ($1) ON CONFLICT DO NOTHING", [id]);
    if (added.rowCount) await client.query("INSERT INTO waves_revisions VALUES ($1, $2, $3)", [id, json, savedAt]);
  }
  await client.query(
    `DELETE FROM waves_revisions WHERE id IN
     (SELECT id FROM waves_revisions ORDER BY saved_at DESC, id DESC OFFSET 30)`,
  );
}

if (!database || !["migrate", "import"].includes(action)) {
  console.error("Set DATABASE_URL or DATABASE_MIGRATION_URL and select migrate or import.");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionString: database, max: 1, connectionTimeoutMillis: 10000 });
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await (action === "migrate" ? migrate(client) : importStorage(client));
    await client.query("COMMIT");
    console.log(action === "migrate" ? "Database migrations are up to date." : "Legacy import complete.");
  } catch {
    if (client) await client.query("ROLLBACK").catch(() => undefined);
    console.error(`Database ${action} failed. Check connectivity, permissions, migrations, and source JSON schema.`);
    process.exitCode = 1;
  } finally {
    client?.release();
    await pool.end();
  }
}

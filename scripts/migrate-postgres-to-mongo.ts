/**
 * One-time migration scaffold: Postgres (Supabase) -> Mongo (Payload Local API)
 *
 * How to run:
 *  1) Ensure env vars are set (POSTGRES_URL, MONGODB_URI, PAYLOAD_SECRET)
 *  2) pnpm tsx scripts/migrate-postgres-to-mongo.ts
 *
 * Notes:
 *  - This script is a scaffold that verifies connectivity to both databases and
 *    prints basic counts. Extend the "TODO" sections to migrate your documents
 *    in the correct order (e.g., categories -> posts -> media -> users).
 *  - Keep your app configured with mongooseAdapter; we use Payload Local API to write.
 */

import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import payload from 'payload'
import { Client } from 'pg'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

function requireEnv(key: string): string {
  const value = process.env[key]
  if (!value) {
    throw new Error(`Missing required env var: ${key}`)
  }
  return value
}

async function main(): Promise<void> {
  const POSTGRES_URL = requireEnv('POSTGRES_URL')
  const PAYLOAD_SECRET = requireEnv('PAYLOAD_SECRET')
  const MONGODB_URI = requireEnv('MONGODB_URI')

  // 1) Verify Postgres connectivity
  console.log('Connecting to Postgres…')
  const pg = new Client({
    connectionString: POSTGRES_URL,
    ssl: { rejectUnauthorized: false }, // Supabase-compatible default
  })
  await pg.connect()
  console.log('Postgres connected.')

  // 2) Init Payload (Mongo via mongooseAdapter from your payload.config.ts)
  console.log('Initializing Payload…')
  process.env.PAYLOAD_CONFIG_PATH = path.resolve(dirname, '../src/payload.config.ts')
  // Make sure the Mongo URI is visible to the config
  process.env.MONGODB_URI = MONGODB_URI
  await payload.init({
    secret: PAYLOAD_SECRET,
  })
  console.log('Payload initialized (Mongo connected).')

  // 3) Basic source counts (adjust table names if yours differ)
  const tables = ['categories', 'posts', 'media', 'users', 'pages']
  for (const table of tables) {
    try {
      const res = await pg.query(`select count(*)::int as count from ${table}`)
      console.log(`Postgres "${table}": ${res.rows?.[0]?.count ?? 0}`)
    } catch {
      console.log(`Postgres "${table}": (not found)`)
    }
  }

  // 4) Basic target counts via Payload Local API
  //    We only check existence; extend to count via queries if needed.
  try {
    const posts = await payload.find({
      collection: 'posts',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      pagination: false,
    })
    console.log(`Mongo "posts": ${posts.totalDocs} (showing up to 1)`)
  } catch (err) {
    console.log('Mongo "posts": error querying (collection may not exist yet)', err)
  }

  // TODO: Implement actual migration steps.
  // Example (pseudo):
  //  - const { rows: categories } = await pg.query('select * from categories order by id asc');
  //  - for (const row of categories) {
  //      await payload.create({ collection: 'categories', data: { ...mapFields(row) }, overrideAccess: true });
  //    }
  //  - Repeat for media (consider re-upload strategy), posts (map category relations), users, pages, etc.

  await pg.end()
  console.log('Done. (No data migrated yet—scaffold only)')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

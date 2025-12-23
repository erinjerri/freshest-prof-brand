// @ts-nocheck
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import payload from 'payload'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { Readable } from 'node:stream'

import payloadConfig from '../src/payload.config'
import payloadPostgresConfig from '../src/payload.postgres.config'

const tempMediaDir = path.resolve(os.tmpdir(), 'payload-migration-downloads')

function requireEnv(key: string): string {
  const value = process.env[key]
  if (!value) throw new Error(`Missing required env var: ${key}`)
  return value
}

async function downloadRemoteMedia(filename: string) {
  await fs.mkdir(tempMediaDir, { recursive: true })
  const s3 = new S3Client({
    endpoint: requireEnv('S3_ENDPOINT'),
    region: 'us-east-1',
    forcePathStyle: true,
    credentials: {
      accessKeyId: requireEnv('S3_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('S3_SECRET_ACCESS_KEY'),
    },
  })
  const destPath = path.join(tempMediaDir, filename)
  try {
    const response = await s3.send(
      new GetObjectCommand({ Bucket: requireEnv('S3_BUCKET'), Key: filename }),
    )
    const stream = response.Body as Readable
    const chunks: Uint8Array[] = []
    for await (const chunk of stream) chunks.push(chunk)
    await fs.writeFile(destPath, Buffer.concat(chunks))
    return destPath
  } catch {
    return null
  }
}

async function findDocs(collection: string) {
  return payload.find({
    collection: collection as any,
    limit: 0,
  } as Parameters<typeof payload.find>[0])
}

async function main() {
  console.log('--- Phase 1: Exporting from Postgres ---')
  const exported = await payload
    .init({ secret: requireEnv('PAYLOAD_SECRET'), config: payloadPostgresConfig })
    .then(async () => {
      const data = {
        categories: (await findDocs('categories')).docs,
        media: (await findDocs('media')).docs,
        pages: (await findDocs('pages')).docs,
        posts: (await findDocs('posts')).docs,
        users: (await findDocs('users')).docs,
      }
      await payload.destroy()
      return data
    })

  console.log('--- Phase 2: Importing into MongoDB (DIRECT DB MODE) ---')
  const py = await payload.init({ secret: requireEnv('PAYLOAD_SECRET'), config: payloadConfig })

  // Get direct access to Mongo collections to bypass all hooks/validation
  const postColl = py.db.collections['posts']
  const pageColl = py.db.collections['pages']
  const catColl = py.db.collections['categories']
  const userColl = py.db.collections['users']

  // 1. MIGRATE USERS (Fixes your login issue)
  console.log('Migrating Users...')
  for (const u of exported.users) {
    try {
      const { id, ...userData } = u as any
      await userColl.insertOne({ ...userData, createdAt: new Date(), updatedAt: new Date() })
      console.log(`✓ User: ${u.email}`)
    } catch (e) {
      console.log(`! User ${u.email} already exists or failed`)
    }
  }

  // 2. MIGRATE MEDIA (Needs standard .create to handle S3 uploads)
  console.log('Migrating Media...')
  for (const m of exported.media) {
    const filename = m.filename
    const file = filename ? await downloadRemoteMedia(filename) : null
    if (file) {
      try {
        await py.create({
          collection: 'media',
          filePath: file,
          data: { alt: m.alt || '' },
          overrideAccess: true,
        })
        console.log(`✓ Media: ${m.filename}`)
      } catch {
        /* skip if exists */
      }
    }
  }

  // 3. MIGRATE CATEGORIES
  console.log('Migrating Categories...')
  for (const c of exported.categories) {
    try {
      await catColl.insertOne({
        title: c.title,
        slug: c.slug,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    } catch {
      /* skip */
    }
  }

  // 4. MIGRATE POSTS
  console.log('Migrating Posts...')
  for (const p of exported.posts) {
    if (!p.title || !p.slug) continue
    try {
      await postColl.insertOne({
        title: p.title,
        slug: p.slug,
        content: p.content || {},
        publishedAt: p.publishedAt || new Date(),
        _status: 'published', // Force published so they show up
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      console.log(`✓ Post: ${p.title}`)
    } catch (e) {
      console.warn(`✕ Post Failed: ${p.title}`)
    }
  }

  // 5. MIGRATE PAGES
  console.log('Migrating Pages...')
  for (const pg of exported.pages) {
    try {
      await pageColl.insertOne({
        title: pg.title,
        slug: pg.slug,
        layout: pg.layout || [],
        _status: 'published', // Force published
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      console.log(`✓ Page: ${pg.slug}`)
    } catch (e) {
      console.warn(`✕ Page Failed: ${pg.slug}`)
    }
  }

  console.log('--- MIGRATION COMPLETE ---')
  process.exit(0)
}

main().catch(console.error)

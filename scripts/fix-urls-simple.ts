// CRITICAL: Load .env BEFORE importing payload config
import { config as loadEnv } from 'dotenv'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const envPath = path.resolve(__dirname, '../.env')

console.log('Loading .env from:', envPath)
const result = loadEnv({ path: envPath })

if (result.error) {
  console.error('Failed to load .env:', result.error)
  process.exit(1)
}

console.log('✓ PAYLOAD_SECRET:', !!process.env.PAYLOAD_SECRET)
console.log('✓ S3_BUCKET:', process.env.S3_BUCKET || 'MISSING')
console.log('✓ SUPABASE_PROJECT_ID:', process.env.SUPABASE_PROJECT_ID || 'MISSING')
console.log('')

// NOW import payload config (after env is loaded)
const { getPayload } = await import('payload')
const configModule = await import('../src/payload.config')
const config = configModule.default

type MediaDoc = { id: string; filename?: string; url?: string }

async function fixUrls() {
  const bucket = process.env.S3_BUCKET
  const projectId = process.env.SUPABASE_PROJECT_ID

  if (!bucket || !projectId) {
    console.error('❌ Missing S3_BUCKET or SUPABASE_PROJECT_ID')
    process.exit(1)
  }

  console.log(`🔧 Fixing URLs for bucket: ${bucket}\n`)

  const payload = await getPayload({ config })
  const media = await payload.find({
    collection: 'media',
    limit: 1000,
    pagination: false,
  })

  console.log(`Found ${media.totalDocs} media items\n`)

  let updated = 0
  for (const item of media.docs) {
    const m = item as MediaDoc
    const newUrl = `https://${projectId}.supabase.co/storage/v1/object/public/${bucket}/media/${m.filename}`

    if (m.url !== newUrl) {
      await payload.update({
        collection: 'media',
        id: m.id,
        data: { url: newUrl },
      })
      console.log(`✅ ${m.filename}`)
      updated++
    }
  }

  console.log(`\n🎉 Updated ${updated} media URLs!`)
  process.exit(0)
}

fixUrls().catch((err) => {
  console.error('❌ Error:', err)
  process.exit(1)
})

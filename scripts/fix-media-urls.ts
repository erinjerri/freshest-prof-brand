import dotenv from 'dotenv'
import path from 'path'
import { getPayload } from 'payload'
import config from '../src/payload.config'

// Load .env from project root
dotenv.config({ path: path.resolve(process.cwd(), '.env') })

async function fixMediaUrls() {
  console.log('🔧 Fixing media URLs to point to Supabase...\n')

  // Debug: Show what env vars are loaded
  console.log('Debug - Environment variables:')
  console.log('  S3_BUCKET:', process.env.S3_BUCKET || '❌ NOT SET')
  console.log('  SUPABASE_PROJECT_ID:', process.env.SUPABASE_PROJECT_ID || '❌ NOT SET')
  console.log('  PAYLOAD_SECRET:', process.env.PAYLOAD_SECRET ? '✓ Set' : '❌ NOT SET')
  console.log('')

  const bucket = process.env.S3_BUCKET
  const projectId = process.env.SUPABASE_PROJECT_ID

  if (!bucket || !projectId) {
    console.error('❌ Missing S3_BUCKET or SUPABASE_PROJECT_ID in .env')
    process.exit(1)
  }

  console.log(`Bucket: ${bucket}`)
  console.log(`Project: ${projectId}\n`)

  try {
    const payload = await getPayload({ config })
    console.log('✓ Connected to MongoDB\n')

    const allMedia = await payload.find({
      collection: 'media',
      limit: 1000,
      pagination: false,
    })

    console.log(`Found ${allMedia.totalDocs} media items\n`)

    let updated = 0

    type MediaItem = { id: string; filename?: string; url?: string }
    for (const item of allMedia.docs) {
      const mediaItem = item as MediaItem
      const correctUrl = `https://${projectId}.supabase.co/storage/v1/object/public/${bucket}/media/${mediaItem.filename}`

      if (mediaItem.url !== correctUrl) {
        await payload.update({
          collection: 'media',
          id: mediaItem.id,
          data: { url: correctUrl },
        })
        console.log(`✅ ${mediaItem.filename}`)
        updated++
      }
    }

    console.log(`\n🎉 Updated ${updated} media URLs!`)
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error'
    console.error('❌ Error:', message)
  }

  process.exit(0)
}

fixMediaUrls()

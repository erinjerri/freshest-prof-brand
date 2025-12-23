// Load .env BEFORE importing payload config
import { config as loadEnv } from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
loadEnv({ path: path.resolve(__dirname, '../.env') })

// NOW import payload
const { getPayload } = await import('payload')
const configModule = await import('@payload-config')
const config = configModule.default

async function diagnose() {
  console.log('🔍 Running diagnostics...\n')

  try {
    const payload = await getPayload({ config })
    console.log('✓ Connected to MongoDB\n')

    const media = await payload.find({ 
      collection: 'media', 
      limit: 10,
      pagination: false 
    })
    
    console.log(`Media: ${media.totalDocs} total\n`)
    console.log('--- Sample Media URLs ---')
    
    media.docs.forEach((item: any, i: number) => {
      console.log(`${i + 1}. ${item.filename}`)
      console.log(`   ${item.url || '❌ NO URL'}\n`)
    })

    console.log('✅ Done!')
  } catch (error: any) {
    console.error('❌ Error:', error.message)
  }
  process.exit(0)
}

diagnose()

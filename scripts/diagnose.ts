import dotenv from 'dotenv'
import { getPayload } from 'payload'
import config from '@payload-config'

dotenv.config()

async function diagnose() {
  console.log('🔍 Running diagnostics...\n')

  // Check environment variables
  console.log('--- Environment Variables ---')
  console.log('MONGODB_URI:', process.env.MONGODB_URI ? '✓ Set' : '✗ Missing')
  console.log('DATABASE_URI:', process.env.DATABASE_URI ? '✓ Set' : '✗ Missing')
  console.log('POSTGRES_URL:', process.env.POSTGRES_URL ? '✓ Set' : '✗ Missing')
  console.log('S3_BUCKET:', process.env.S3_BUCKET || '✗ Missing')
  console.log('S3_ENDPOINT:', process.env.S3_ENDPOINT || '✗ Missing')
  console.log('S3_ACCESS_KEY_ID:', process.env.S3_ACCESS_KEY_ID ? '✓ Set' : '✗ Missing')
  console.log('S3_SECRET_ACCESS_KEY:', process.env.S3_SECRET_ACCESS_KEY ? '✓ Set' : '✗ Missing')
  console.log('NEXT_PUBLIC_SUPABASE_URL:', process.env.NEXT_PUBLIC_SUPABASE_URL || '✗ Missing')
  console.log('SUPABASE_PROJECT_ID:', process.env.SUPABASE_PROJECT_ID || '✗ Missing')

  try {
    // Test MongoDB connection
    console.log('\n--- MongoDB Connection ---')
    const payload = await getPayload({ config })
    console.log('✓ Connected to MongoDB successfully')

    // Check collections
    console.log('\n--- Collections Status ---')
    
    const users = await payload.find({ 
      collection: 'users', 
      limit: 1,
      pagination: false 
    })
    console.log(`Users: ${users.totalDocs} total`)

    const media = await payload.find({ 
      collection: 'media', 
      limit: 10,
      pagination: false 
    })
    console.log(`Media: ${media.totalDocs} total`)
    
    if (media.docs.length > 0) {
      console.log('\n--- Sample Media Items ---')
      media.docs.forEach((item: any, index: number) => {
        console.log(`\n${index + 1}. ${item.filename}`)
        console.log(`   ID: ${item.id}`)
        console.log(`   URL: ${item.url || '❌ NO URL'}`)
        console.log(`   Size: ${item.width}x${item.height}`)
        console.log(`   Mime: ${item.mimeType}`)
        console.log(`   Filesize: ${item.filesize} bytes`)
      })
    } else {
      console.log('\n⚠️  No media items found in database!')
    }

    const posts = await payload.find({ 
      collection: 'posts', 
      limit: 1,
      pagination: false 
    })
    console.log(`\nPosts: ${posts.totalDocs} total`)

    const pages = await payload.find({ 
      collection: 'pages', 
      limit: 1,
      pagination: false 
    })
    console.log(`Pages: ${pages.totalDocs} total`)

    // Try to find a post with an image
    if (posts.totalDocs > 0) {
      console.log('\n--- Sample Post ---')
      const samplePost = await payload.find({
        collection: 'posts',
        limit: 1,
        depth: 2,
        pagination: false
      })
      const post = samplePost.docs[0] as any
      console.log(`Title: ${post.title}`)
      console.log(`Hero Image: ${post.heroImage ? 'Has image' : 'No image'}`)
      if (post.heroImage && typeof post.heroImage === 'object') {
        console.log(`  - Filename: ${post.heroImage.filename}`)
        console.log(`  - URL: ${post.heroImage.url || '❌ NO URL'}`)
      }
    }

    console.log('\n✅ Diagnostics complete!')

  } catch (error: any) {
    console.error('\n❌ Error during diagnostics:', error.message)
    console.error(error)
  }

  process.exit(0)
}

diagnose()
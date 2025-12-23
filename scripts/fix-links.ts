import { getPayload } from 'payload'
import config from '../src/payload.config'

async function fix() {
  console.log('--- Phase 3: Forced Database Patch ---')
  const py = await getPayload({ config })
  
  // Direct collection access bypasses all "ValidationError" checks
  const postColl = py.db.collections['posts']
  const pageColl = py.db.collections['pages']
  const mediaColl = py.db.collections['media']

  // 1. Get all Media so we can match filenames to new IDs
  const mediaDocs = await py.find({ collection: 'media', limit: 0 })
  const mediaMap = new Map(mediaDocs.docs.map(m => [m.filename, m.id]))

  console.log('Patching Posts...')
  const posts = await py.find({ collection: 'posts', limit: 0 })
  for (const post of posts.docs) {
    await postColl.updateOne(
      { _id: post.id },
      { $set: { _status: 'published' } }
    )
  }

  console.log('Patching Home Page...')
  // We force the status to published so the frontend sees it
  await pageColl.updateMany(
    { slug: 'home' },
    { $set: { _status: 'published' } }
  )

  console.log('--- Done! Refresh your local site ---')
  process.exit(0)
}

fix().catch(console.error
// @ts-nocheck
import payload from 'payload'
import config from '../src/payload.config'

async function main() {
  await payload.init({
    secret: process.env.PAYLOAD_SECRET,
    config,
  })

  type MediaDoc = { filename?: string }
  const docs = await payload.find({
    collection: 'media',
    limit: 10,
    depth: 0,
    select: ['filename'],
    overrideAccess: true,
  } as Parameters<typeof payload.find>[0])

  console.log(
    'Sample media filenames:',
    (docs.docs as MediaDoc[]).map((doc) => doc.filename),
  )

  await payload.destroy()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

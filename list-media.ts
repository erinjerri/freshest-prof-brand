import payload from 'payload'
import config from './src/payload.config'

async function main() {
  await payload.init({ secret: process.env.PAYLOAD_SECRET, config })
  const docs = await payload.find({
    collection: 'media',
    limit: 5,
    depth: 0,
    select: ['filename'],
  })
  console.log(docs.docs.map((doc) => doc.filename))
  await payload.destroy()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

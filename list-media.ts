import { getPayload } from 'payload'
import config from './src/payload.config'

async function main() {
  const payload = await getPayload({ config })
  const docs = await payload.find({
    collection: 'media',
    limit: 5,
    depth: 0,
    select: { filename: true },
  })
  console.log(docs.docs.map((doc) => doc.filename))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

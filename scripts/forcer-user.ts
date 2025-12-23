import { getPayload } from 'payload'
import config from '../src/payload.config'

async function run() {
  const payload = await getPayload({ config })

  console.log('Attempting to create user...')

  try {
    await payload.create({
      collection: 'users',
      data: {
        email: 'your-email@example.com', // CHANGE THIS
        password: 'your-password-here', // CHANGE THIS
      },
    })
    console.log('✅ User created successfully! You can now log in.')
  } catch (err) {
    console.error('❌ Failed to create user. They might already exist:', err.message)
  }

  process.exit(0)
}

run()

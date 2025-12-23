// payload.config.ts
import { s3Storage } from '@payloadcms/storage-s3'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import sharp from 'sharp'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { plugins } from './plugins'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/* -------------------------------------------------------------------------- */
/*  Environment helpers                                                       */
/* -------------------------------------------------------------------------- */
const env = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is required but not set`)
  }
  return value
}

/* -------------------------------------------------------------------------- */
/*  Server URL                                                                */
/* -------------------------------------------------------------------------- */
const serverURL =
  process.env.PAYLOAD_PUBLIC_SERVER_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
  getServerSideURL() ||
  'http://localhost:3000'

/* -------------------------------------------------------------------------- */
/*  Development origins (CORS / CSRF)                                         */
/* -------------------------------------------------------------------------- */
const devPorts = [3000, 3001, 3002, 3003, 3004, 3005] as const
const devOrigins = devPorts.flatMap((p) => [`http://localhost:${p}`, `http://127.0.0.1:${p}`])

const allowedOrigins = [
  serverURL,
  ...(process.env.NODE_ENV === 'development' ? devOrigins : []),
].filter((u): u is string => Boolean(u))

/* -------------------------------------------------------------------------- */
/*  S3 storage (Supabase-compatible)                                          */
/* -------------------------------------------------------------------------- */
const getStorageConfig = (): ReturnType<typeof s3Storage> | null => {
  if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID) {
    console.warn('⚠️  S3 storage not configured - using local storage')
    return null
  }

  // Extract Supabase project ID from various sources
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const projectId =
    process.env.SUPABASE_PROJECT_ID ||
    supabaseUrl?.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1] ||
    process.env.S3_ENDPOINT?.match(/([a-zA-Z0-9]+)\.supabase/)?.[1]

  const isSupabase = Boolean(
    process.env.S3_ENDPOINT?.includes('supabase') || 
    supabaseUrl?.includes('supabase')
  )

  console.log('📦 Storage Configuration:')
  console.log(`   Bucket: ${process.env.S3_BUCKET}`)
  console.log(`   Endpoint: ${process.env.S3_ENDPOINT || 'default'}`)
  console.log(`   Supabase: ${isSupabase}`)
  console.log(`   Project ID: ${projectId || 'not detected'}`)

  return s3Storage({
    collections: {
      [Media.slug]: {
        prefix: 'media',
        generateURL: ({ filename }) => {
          // Supabase Storage URL generation
          if (isSupabase && projectId) {
            const bucket = process.env.S3_BUCKET
            const url = `https://${projectId}.supabase.co/storage/v1/object/public/${bucket}/media/${filename}`
            console.log(`   Generated URL: ${url}`)
            return url
          }

          // Generic S3 URL
          const baseUrl =
            process.env.S3_PUBLIC_URL ||
            process.env.S3_ENDPOINT?.replace('/s3', '') ||
            `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION || 'us-west-1'}.amazonaws.com`

          return `${baseUrl}/media/${filename}`
        },
      },
    },
    bucket: process.env.S3_BUCKET,
    config: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || 'us-west-1',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      },
      forcePathStyle: true, // Required for Supabase
    },
  })
}

/* -------------------------------------------------------------------------- */
/*  MongoDB URI (read lazily; validate only if present)                       */
/* -------------------------------------------------------------------------- */
const mongoURI = process.env.MONGODB_URI || process.env.DATABASE_URI
if (mongoURI && !mongoURI.startsWith('mongodb://') && !mongoURI.startsWith('mongodb+srv://')) {
  throw new Error(
    'MONGODB_URI must start with "mongodb://" or "mongodb+srv://". ' +
      `Current value: "${mongoURI}"`,
  )
}

/* -------------------------------------------------------------------------- */
/*  Payload config                                                            */
/* -------------------------------------------------------------------------- */
export default buildConfig({
  serverURL,

  admin: {
    components: {
      beforeLogin: ['@/components/BeforeLogin'],
      beforeDashboard: ['@/components/BeforeDashboard'],
    },
    importMap: { baseDir: path.resolve(dirname) },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },

  editor: defaultLexical,

  db: mongooseAdapter({
    url: mongoURI || '',
  }),

  collections: [Pages, Posts, Media, Categories, Users],

  globals: [Header, Footer],

  cors: allowedOrigins,
  csrf: allowedOrigins,

  plugins: [...plugins, getStorageConfig()].filter(Boolean),

  secret: env('PAYLOAD_SECRET'),

  sharp,

  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },

  jobs: {
    access: {
      run: ({ req }) => {
        if (req.user) return true
        const authHeader = req.headers.get('authorization')
        const cronSecret = process.env.CRON_SECRET
        if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true
        return false
      },
    },
    tasks: [],
  },

  ...(process.env.NODE_ENV === 'production' && {
    rateLimit: {
      window: 15 * 60 * 1000,
      max: 1000,
      standardHeaders: true,
      legacyHeaders: false,
    },
  }),

  /* ---------------------------------------------------------------------- */
  /*  onInit – detailed startup diagnostics                                 */
  /* ---------------------------------------------------------------------- */
  onInit: async (payload) => {
    const start = Date.now()

    payload.logger.info(`[payload] Environment: ${process.env.NODE_ENV ?? 'unknown'}`)
    payload.logger.info(`[payload] Vercel Env: ${process.env.VERCEL_ENV ?? 'local'}`)
    payload.logger.info(`[payload] Server URL: ${serverURL}`)
    if (mongoURI) {
      payload.logger.info(
        `[payload] MongoDB URI: ${mongoURI.replace(/:[^:@]+@/, ':***@')} (scheme OK)`,
      )
    } else {
      payload.logger.error('[payload] MONGODB_URI is not set. Please define it in your env.')
      throw new Error('MONGODB_URI is required but not set')
    }

    // Test DB connectivity
    try {
      const test = await payload.find({
        collection: 'pages',
        limit: 1,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      })
      const elapsed = Date.now() - start
      payload.logger.info(`[payload] DB OK – ${elapsed}ms – ${test.totalDocs} page(s) found`)
    } catch (err) {
      payload.logger.error('[payload] DB connection failed', err)
      if (process.env.NODE_ENV === 'production') {
        throw new Error(`Database connection failed: ${String(err)}`)
      }
    }

    // Storage info with detailed diagnostics
    if (process.env.S3_BUCKET) {
      payload.logger.info(`[payload] Storage: S3/Supabase (bucket: ${process.env.S3_BUCKET})`)
      payload.logger.info(`[payload] Endpoint: ${process.env.S3_ENDPOINT || 'default'}`)
      
      // Check if we can query media
      try {
        const mediaCheck = await payload.find({
          collection: 'media',
          limit: 3,
          depth: 0,
          overrideAccess: true,
        })
        payload.logger.info(`[payload] Media items: ${mediaCheck.totalDocs} found`)
        if (mediaCheck.docs.length > 0) {
          const sample = mediaCheck.docs[0] as any
          payload.logger.info(`[payload] Sample media URL: ${sample.url || 'NO URL'}`)
        }
      } catch (err) {
        payload.logger.warn('[payload] Could not query media collection', err)
      }
    } else {
      payload.logger.info('[payload] Storage: Local filesystem')
    }
  },
})
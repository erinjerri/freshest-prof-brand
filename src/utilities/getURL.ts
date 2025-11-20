// utilities/getURL.ts

const normalizeOrigin = (value: string | undefined | null): string | null => {
  if (!value) return null
  const trimmed = value.trim().replace(/\/+$/, '') // drop trailing slashes
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  // If user provided bare domain like "example.com", assume https
  return `https://${trimmed}`
}

export const getServerSideURL = (): string => {
  // In production, prefer explicit public server URL
  const envURL = normalizeOrigin(process.env.NEXT_PUBLIC_SERVER_URL)
  if (envURL) {
    return envURL
  }

  // In development, default to localhost
  if (process.env.NODE_ENV === 'development') {
    const port = process.env.PORT || '3000'
    return `http://localhost:${port}`
  }

  // Fallback for Vercel deployment
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  // Last resort fallback
  return 'http://localhost:3000'
}

// Alternative client-side URL getter
export const getClientSideURL = (): string => {
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  return getServerSideURL()
}

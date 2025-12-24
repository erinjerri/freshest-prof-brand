'use client'

import Link from 'next/link'
import { useEffect } from 'react'

type GlobalErrorProps = {
  error: Error
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-xs uppercase tracking-[0.4em] text-slate-400">Something went wrong</p>
      <h1 className="text-3xl font-semibold text-slate-900">We hit a snag</h1>
      <p className="max-w-md text-base text-slate-600">
        This might be temporary. You can reload the page or go back home while we try to recover.
      </p>
      <p className="max-w-md rounded-md bg-slate-50 px-4 py-2 text-sm text-slate-500">
        {error.message || 'Unknown error'}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-full bg-slate-900 px-6 py-2 text-white transition hover:bg-slate-700"
          onClick={() => reset()}
        >
          Reload
        </button>
        <Link
          href="/"
          className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-slate-900"
        >
          Back to home
        </Link>
      </div>
    </div>
  )
}

export default function LoadingPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-2 px-4 text-center">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
      <p className="text-sm uppercase tracking-[0.4em] text-slate-400">Loading</p>
    </div>
  )
}

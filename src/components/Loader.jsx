function Loader({ label = 'Loading…' }) {
  return (
    <div className="w-full flex items-center justify-center py-16">
      <div className="flex items-center gap-3 text-gray-600 dark:text-gray-300">
        <svg className="animate-spin" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
          <path d="M22 12a10 10 0 0 1-10 10" />
        </svg>
        <span className="font-semibold">{label}</span>
      </div>
    </div>
  )
}

export default Loader



function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="mt-8 border-t border-gray-200 dark:border-gray-800 ">
      <div className="max-w-[1400px] mx-auto px-5 py-4 text-sm text-gray-600 dark:text-gray-400 flex items-center justify-center gap-2">
        <span>© {year} Token Monitor</span>
        <span className="w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-600 inline-block" />
        <span>Built with React + Vite</span>
      </div>
    </footer>
  )
}

export default Footer
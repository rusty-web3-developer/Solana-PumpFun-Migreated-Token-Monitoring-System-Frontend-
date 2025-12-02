import ThemeToggle from './ThemeToggle'

function Header({ title, lastUpdated, nextRefreshIn, onManualRefresh, isRefreshing }) {
  return (
    <header className="max-w-[1400px] mx-auto px-5 pt-8 pb-4  border-b border-gray-200 dark:border-gray-800 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="flex-1">
        <h1 className="m-0 text-3xl font-extrabold tracking-tight">{title}</h1>
        <div className="flex items-center gap-3 text-sm mt-1">
          <span>Auto refresh every 15 min</span>
          <span className="w-1 h-1 rounded-full inline-block" />
          <span>Next refresh: {nextRefreshIn}</span>
          {lastUpdated && (
            <>
              <span className="w-1 h-1 rounded-full inline-block" />
              <span>Last updated: {lastUpdated.toLocaleString()}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button className="px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 font-semibold disabled:opacity-60 transition-colors" onClick={onManualRefresh} disabled={isRefreshing}>
          {isRefreshing ? 'Refreshing…' : 'Refresh now'}
        </button>
        <ThemeToggle />
      </div>
    </header>
  )
}

export default Header



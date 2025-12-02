import { useEffect, useMemo, useRef, useState } from 'react'
import FilterPanel from './FilterPanel'

function ControlsBar({
  activeSource = 'all',
  onShowAll,
  onShowDevMode,
  onShowWallet,
  onExport,
  deleteAllButton,
  columnOptions = [],
  hiddenColumns = [],
  onToggleColumn,
  onResetColumns,
  filters = {},
  onFiltersChange,
  onClearFilters,
  freezeConfig = { rows: true, columns: 0 },
  onFreezeConfigChange,
}) {
  const [isColumnMenuOpen, setIsColumnMenuOpen] = useState(false)
  const [isFreezeMenuOpen, setIsFreezeMenuOpen] = useState(false)
  const dropdownRef = useRef(null)
  const freezeDropdownRef = useRef(null)

  useEffect(() => {
    if (!isColumnMenuOpen) return
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsColumnMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isColumnMenuOpen])

  useEffect(() => {
    if (!isFreezeMenuOpen) return
    function handleClickOutside(event) {
      if (freezeDropdownRef.current && !freezeDropdownRef.current.contains(event.target)) {
        setIsFreezeMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isFreezeMenuOpen])

  const hiddenSet = useMemo(() => {
    return new Set((hiddenColumns || []).map((key) => String(key).toLowerCase()))
  }, [hiddenColumns])

  const hasColumnControls = columnOptions.length > 0 && typeof onToggleColumn === 'function'
  const hasFreezeControls = typeof onFreezeConfigChange === 'function'

  return (
    <div className="max-w-[1400px] mx-auto px-5 py-3 ">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onShowAll}
            className={`px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border ${activeSource === 'all' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            All
          </button>
          <button
            onClick={onShowDevMode}
            className={`px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border ${activeSource === 'dev' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            Dev mode
          </button>
          <button
            onClick={onShowWallet}
            className={`px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border ${activeSource === 'wallet' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            Wallet
          </button>
        </div>
        <div className="flex items-center gap-3 md:justify-end">
          {hasFreezeControls && (
            <div className="relative" ref={freezeDropdownRef}>
              <button
                type="button"
                onClick={() => setIsFreezeMenuOpen((open) => !open)}
                className="px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors inline-flex items-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 6h4"></path>
                  <path d="M2 10h4"></path>
                  <path d="M2 14h4"></path>
                  <path d="M2 18h4"></path>
                  <rect x="8" y="4" width="14" height="16" rx="2"></rect>
                </svg>
                Freeze
              </button>
              {isFreezeMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700 dropdown-panel bg-gray-50 dark:bg-gray-800" style={{ zIndex: 9999 }}>
                  <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Freeze Options</span>
                  </div>
                  <div className="p-4 space-y-4">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={freezeConfig?.rows !== false}
                        onChange={(e) => onFreezeConfigChange({ ...freezeConfig, rows: e.target.checked })}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-900"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-200">Freeze header row</span>
                    </label>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-200">Freeze columns</label>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={freezeConfig?.columns ?? 0}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(10, parseInt(e.target.value) || 0))
                          onFreezeConfigChange({ ...freezeConfig, columns: val })
                        }}
                        className="w-full px-3 text-black py-1.5 rounded-md border border-gray-300 dark:border-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-900"
                      />
                      <p className="text-xs text-gray-500 dark:text-gray-400">Number of leftmost columns to freeze (0-10)</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onFreezeConfigChange({ rows: true, columns: 1 })
                        setIsFreezeMenuOpen(false)
                      }}
                      className="w-full px-3 py-1.5 text-black rounded-md text-sm font-semibold border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      Reset to Default
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {hasColumnControls && (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsColumnMenuOpen((open) => !open)}
                className="px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
              >
               Hidden Columns
              </button>
              {isColumnMenuOpen && (
                <div className="absolute bg-gray-50 dark:bg-gray-800 right-0 mt-2 w-56 rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700 dropdown-panel" style={{ zIndex: 9999 }}>
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Visible columns</span>
                    {typeof onResetColumns === 'function' && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetColumns()
                          setIsColumnMenuOpen(false)
                        }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        Show all
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto py-2">
                    {columnOptions.map((col) => {
                      const key = String(col.key)
                      const checked = !hiddenSet.has(key.toLowerCase())
                      return (
                        <label
                          key={key}
                          className="flex items-center gap-2 px-4 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleColumn(key)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-900"
                          />
                          <span className="truncate">{col.label || col.key}</span>
                        </label>
                      )
                    })}
                    {columnOptions.length === 0 && (
                      <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">No columns available</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {typeof onFiltersChange === 'function' && (
            <FilterPanel
              filters={filters}
              onFiltersChange={onFiltersChange}
              onClearFilters={onClearFilters}
            />
          )}
          {deleteAllButton}
          <button
            onClick={onExport}
            className="px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            Export CSV
          </button>
        </div>
      </div>
    </div>
  )
}

export default ControlsBar
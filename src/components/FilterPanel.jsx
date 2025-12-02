import { useState, useEffect, useRef } from 'react'

const FILTERABLE_FIELDS = [
  { key: 'ath_usd', label: 'ATH USD', type: 'number' },
  { key: 'current_usd_market_cap', label: 'Current USD Market Cap', type: 'number' },
  { key: 'volume', label: 'Volume', type: 'number' },
  { key: 'liquidity_usd', label: 'Liquidity USD', type: 'number' },
  { key: 'buys_count', label: 'Buy Counts', type: 'number' },
  { key: 'sells_count', label: 'Sell Counts', type: 'number' },
  { key: 'holders_count', label: 'Holders Count', type: 'number' },
  { key: 'total_pairs', label: 'Total Pairs', type: 'number' }, 
  { key: 'created_at', label: 'Created At', type: 'date' },
  { key: 'complete_at', label: 'Complete At', type: 'date' },
  { key: 'create_timestamp', label: 'Create Timestamp', type: 'date' },
  { key: 'fdv', label: 'FDV', type: 'number' }
]

function FilterPanel({ filters, onFiltersChange, onClearFilters }) {
  const [isOpen, setIsOpen] = useState(false)
  const [localFilters, setLocalFilters] = useState(filters || {})
  const dropdownRef = useRef(null)

  useEffect(() => {
    setLocalFilters(filters || {})
  }, [filters])

  useEffect(() => {
    if (!isOpen) return
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  const handleFilterChange = (fieldKey, type, value, isMin = true) => {
    const newFilters = { ...localFilters }
    
    if (!newFilters[fieldKey]) {
      newFilters[fieldKey] = { min: '', max: '' }
    }

    if (isMin) {
      newFilters[fieldKey].min = value || ''
    } else {
      newFilters[fieldKey].max = value || ''
    }

    // Remove empty filters
    if (!newFilters[fieldKey].min && !newFilters[fieldKey].max) {
      delete newFilters[fieldKey]
    }

    setLocalFilters(newFilters)
  }

  const handleApply = () => {
    onFiltersChange(localFilters)
    setIsOpen(false)
  }

  const handleClear = () => {
    const emptyFilters = {}
    setLocalFilters(emptyFilters)
    onClearFilters()
    setIsOpen(false)
  }

  const activeFilterCount = Object.keys(localFilters).filter(
    (key) => localFilters[key]?.min || localFilters[key]?.max
  ).length

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="px-3 py-1.5 rounded-md hover:text-gray-900 dark:hover:text-gray-100 text-sm font-semibold border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors relative"
      >
        Filters
        {activeFilterCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {activeFilterCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-[600px] rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700 dropdown-panel bg-white" style={{ zIndex: 9999 }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Filter Data</span>
            {typeof onClearFilters === 'function' && (
              <button
                type="button"
                onClick={handleClear}
                className="text-xs font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Clear All
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto p-4">
            <div className="grid grid-cols-2 gap-4">
              {FILTERABLE_FIELDS.map((field) => {
                const fieldFilter = localFilters[field.key] || { min: '', max: '' }
                
                return (
                  <div key={field.key} className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                      {field.label}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Min
                        </label>
                        {field.type === 'date' ? (
                          <input
                            type="datetime-local"
                            value={fieldFilter.min || ''}
                            onChange={(e) => handleFilterChange(field.key, field.type, e.target.value, true)}
                            className="w-full px-2 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        ) : (
                          <input
                            type="number"
                            step="any"
                            placeholder="Min"
                            value={fieldFilter.min || ''}
                            onChange={(e) => handleFilterChange(field.key, field.type, e.target.value, true)}
                            className="w-full px-2 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Max
                        </label>
                        {field.type === 'date' ? (
                          <input
                            type="datetime-local"
                            value={fieldFilter.max || ''}
                            onChange={(e) => handleFilterChange(field.key, field.type, e.target.value, false)}
                            className="w-full px-2 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        ) : (
                          <input
                            type="number"
                            step="any"
                            placeholder="Max"
                            value={fieldFilter.max || ''}
                            onChange={(e) => handleFilterChange(field.key, field.type, e.target.value, false)}
                            className="w-full px-2 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <button
              onClick={handleApply}
              className="w-full px-4 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default FilterPanel


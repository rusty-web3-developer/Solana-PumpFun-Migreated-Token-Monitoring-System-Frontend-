import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

function WideTokenTable({ columns, rows, loading, startIndex = 0, onCellClick, sortConfig, onSortChange, onDeleteClick, hiddenColumns = [], filters = {}, freezeConfig = { rows: true, columns: 0 } }) {
  const [colWidths, setColWidths] = useState({})
  const [searchText, setSearchText] = useState('')
  const [jsonPopup, setJsonPopup] = useState(null) // { title, data }
  const [popupSortConfig, setPopupSortConfig] = useState(null) // { field, direction }
  const resizingRef = useRef(null) // { key, startX, startWidth }
  const tableRef = useRef(null)

  const minColumnWidth = 80
  const rowNumKey = '__rownum__'

  const hiddenSet = useMemo(() => new Set((hiddenColumns || []).map((key) => String(key).toLowerCase())), [hiddenColumns])

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenSet.has(String(c.key).toLowerCase())),
    [columns, hiddenSet],
  )

  // Detect logo column (support common variants)
  const logoColumn = useMemo(() => {
    const byExact = visibleColumns.find((c) => c.key === 'logo' || c.key === 'logo_url')
    if (byExact) return byExact
    return visibleColumns.find((c) => String(c.key).toLowerCase().includes('logo')) || null
  }, [visibleColumns])

  const dataColumns = useMemo(() => {
    if (!logoColumn) return visibleColumns
    return visibleColumns.filter((c) => c.key !== logoColumn.key)
  }, [visibleColumns, logoColumn])

  // ARCHITECT: Freeze config enables sticky positioning for rows (headers) and first N columns for better UX on large datasets
  // TACTICIAN: Using native CSS sticky instead of JS scroll listeners for 60fps performance
  // SKEPTIC: Browser support is excellent (98%+), but we fallback gracefully on older browsers
  const frozenColCount = Math.max(0, Math.min(freezeConfig?.columns ?? 0, dataColumns.length + 1 + (logoColumn ? 1 : 0))) // +1 for row number column
  const freezeRows = freezeConfig?.rows !== false

  // Helper function to determine if a column should be frozen
  function isColumnFrozen(colIndex) {
    return frozenColCount > 0 && colIndex < frozenColCount
  }

  // Helper to get sticky styles for frozen columns
  function getStickyColumnStyles(colIndex) {
    if (!isColumnFrozen(colIndex)) return {}
    
    // Calculate left offset by summing widths of previous frozen columns
    let leftOffset = 0
    if (colIndex > 0) {
      // Row number column width
      leftOffset += colWidths[rowNumKey] || 60
      
      // Logo column width if it exists and we're past it
      if (logoColumn && colIndex > 1) {
        leftOffset += 56
      }
      
      // Data column widths
      const dataColsBeforeThis = colIndex - 1 - (logoColumn ? 1 : 0)
      for (let i = 0; i < Math.min(dataColsBeforeThis, dataColumns.length); i++) {
        const col = dataColumns[i]
        leftOffset += colWidths[col.key] || (getMinWidthFor(col.label || col.key))
      }
    }
    
    return {
      position: 'sticky',
      left: `${leftOffset}px`,
      // Z-index is set per-cell to handle header/body differences
    }
  }

  // Weighted width configuration provided by user (interpreted as relative weights)
  const weightByKey = useMemo(() => ({
    'mint': 2,
    'name': 22,
    'symbol': 12,
    'creator': 7,
    'bonding_complete': 6,
    'created_at': 18,
    'complete_at': 18,
    'ath_usd': 12,
    'current_usd_market_cap': 12,
    'creator_token_count_alc': 4,
    'creation_order_alc': 4,
    'latest_token': 4,
    'complete_pct_alc': 4,
    'pf_dev_count': 4,
    'dev': 2,
    'token_name': 8,
    'symbol_dup': 6, // in case of duplicate naming variants
    'token_address': 2,
    'volume': 12,
    'buys_count': 10,
    'sells_count': 10,
    'fdv': 15,
    'created_timestamp': 1,
    'liquidity_usd': 1,
    'holders_count': 7,
    'migrated': 5,
    'launched_platform': 6,
    'total_pairs': 4,
    'dev_migrated': 4,
    'tokens_count': 4,
    'percentage_migrated': 4,
    'bonk_tokens_count': 4,
    'pump_tokens_count': 4,
    'ray_tokens_count': 4,
    'bonk_migrated_percentage': 4,
    'pump_migrated_percentage': 4,
    'raymigrated_percentage': 4,
    'category': 10,
    'snipe_amount': 4,
    'photon_crawl': 4,
  }), [])

  const totalWeight = useMemo(() => Object.values(weightByKey).reduce((a, b) => a + b, 0), [weightByKey])

  function normalizeKey(label) {
    if (!label) return ''
    return String(label)
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
      .replace(/__+/g, '_')
  }

  function initialPercentForColumn(label) {
    const norm = normalizeKey(label)
    if (weightByKey[norm] != null) {
      return (weightByKey[norm] / totalWeight) * 100
    }
    // Try some aliases
    const aliases = [
      norm.replace(/address$/, '_address'),
      norm.replace(/name$/, '_name'),
      norm.replace(/symbol$/, '_symbol'),
    ]
    for (const a of aliases) {
      if (weightByKey[a] != null) return (weightByKey[a] / totalWeight) * 100
    }
    // Fallback: small equal share
    return Math.max(2, 100 / Math.max(1, dataColumns.length + 1))
  }

  function inferIsNumeric(label) {
    const k = String(label || '').toLowerCase()
    return /(count|amount|usd|cap|pct|percentage|volume|holders|dev|pairs|days|liquidity|fdv|total|pair|order|rank|ath|created_timestamp|snipe)/i.test(k)
  }

  function getMinWidthFor(label) {
    const k = String(label || '').toLowerCase()
    if (k.includes('logo')) return 56
    if (k.includes('address') || k === 'mint' || k.includes('creator')) return 120
    if (k.includes('name')) return 200
    if (k.includes('symbol')) return 100
    if (k.includes('created') || k.includes('complete') || k.includes('date') || k.includes('time')) return 150
    if (k.includes('current_usd_market_cap') || k.includes('creator_token_count_alc') || k.includes('creation_order_alc') || k.includes('latest_token')) return 50
    if (inferIsNumeric(k)) return 72
    return 50
  }

  function looksLikeDateKey(label) {
    const k = String(label || '').toLowerCase()
    // Exclude numeric/count fields that might contain 'created'
    if (k.includes('count') || k.includes('_no') || k.includes('no_of')) return false
    return k.includes('created') || k.includes('complete') || k.includes('date') || k.includes('time') || k.includes('timestamp')
  }

  function parseToDate(value) {
    if (value == null || value === '') return null
    // numeric epoch seconds or milliseconds
    if (typeof value === 'number') {
      const ms = value > 1e12 ? value : value * 1000
      const d = new Date(ms)
      return isNaN(d.getTime()) ? null : d
    }
    const str = String(value).trim()
    if (/^\d{10}$/.test(str)) { // seconds
      const d = new Date(Number(str) * 1000)
      return isNaN(d.getTime()) ? null : d
    }
    if (/^\d{13}$/.test(str)) { // millis
      const d = new Date(Number(str))
      return isNaN(d.getTime()) ? null : d
    }
    const d = new Date(str)
    return isNaN(d.getTime()) ? null : d
  }

  function formatDateLike(value) {
    const d = parseToDate(value)
    if (!d) return null
    const pad = (n) => String(n).padStart(2, '0')
    const yyyy = d.getFullYear()
    const mm = pad(d.getMonth() + 1)
    const dd = pad(d.getDate())
    const hh = pad(d.getHours())
    const mi = pad(d.getMinutes())
    const ss = pad(d.getSeconds())
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`
  }

  function formatJsonValue(value) {
    if (value == null || value === '') return null
    // If it's already a string that's valid JSON, try to parse it
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value)
        return JSON.stringify(parsed, null, 2)
      } catch (e) {
        return null
      }
    }
    // If it's an object or array, stringify it with formatting
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2)
    }
    return null
  }

  const specialMetricKeys = useMemo(() => new Set([
    'ath_usd',
    'current_usd_market_cap',
    'fdv',
    'liq_usd',
    'liquidity_usd',
  ]), [])

  const volumeKey = 'volume'

  function isSpecialMetricKey(key) {
    if (!key) return false
    return specialMetricKeys.has(String(key).toLowerCase())
  }

  function sanitizeToNumber(value) {
    if (value == null || value === '') return null
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null
    }
    const normalized = String(value).replace(/,/g, '').trim()
    if (!normalized) return null
    const num = Number(normalized)
    return Number.isFinite(num) ? num : null
  }

  function scaleSpecialMetric(num) {
    if (!Number.isFinite(num)) return num
    if (Math.abs(num) < 1) {
      return num * 1e10
    }
    if (Math.abs(num) >= 1e10) {
      return num / 1e10
    }
    return num
  }

  function formatSpecialMetric(value) {
    const numeric = sanitizeToNumber(value)
    if (numeric == null) return value
    return numeric.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  function formatVolume(value) {
    const numeric = sanitizeToNumber(value)
    if (numeric == null) return value
    return numeric.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  function handleHeaderSort(key) {
    if (!onSortChange) return
    const isActive = sortConfig && sortConfig.field === key
    const nextDirection = isActive && sortConfig.direction === 'desc' ? 'asc' : 'desc'
    onSortChange({ field: key, direction: nextDirection })
  }

  function renderSortIcon(key) {
    if (!sortConfig || sortConfig.field !== key) {
      return (
        <svg className="h-4 w-4 text-white-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M7 15l5 5 5-5" />
          <path d="M7 9l5-5 5 5" />
        </svg>
      )
    }
    const isAsc = sortConfig.direction === 'asc'
    return (
      <svg className="h-4 w-4 text-white-600 dark:text-white-400 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {isAsc ? <path d="M7 15l5-5 5 5" /> : <path d="M7 9l5 5 5-5" />}
      </svg>
    )
  }

  const processedRows = useMemo(() => {
    if (!Array.isArray(rows)) return []
    return rows.map((row) => {
      if (!row || typeof row !== 'object') return row
      const next = { ...row }
      for (const key of Object.keys(row)) {
        const lowerKey = String(key).toLowerCase()
        if (lowerKey === volumeKey) {
          const normalizedVolume = sanitizeToNumber(row[key])
          if (normalizedVolume == null) continue
          next[key] = normalizedVolume
          continue
        }
        if (!specialMetricKeys.has(lowerKey)) continue
        const normalizedValue = sanitizeToNumber(row[key])
        if (normalizedValue == null) continue
        const scaled = scaleSpecialMetric(normalizedValue)
        if (!Number.isFinite(scaled)) continue
        next[key] = scaled
      }
      return next
    })
  }, [rows, specialMetricKeys])

  const tableRows = useMemo(() => {
    let filtered = processedRows
    // Apply search filter
    const q = searchText.trim().toLowerCase()
    if (q) {
      filtered = processedRows.filter((r) => {
        for (const k of Object.keys(r)) {
          const v = r[k]
          if (v == null) continue
          // Handle objects/arrays by stringifying them for search
          const searchStr = typeof v === 'object' ? JSON.stringify(v) : String(v)
          if (searchStr.toLowerCase().includes(q)) return true
        }
        return false
      })
    }
    
    // Apply filters
    if (filters && Object.keys(filters).length > 0) {
      filtered = filtered.filter((r) => {
        for (const [fieldKey, range] of Object.entries(filters)) {
          if (!range || (!range.min && !range.max)) continue
          
          const value = r[fieldKey]
          if (value == null) return false
          
          // Handle date fields
          if (fieldKey === 'create_timestamp' || looksLikeDateKey(fieldKey)) {
            const valueDate = parseToDate(value)
            if (!valueDate) return false
            
            if (range.min) {
              const minDate = new Date(range.min)
              if (isNaN(minDate.getTime()) || valueDate < minDate) return false
            }
            if (range.max) {
              const maxDate = new Date(range.max)
              if (isNaN(maxDate.getTime()) || valueDate > maxDate) return false
            }
          } else {
            // Handle numeric fields
            const numValue = typeof value === 'number' ? value : parseFloat(value)
            if (isNaN(numValue) || !isFinite(numValue)) return false
            
            if (range.min) {
              const minNum = parseFloat(range.min)
              if (!isNaN(minNum) && isFinite(minNum) && numValue < minNum) return false
            }
            if (range.max) {
              const maxNum = parseFloat(range.max)
              if (!isNaN(maxNum) && isFinite(maxNum) && numValue > maxNum) return false
            }
          }
        }
        return true
      })
    }
    
    // Apply sorting
    if (sortConfig && sortConfig.field) {
      const isDateSort = looksLikeDateKey(sortConfig.field)
      filtered = [...filtered].sort((a, b) => {
        const aVal = a[sortConfig.field]
        const bVal = b[sortConfig.field]
        
        // Handle null/undefined values
        if (aVal == null && bVal == null) return 0
        if (aVal == null) return 1
        if (bVal == null) return -1

        const direction = sortConfig.direction === 'asc' ? 1 : -1

        if (isDateSort) {
          const aDate = parseToDate(aVal)
          const bDate = parseToDate(bVal)
          if (!aDate && !bDate) return 0
          if (!aDate) return 1
          if (!bDate) return -1
          return (aDate.getTime() - bDate.getTime()) * direction
        }
        
        // Try to parse as number first
        const aNum = typeof aVal === 'number' ? aVal : parseFloat(aVal)
        const bNum = typeof bVal === 'number' ? bVal : parseFloat(bVal)
        
        // If both are valid numbers, compare numerically
        if (!isNaN(aNum) && !isNaN(bNum) && isFinite(aNum) && isFinite(bNum)) {
          const diff = aNum - bNum
          return diff * direction
        }
        
        // Otherwise, compare as strings
        const aStr = String(aVal).toLowerCase()
        const bStr = String(bVal).toLowerCase()
        const strDiff = aStr.localeCompare(bStr)
        return strDiff * direction
      })
    }
    
    return filtered
  }, [processedRows, searchText, sortConfig, filters])

  useEffect(() => {
    // Initialize widths map when columns change; preserve existing widths
    setColWidths((prev) => {
      const next = { ...prev }
      if (next[rowNumKey] == null) next[rowNumKey] = 60
      for (const c of columns) {
        if (next[c.key] == null) {
          next[c.key] = undefined
        }
      }
      return next
    })
  }, [columns])

  useEffect(() => {
    function onMouseMove(e) {
      const data = resizingRef.current
      if (!data) return
      const { key, startX, startWidth } = data
      const delta = e.clientX - startX
      const newWidth = Math.max(minColumnWidth, Math.round(startWidth + delta))
      setColWidths((w) => ({ ...w, [key]: newWidth }))
    }
    function onMouseUp() {
      if (resizingRef.current) {
        resizingRef.current = null
        document.body.classList.remove('is-resizing')
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      }
    }
    if (resizingRef.current) {
      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  function startResize(e, key) {
    // Find current rendered width of the column header cell
    const th = e.currentTarget.parentElement
    const rect = th.getBoundingClientRect()
    const startWidth = Math.max(minColumnWidth, Math.round(rect.width))
    resizingRef.current = { key, startX: e.clientX, startWidth }
    document.body.classList.add('is-resizing')
  }

  function autoFitColumn(key) {
    const table = tableRef.current
    if (!table) return
    // Determine the 1-based column index in the DOM
    const colIndex = key === rowNumKey ? 1 : 1 + 1 + Math.max(0, columns.findIndex((c) => c.key === key))
    // Collect header and body cells of that column
    const headerCell = table.querySelector(`thead tr th:nth-child(${colIndex})`)
    const bodyCells = table.querySelectorAll(`tbody tr td:nth-child(${colIndex})`)
    let maxWidth = 0
    function measure(el) {
      if (!el) return 0
      const style = window.getComputedStyle(el)
      const paddings = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0')
      // Use scrollWidth for content width, add paddings and small buffer
      return Math.ceil(el.scrollWidth + paddings + 16)
    }
    maxWidth = Math.max(maxWidth, measure(headerCell))
    bodyCells.forEach((td) => {
      maxWidth = Math.max(maxWidth, measure(td))
    })
    setColWidths((w) => ({ ...w, [key]: Math.max(minColumnWidth, maxWidth) }))
  }
  function isAddressKey(key) {
    if (!key) return false
    const k = String(key).toLowerCase()
    return k.includes('address') || k === 'mint' || k === 'creator' || k === 'dev' || k === 'latest_token'
  }

  function truncateAddress(value) {
    const v = String(value || '')
    if (v.length <= 4) return v
    return `${v.slice(0, 4)}...${v.slice(-4)}`
  }

  function CopyBtn({ text }) {
    return (
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(String(text))
            toast.success('Copied')
          } catch (e) {
            toast.error('Copy failed')
          }
        }}
        className="ml-2 inline-flex items-center justify-center rounded border hover:bg-gray-100 dark:hover:bg-gray-800 hover:border-blue-500 dark:hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 px-1.5 py-1 transition-colors cursor-pointer"
        title="Copy to clipboard"
        aria-label="Copy to clipboard"
      >
        <svg 
          xmlns="http://www.w3.org/2000/svg"
          width="14" 
          height="14" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
      </button>
    )
  }

  function JsonViewBtn({ onClick }) {
    return (
      <button
        onClick={onClick}
        className="bg-green-700 inline-flex items-center justify-center rounded border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:border-blue-500 dark:hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 px-2 py-1 transition-colors cursor-pointer text-xs font-medium"
        title="Click to view JSON"
        aria-label="View JSON"
      >
        View Detail
        <svg 
          xmlns="http://www.w3.org/2000/svg"
          width="12" 
          height="12" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2" 
          strokeLinecap="round" 
          strokeLinejoin="round"
          className="ml-1"
        >
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
          <polyline points="10 17 15 12 10 7"></polyline>
          <line x1="15" y1="12" x2="3" y2="12"></line>
        </svg>
      </button>
    )
  }
  function LogoCell({ src, alt }) {
    const fallback = '/pumpfun_logo.png'
    const validSrc = src && String(src).trim().length > 0 ? String(src) : fallback
    return (
      <img
        src={validSrc}
        onError={(e) => { if (e.currentTarget.src !== window.location.origin + fallback) e.currentTarget.src = fallback }}
        alt={alt || 'logo'}
        className="w-6 h-6 rounded-full object-cover inline-block align-middle"
        loading="lazy"
      />
    )
  }
  return (
    <div className="rounded-2xl shadow dark:shadow-gray-900/50 mt-4">
      <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3">
        <div className="text-sm font-semibold">{tableRows.length.toLocaleString()} rows</div>
        <div className="relative">
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search…"
            className="w-64 md:w-80 rounded-md border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchText && (
            <button
              onClick={() => setSearchText('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 hover:text-gray-700 dark:hover:text-gray-300"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-280px)] relative custom-scroll" style={{ scrollbarGutter: 'stable' }}>
        <table ref={tableRef} className="w-full table-auto text-[13px]" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
          <colgroup>
            <col style={colWidths[rowNumKey] ? { width: colWidths[rowNumKey] } : { width: `${Math.max(2, 100 / Math.max(1, dataColumns.length + 1) * 0.8)}%` }} />
            {logoColumn && (
              <col style={{ width: 56 }} />
            )}
            {dataColumns.map((col) => (
              <col
                key={col.key}
                style={colWidths[col.key]
                  ? { width: colWidths[col.key] }
                  : { width: `${initialPercentForColumn(col.label || col.key)}%` }}
              />
            ))}
          </colgroup>
          <thead className={`${freezeRows ? 'sticky top-0' : ''} border-b-2 border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900`} style={{ zIndex: freezeRows ? 100 : 1 }}>
            <tr>
              <th 
                className={`relative px-3 py-3 text-[11px] font-extrabold uppercase tracking-wider text-center border-r border-b border-gray-200 dark:border-gray-700 min-w-[60px] bg-gray-50 dark:bg-gray-900 ${isColumnFrozen(0) ? 'sticky-col-shadow' : ''}`}
                style={{
                  minWidth: onDeleteClick ? 100 : 60,
                  ...getStickyColumnStyles(0),
                  ...(freezeRows && isColumnFrozen(0) ? { zIndex: 110 } : isColumnFrozen(0) ? { zIndex: 50 } : {}), // Highest z-index for intersection
                }}
              >
                {onDeleteClick ? 'Action' : 'No'}
                <span
                  onMouseDown={(e) => startResize(e, rowNumKey)}
                  onDoubleClick={() => autoFitColumn(rowNumKey)}
                  className="absolute top-0 right-0 h-full w-2 cursor-col-resize select-none"
                  style={{ transform: 'translateX(50%)' }}
                />
              </th>
              {logoColumn && (
                <th 
                  className={`px-3 py-3 text-[11px] font-extrabold uppercase tracking-wider text-center border-r border-b border-gray-200 dark:border-gray-700 min-w-[56px] bg-gray-50 dark:bg-gray-900 ${isColumnFrozen(1) ? 'sticky-col-shadow' : ''}`}
                  style={{
                    ...getStickyColumnStyles(1),
                    ...(freezeRows && isColumnFrozen(1) ? { zIndex: 110 } : isColumnFrozen(1) ? { zIndex: 50 } : {}),
                  }}
                  title={logoColumn.title || logoColumn.label || 'Logo'}
                >
                  Logo
                </th>
              )}
            {dataColumns.map((col, dataColIdx) => {
                const colIndex = 1 + (logoColumn ? 1 : 0) + dataColIdx
                const isNum = inferIsNumeric(col.label || col.key)
                const isAddr = isAddressKey(col.key)
                const headerAlign = isNum ? 'text-right' : isAddr ? 'text-center' : 'text-left'
                const isFrozen = isColumnFrozen(colIndex)
                return (
                  <th
                    key={col.key}
                    className={`group relative px-3 py-3 text-[11px] font-extrabold uppercase tracking-wider ${headerAlign} border-r border-b border-gray-200 dark:border-gray-700 whitespace-nowrap select-none bg-gray-50 dark:bg-gray-900 ${isFrozen ? 'sticky-col-shadow' : ''}`}
                    style={{ 
                      ...(colWidths[col.key] ? { width: colWidths[col.key] } : {}), 
                      minWidth: getMinWidthFor(col.label || col.key),
                      ...getStickyColumnStyles(colIndex),
                      ...(freezeRows && isFrozen ? { zIndex: 110 } : isFrozen ? { zIndex: 50 } : {}),
                    }}
                    title={col.title || col.label}
                    aria-sort={sortConfig?.field === col.key ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => handleHeaderSort(col.key)}
                      className={`inline-flex items-center gap-1 uppercase tracking-widest bg-transparent text-current focus:outline-none ${isAddr ? 'justify-center' : ''} ${isNum ? 'w-full justify-end' : ''}`}
                    >
                      <span>{col.label}</span>
                      {renderSortIcon(col.key)}
                    </button>
                    <span
                      onMouseDown={(e) => startResize(e, col.key)}
                      onDoubleClick={() => autoFitColumn(col.key)}
                      className="absolute top-0 right-0 h-full w-2 cursor-col-resize select-none"
                      style={{ transform: 'translateX(50%)' }}
                    />
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-white-800 ">
            {loading ? (
              <tr><td colSpan={(dataColumns.length + 1 + (logoColumn ? 1 : 0))} className="text-center py-12 ">
                <div className="inline-flex items-center gap-3">
                  <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeOpacity="0.25"/><path d="M22 12a10 10 0 0 1-10 10"/></svg>
                  <span>Loading…</span>
                </div>
              </td></tr>
            ) : tableRows.length === 0 ? (
              <tr><td colSpan={(dataColumns.length + 1 + (logoColumn ? 1 : 0))} className="text-center py-12 ">No data</td></tr>
            ) : (
              tableRows.map((r, idx) => (
                <tr key={r.id || idx} className="dark:bg-transparent">
                  <td 
                    className={`px-3 py-2 text-center border-r border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 ${isColumnFrozen(0) ? 'sticky-col-shadow' : ''}`}
                    style={{
                      ...getStickyColumnStyles(0),
                      ...(isColumnFrozen(0) ? { zIndex: 50 } : {}),
                    }}
                  >
                    <div className="flex items-center justify-center gap-2">
                      {onDeleteClick && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteClick(r)
                          }}
                          className="inline-flex items-center justify-center p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-700 dark:hover:text-red-300 transition-colors"
                          title="Delete"
                          aria-label="Delete"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                          </svg>
                        </button>
                      )}
                      <span>{startIndex + idx + 1}</span>
                    </div>
                  </td>
                  {logoColumn && (
                    <td 
                      className={`px-3 py-2 text-center border-r border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 ${isColumnFrozen(1) ? 'sticky-col-shadow' : ''}`}
                      style={{
                        ...getStickyColumnStyles(1),
                        ...(isColumnFrozen(1) ? { zIndex: 50 } : {}),
                      }}
                    >
                      <LogoCell src={r[logoColumn.key]} alt={r.name || r.token_name || r.symbol || 'token'} />
                    </td>
                  )}
                  {dataColumns.map((col, dataColIdx) => {
                    const colIndex = 1 + (logoColumn ? 1 : 0) + dataColIdx
                    const v = r[col.key]
                    const isNum = inferIsNumeric(col.label || col.key)
                    const isDate = looksLikeDateKey(col.label || col.key)
                    const isAddr = isAddressKey(col.key)
                    const isDetailedCoinData = (col.key === 'detailed_coin_data')
                    const isCategory = String(col.key).toLowerCase() === 'category'
                    const isSpecialMetric = isSpecialMetricKey(col.key)
                    const isVolumeKey = String(col.key).toLowerCase() === volumeKey
                    const formatted = isDate ? formatDateLike(v) : null
                    const jsonFormatted = formatted ? null : formatJsonValue(v)
                    const shouldShowJsonButton = isDetailedCoinData && jsonFormatted
                    const specialFormatted = (!formatted && !jsonFormatted && isSpecialMetric) ? formatSpecialMetric(v) : null
                    const volumeFormatted = (!formatted && !jsonFormatted && isVolumeKey) ? formatVolume(v) : null
                    const displayValue = jsonFormatted
                      ? jsonFormatted
                      : specialFormatted != null
                        ? specialFormatted
                        : volumeFormatted != null
                          ? volumeFormatted
                          : (isAddr && !formatted ? truncateAddress(v) : String(v ?? ''))
                    const textAlign = isNum ? 'text-right' : isAddr ? 'text-center' : 'text-left'
                    const isClickable = isCategory && onCellClick
                    const isFrozen = isColumnFrozen(colIndex)
                    return (
                      <td 
                        key={col.key} 
                        className={`px-3 py-2 ${textAlign} whitespace-nowrap border-r border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-transparent ${isClickable ? 'cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors' : ''} ${isFrozen ? 'sticky-col-shadow' : ''}`} 
                        title={typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)} 
                        style={{ 
                          minWidth: getMinWidthFor(col.label || col.key),
                          ...getStickyColumnStyles(colIndex),
                          ...(isFrozen ? { zIndex: 50 } : {}),
                        }}
                        onClick={isClickable ? () => onCellClick(r, col.key) : undefined}
                      >
                        {formatted ? (
                          <span className="inline-flex items-center rounded border px-1.5 py-0.5 text-[12px]">
                            {formatted}
                          </span>
                        ) : shouldShowJsonButton ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-mono truncate max-w-[150px]" title="JSON data">
                              {displayValue.length > 40 ? displayValue.substring(0, 20) + '...' : displayValue}
                            </span>
                            <JsonViewBtn onClick={() => setJsonPopup({ title: col.label || col.key, data: jsonFormatted })} />
                          </div>
                        ) : (
                          <span className={`inline-flex items-center whitespace-nowrap ${isAddr ? 'justify-center' : ''} ${isCategory ? 'font-medium' : ''}`}>
                            {displayValue || (isCategory ? '(Click to edit)' : '')}
                            {isAddr && String(v).length > 4 && <CopyBtn text={String(v)} />}
                            {isCategory && onCellClick && (
                              <svg 
                                xmlns="http://www.w3.org/2000/svg" 
                                width="14" 
                                height="14" 
                                viewBox="0 0 24 24" 
                                fill="none" 
                                stroke="currentColor" 
                                strokeWidth="2" 
                                strokeLinecap="round" 
                                strokeLinejoin="round"
                                className="ml-2 text-blue-600 dark:text-blue-400 flex-shrink-0"
                              >
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                              </svg>
                            )}
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {/* JSON Modal */}
      {jsonPopup && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50 p-4"
          onClick={() => {
            setJsonPopup(null)
            setPopupSortConfig(null)
          }}
        >
          <div 
            className="rounded-lg shadow-xl dark:shadow-gray-900/50 w-[95vw] max-w-6xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold">{jsonPopup.title}</h3>
              <div className="flex items-center gap-2">
                <CopyBtn text={jsonPopup.data} />
                <button
                  onClick={() => {
                    setJsonPopup(null)
                    setPopupSortConfig(null)
                  }}
                  className="inline-flex items-center justify-center rounded border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 px-3 py-1 transition-colors text-sm"
                >
                  Close
                </button>
              </div>
            </div>
            {/* Content */}
            <div className="p-4 overflow-auto custom-scroll flex-1 space-y-4">
              {(() => {
                const parseToDate = (raw) => {
                  if (!raw && raw !== 0) {
                    return null
                  }

                  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
                    return raw
                  }

                  if (typeof raw === 'number') {
                    const numStr = String(raw)
                    if (numStr.length <= 10) {
                      return new Date(raw * 1000)
                    }
                    return new Date(raw)
                  }

                  if (typeof raw === 'string') {
                    const trimmed = raw.trim()
                    if (!trimmed) {
                      return null
                    }

                    if (/^\d+$/.test(trimmed)) {
                      if (trimmed.length <= 10) {
                        return new Date(Number(trimmed) * 1000)
                      }
                      return new Date(Number(trimmed))
                    }

                    const parsed = new Date(trimmed)
                    if (!Number.isNaN(parsed.getTime())) {
                      return parsed
                    }
                  }

                  return null
                }

                const formatTimestamp = (value) => {
                  const date = parseToDate(value)
                  if (!date) {
                    return value == null ? '' : String(value)
                  }

                  const pad = (num, len = 2) => String(num).padStart(len, '0')

                  const year = date.getUTCFullYear()
                  const month = pad(date.getUTCMonth() + 1)
                  const day = pad(date.getUTCDate())
                  const hours = pad(date.getUTCHours())
                  const minutes = pad(date.getUTCMinutes())
                  const seconds = pad(date.getUTCSeconds())
                  const millis = String(date.getUTCMilliseconds()).padStart(3, '0')

                  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${millis}000+00`
                }

                const formatMint = (mint) => {
                  if (!mint) {
                    return ''
                  }
                  const str = String(mint)
                  if (str.length <= 8) {
                    return str
                  }
                  return `${str.slice(0, 4)}...${str.slice(-4)}`
                }

                const buildTableData = (dataArray) => {
                  if (!Array.isArray(dataArray) || dataArray.length === 0) {
                    return null
                  }

                  const normalizedRows = dataArray
                    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
                    .map((item) => {
                      const tokenDetail = item.tokenDeatil ?? item.tokenDetail

                      const baseRow = {
                        mint: item.mint ?? '',
                        timestamp: formatTimestamp(item.timestamp),
                        name: tokenDetail?.name ?? item.name ?? '',
                        symbol: tokenDetail?.symbol ?? item.symbol ?? '',
                        volume:
                          tokenDetail?.volume ??
                          item.volume ??
                          '',
                        marketCap:
                          tokenDetail?.marketCap ??
                          tokenDetail?.marketcap ??
                          item.marketCap ??
                          item.marketcap ??
                          '',
                        created_at:
                          tokenDetail?.created_at ??
                          tokenDetail?.createdAt ??
                          item.created_at ??
                          item.createdAt ??
                          '',
                      }

                      const mergedRow = { ...baseRow }

                      Object.entries(item).forEach(([key, value]) => {
                        if (key === 'tokenDeatil' || key === 'tokenDetail') {
                          return
                        }
                        if (!(key in mergedRow)) {
                          mergedRow[key] = value
                        }
                      })

                      if (tokenDetail && typeof tokenDetail === 'object' && !Array.isArray(tokenDetail)) {
                        Object.entries(tokenDetail).forEach(([key, value]) => {
                          if (!(key in mergedRow)) {
                            mergedRow[key] = value
                          }
                        })
                      }

                      return { ...mergedRow, _rawMint: item.mint ?? '' }
                    })

                  if (normalizedRows.length === 0) {
                    return null
                  }

                  const preferredOrder = ['mint', 'timestamp', 'name', 'symbol', 'volume', 'marketCap', 'created_at']

                  const preferredColumns = preferredOrder.filter((column) =>
                    normalizedRows.some((row) => row[column] !== undefined && row[column] !== null && row[column] !== '')
                  )

                  const extraColumns = Array.from(
                    normalizedRows.reduce((set, row) => {
                      Object.keys(row).forEach((key) => {
                        if (key === '_rawMint' || preferredOrder.includes(key)) {
                          return
                        }
                        set.add(key)
                      })
                      return set
                    }, new Set())
                  ).filter((column) =>
                    normalizedRows.some((row) => row[column] !== undefined && row[column] !== null && row[column] !== '')
                  )

                  const columns = [...preferredColumns, ...extraColumns]

                  return {
                    columns,
                    rows: normalizedRows,
                  }
                }

                try {
                  const parsed = JSON.parse(jsonPopup.data)
                  const dataArray = Array.isArray(parsed)
                    ? parsed
                    : (parsed && typeof parsed === 'object')
                      ? [parsed]
                      : null

                  const tableData = buildTableData(dataArray)

                  // Helper functions for popup table sorting
                  const looksLikeDateKeyPopup = (label) => {
                    const k = String(label || '').toLowerCase()
                    if (k.includes('count') || k.includes('_no') || k.includes('no_of')) return false
                    return k.includes('created') || k.includes('complete') || k.includes('date') || k.includes('time') || k.includes('timestamp')
                  }

                  const parseToDatePopup = (value) => {
                    if (value == null || value === '') return null
                    if (typeof value === 'number') {
                      const ms = value > 1e12 ? value : value * 1000
                      const d = new Date(ms)
                      return isNaN(d.getTime()) ? null : d
                    }
                    const str = String(value).trim()
                    if (/^\d{10}$/.test(str)) {
                      const d = new Date(Number(str) * 1000)
                      return isNaN(d.getTime()) ? null : d
                    }
                    if (/^\d{13}$/.test(str)) {
                      const d = new Date(Number(str))
                      return isNaN(d.getTime()) ? null : d
                    }
                    const d = new Date(str)
                    return isNaN(d.getTime()) ? null : d
                  }

                  const handlePopupHeaderSort = (key) => {
                    const isActive = popupSortConfig && popupSortConfig.field === key
                    const nextDirection = isActive && popupSortConfig.direction === 'desc' ? 'asc' : 'desc'
                    setPopupSortConfig({ field: key, direction: nextDirection })
                  }

                  const renderPopupSortIcon = (key) => {
                    if (!popupSortConfig || popupSortConfig.field !== key) {
                      return (
                        <svg className="h-3 w-3 text-gray-400 dark:text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M7 15l5 5 5-5" />
                          <path d="M7 9l5-5 5 5" />
                        </svg>
                      )
                    }
                    const isAsc = popupSortConfig.direction === 'asc'
                    return (
                      <svg className="h-3 w-3 text-gray-600 dark:text-gray-300 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        {isAsc ? <path d="M7 15l5-5 5 5" /> : <path d="M7 9l5 5 5-5" />}
                      </svg>
                    )
                  }

                  // Apply sorting to popup table rows
                  let sortedRows = tableData ? [...tableData.rows] : []
                  if (popupSortConfig && popupSortConfig.field && tableData) {
                    const isDateSort = looksLikeDateKeyPopup(popupSortConfig.field)
                    sortedRows = [...tableData.rows].sort((a, b) => {
                      const aVal = a[popupSortConfig.field]
                      const bVal = b[popupSortConfig.field]
                      
                      // Handle null/undefined values
                      if (aVal == null && bVal == null) return 0
                      if (aVal == null) return 1
                      if (bVal == null) return -1

                      const direction = popupSortConfig.direction === 'asc' ? 1 : -1

                      if (isDateSort) {
                        const aDate = parseToDatePopup(aVal)
                        const bDate = parseToDatePopup(bVal)
                        if (!aDate && !bDate) return 0
                        if (!aDate) return 1
                        if (!bDate) return -1
                        return (aDate.getTime() - bDate.getTime()) * direction
                      }
                      
                      // Try to parse as number first
                      const aNum = typeof aVal === 'number' ? aVal : parseFloat(aVal)
                      const bNum = typeof bVal === 'number' ? bVal : parseFloat(bVal)
                      
                      // If both are valid numbers, compare numerically
                      if (!isNaN(aNum) && !isNaN(bNum) && isFinite(aNum) && isFinite(bNum)) {
                        const diff = aNum - bNum
                        return diff * direction
                      }
                      
                      // Otherwise, compare as strings
                      const aStr = String(aVal).toLowerCase()
                      const bStr = String(bVal).toLowerCase()
                      const strDiff = aStr.localeCompare(bStr)
                      return strDiff * direction
                    })
                  }

                  
                  if (tableData && tableData.columns.length > 0) {
                    return (
                      <div className="rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm overflow-auto custom-scroll">
                        <table className="w-full min-w-max text-sm bg-white dark:bg-gray-900">
                          <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                            <tr>
                              {tableData.columns.map((col) => (
                                <th
                                  key={col}
                                  className="px-4 py-2 text-left font-semibold uppercase tracking-wide text-xs text-gray-600 dark:text-gray-300"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handlePopupHeaderSort(col)}
                                    className="inline-flex items-center gap-1.5 uppercase tracking-widest bg-transparent text-current focus:outline-none hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                                  >
                                    <span>{col}</span>
                                    {renderPopupSortIcon(col)}
                                  </button>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {sortedRows.map((row, rowIndex) => (
                              <tr key={rowIndex} className="hover:bg-gray-50 dark:hover:bg-gray-800/60">
                                {tableData.columns.map((col) => {
                                  const value = row[col]
                                  const display =
                                    value == null
                                      ? ''
                                      : typeof value === 'object'
                                        ? JSON.stringify(value, null, 2)
                                        : String(value)

                                  if (col === 'mint') {
                                    const rawMint = row._rawMint ?? value
                                    return (
                                      <td
                                        key={col}
                                        className="px-4 py-2 align-top text-gray-800 dark:text-gray-100 whitespace-nowrap text-xs"
                                      >
                                        <span className="inline-flex items-center gap-2">
                                          <span className="font-mono">{formatMint(rawMint)}</span>
                                          {rawMint ? <CopyBtn text={String(rawMint)} /> : null}
                                        </span>
                                      </td>
                                    )
                                  }

                                  return (
                                    <td
                                      key={col}
                                      className="px-4 py-2 align-top text-gray-800 dark:text-gray-100 whitespace-pre-wrap text-xs"
                                    >
                                      {display}
                                    </td>
                                  )
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  }
                } catch (_) {
                  // fall back to preformatted block below
                }

                return (
                  <pre className="text-xs font-mono bg-gray-50 dark:bg-gray-800 rounded border border-gray-300 dark:border-gray-700 p-4 overflow-auto">
                    {jsonPopup.data}
                  </pre>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default WideTokenTable



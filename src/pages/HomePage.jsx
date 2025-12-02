import { useCallback, useEffect, useMemo, useState } from 'react'
import Header from '../components/Header'
import ControlsBar from '../components/ControlsBar'
import WideTokenTable from '../components/WideTokenTable'
import Footer from '../components/Footer'
import { getAllTokens, getAllDevModeData } from '../api/TokenAPI'
import { Toaster, toast } from 'sonner'
import Loader from '../components/Loader'
import { useNavigate } from 'react-router-dom'

const DEFAULT_SORT = { field: 'complete_at', direction: 'desc' }

// Helper functions for filtering (matching WideTokenTable logic)
const specialMetricKeys = new Set([
  'ath_usd',
  'current_usd_market_cap',
  'fdv',
  'liq_usd',
  'liquidity_usd',
])

const volumeKey = 'volume'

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

// Process rows the same way as WideTokenTable does (normalize and scale special metrics)
function processRows(rowsToProcess) {
  if (!Array.isArray(rowsToProcess)) return []
  return rowsToProcess.map((row) => {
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
}

function applyFiltersToRows(rowsToFilter, filtersToApply) {
  if (!Array.isArray(rowsToFilter) || rowsToFilter.length === 0) {
    return rowsToFilter
  }

  // Process rows first (same as WideTokenTable does) - always process for consistency
  const processedRows = processRows(rowsToFilter)

  // If no filters, return processed rows
  if (!filtersToApply || Object.keys(filtersToApply).length === 0) {
    return processedRows
  }

  // Filter processed rows and get matching indices
  const matchingIndices = processedRows
    .map((r, index) => {
      // Check all filters - row must pass all filters to be included
      for (const [fieldKey, range] of Object.entries(filtersToApply)) {
        if (!range || (!range.min && !range.max)) continue
        
        const value = r[fieldKey]
        if (value == null) return null // Exclude if value is null
        
        // Handle date fields
        if (fieldKey === 'create_timestamp' || looksLikeDateKey(fieldKey)) {
          const valueDate = parseToDate(value)
          if (!valueDate) return null
          
          if (range.min) {
            const minDate = new Date(range.min)
            if (isNaN(minDate.getTime()) || valueDate < minDate) return null
          }
          if (range.max) {
            const maxDate = new Date(range.max)
            if (isNaN(maxDate.getTime()) || valueDate > maxDate) return null
          }
        } else {
          // Handle numeric fields
          const numValue = typeof value === 'number' ? value : parseFloat(value)
          if (isNaN(numValue) || !isFinite(numValue)) return null
          
          if (range.min) {
            const minNum = parseFloat(range.min)
            if (!isNaN(minNum) && isFinite(minNum) && numValue < minNum) return null
          }
          if (range.max) {
            const maxNum = parseFloat(range.max)
            if (!isNaN(maxNum) && isFinite(maxNum) && numValue > maxNum) return null
          }
        }
      }
      // All filters passed, return the index
      return index
    })
    .filter((idx) => idx !== null)

  // Return processed rows at matching indices (to match what's displayed in the table)
  return matchingIndices.map((idx) => processedRows[idx])
}

function HomePage() {
  const REFRESH_INTERVAL_MS = 15 * 60 * 1000 // 15 minutes
  const navigate = useNavigate()

  const [rows, setRows] = useState([])
  const [columns, setColumns] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeSource, setActiveSource] = useState('all') // 'all' | 'dev'
  const [lastUpdated, setLastUpdated] = useState(null)
  const [nextRefreshInMs, setNextRefreshInMs] = useState(REFRESH_INTERVAL_MS)
  const [sortConfig, setSortConfig] = useState(() => ({ ...DEFAULT_SORT }))
  const [hiddenColumns, setHiddenColumns] = useState([])
  const [filters, setFilters] = useState({})
  const [freezeConfig, setFreezeConfig] = useState({ rows: true, columns: 3 }) // ARCHITECT: Default to freezing first 3 columns for better UX

  // Fallback headers for Dev mode when there are no rows
  const DEV_FALLBACK_COLUMNS = useMemo(() => ([
    'whitelist',
    'no_of_tokens_created',
    'latest_token_creation_timestamp',
    'latest_trade_timestamp',
    'latest_token_mcap',
    'top_mcap_coin',
    'top_mcap',
    'coin_created_dates',
  ]), [])

  const nextRefreshIn = useMemo(() => {
    const total = Math.max(0, nextRefreshInMs)
    const seconds = Math.floor((total / 1000) % 60)
    const minutes = Math.floor(total / 60000)
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }, [nextRefreshInMs])

  async function loadData(source = activeSource) {
    setIsLoading(true)
    try {
      if (source === 'dev') {
        const devData = await getAllDevModeData()
        const safeRows = Array.isArray(devData) ? devData : []
        setRows(safeRows)
        setColumns([])
      } else {
        const data = await getAllTokens()
        if (Array.isArray(data) && data.length > 0) {
          const sorted = [...data].sort((a, b) => {
            const parse = (value) => {
              if (!value) return null
              const date = new Date(value)
              return isNaN(date.getTime()) ? null : date.getTime()
            }
            const aTime = parse(a.complete_at)
            const bTime = parse(b.complete_at)
            if (aTime === bTime) return 0
            if (aTime == null) return 1
            if (bTime == null) return -1
            return bTime - aTime
          })
          const cols = Object.keys(sorted[0]).filter(col => col !== 'id')
          setColumns(cols)
          setRows(sorted)
        } else {
          setColumns([])
          setRows([])
        }
      }
      setLastUpdated(new Date())
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } catch (error) {
      console.error('Error loading token data:', error)
      setColumns([])
      setRows([])
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setNextRefreshInMs((ms) => {
        const newMs = Math.max(0, ms - 1000)
        return newMs
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (nextRefreshInMs === 0 && !isLoading) {
      loadData()
    }
  }, [nextRefreshInMs, isLoading])

  const pageRows = rows

  const baseColumnDefs = useMemo(() => (
    columns.map((k) => ({
      key: k,
      label: k,
      width: k.toLowerCase().includes('address') || k.toLowerCase().includes('mint') ? 220 : undefined,
      align: /count|amount|usd|cap|pct|percentage|volume|holders|dev|pairs|days|liquidity/i.test(k) ? 'right' : 'left',
    }))
  ), [columns])

  useEffect(() => {
    setHiddenColumns((prev) => {
      if (baseColumnDefs.length === 0) {
        return prev.length === 0 ? prev : []
      }
      const allowed = new Set(baseColumnDefs.map((col) => col.key))
      const next = prev.filter((key) => allowed.has(key))
      return next.length === prev.length ? prev : next
    })
  }, [baseColumnDefs])

  const handleToggleColumn = useCallback((key) => {
    setHiddenColumns((prev) => (
      prev.includes(key)
        ? prev.filter((item) => item !== key)
        : [...prev, key]
    ))
  }, [])

  return (
    <div className="app-shell">
      <Toaster richColors position="top-center" />
      <Header
        title="Pumpfun token monitor Dashboard"
        lastUpdated={lastUpdated}
        nextRefreshIn={nextRefreshIn}
        onManualRefresh={loadData}
        isRefreshing={isLoading}
      />
      <main className="content">
        <ControlsBar
          activeSource={activeSource}
          onShowAll={() => { setActiveSource('all'); loadData('all') }}
          onShowDevMode={() => navigate('/dev')}
          onShowWallet={() => navigate('/wallet')}
          onShowGet={() => navigate('/get')}
          columnOptions={baseColumnDefs}
          hiddenColumns={hiddenColumns}
          onToggleColumn={handleToggleColumn}
          onResetColumns={() => setHiddenColumns([])}
          filters={filters}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters({})}
          freezeConfig={freezeConfig}
          onFreezeConfigChange={setFreezeConfig}
          onExport={() => {
            try {
              const isDev = activeSource === 'dev'
              // Apply filters to rows before exporting (same logic as table display)
              const filteredRows = applyFiltersToRows(rows, filters)
              const dataToExport = filteredRows

              // Determine headers
              let headers
              if (isDev) {
                const keys = Object.keys(rows[0] || {})
                headers = keys.length > 0 ? keys : DEV_FALLBACK_COLUMNS
              } else {
                headers = columns.length > 0 ? columns : Object.keys(rows[0] || {})
              }

              if (!headers || headers.length === 0) {
                toast.error('No data to export')
                return
              }

              // Function to properly escape CSV values
              const escapeCsvValue = (value) => {
                if (value == null || value === '') return ''
                const str = String(value)
                if (str.includes(',') || str.includes('\n') || str.includes('"') || str.includes('\r')) {
                  return `"${str.replace(/"/g, '""')}"`
                }
                return str
              }

              // Create CSV content
              const csvHeader = headers.join(',')
              const csvRows = (dataToExport || []).map((row) =>
                headers.map((header) => escapeCsvValue(row ? row[header] : '')).join(',')
              )
              const csv = [csvHeader, ...csvRows].join('\n')

              // Create and download file
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `${isDev ? 'tokens_dev' : 'tokens'}_${new Date().toISOString().split('T')[0]}.csv`
              document.body.appendChild(a)
              a.click()
              document.body.removeChild(a)
              URL.revokeObjectURL(url)

              toast.success(`Exported ${dataToExport.length.toLocaleString()} ${isDev ? 'dev rows' : 'rows'} to CSV`)
            } catch (error) {
              console.error('Error exporting CSV:', error)
              toast.error('Failed to export CSV file')
            }
          }}
        />
        {isLoading ? (
          <Loader label="Loading token data…" />
        ) : (
          activeSource === 'dev' ? (
            <div className="flex flex-col gap-3">
            <WideTokenTable
              columns={(Object.keys(rows[0] || {}).length > 0 ? Object.keys(rows[0]) : DEV_FALLBACK_COLUMNS).filter(k => k !== 'id').map((k) => ({ key: k, label: k, width: k.toLowerCase().includes('address') || k.toLowerCase().includes('mint') ? 220 : undefined, align: /count|amount|usd|cap|pct|percentage|volume|holders|dev|pairs|days|liquidity/i.test(k) ? 'right' : 'left' }))}
              rows={rows}
              loading={isLoading}
              startIndex={0}
              sortConfig={sortConfig}
              onSortChange={setSortConfig}
              hiddenColumns={hiddenColumns}
              filters={filters}
              freezeConfig={freezeConfig}
            />
            </div>
          ) : (
            <WideTokenTable
              columns={baseColumnDefs}
              rows={pageRows}
              loading={isLoading}
              startIndex={0}
              sortConfig={sortConfig}
              onSortChange={setSortConfig}
              hiddenColumns={hiddenColumns}
              filters={filters}
              freezeConfig={freezeConfig}
            />
          )
        )}
      </main>
      <Footer />
    </div>
  )
}

export default HomePage

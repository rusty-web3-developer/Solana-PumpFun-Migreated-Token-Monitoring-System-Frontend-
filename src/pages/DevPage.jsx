import { useCallback, useEffect, useMemo, useState } from 'react'
import Header from '../components/Header'
import ControlsBar from '../components/ControlsBar'
import WideTokenTable from '../components/WideTokenTable'
import Footer from '../components/Footer'
import { getAllDevModeData } from '../api/TokenAPI'
import { Toaster, toast } from 'sonner'
import Loader from '../components/Loader'
import { useNavigate } from 'react-router-dom'

const DEFAULT_SORT = { field: 'complete_at', direction: 'desc' }

function DevPage() {
  const REFRESH_INTERVAL_MS = 15 * 60 * 1000 // 15 minutes
  const navigate = useNavigate()

  const [rows, setRows] = useState([])
  const [columns, setColumns] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [nextRefreshInMs, setNextRefreshInMs] = useState(REFRESH_INTERVAL_MS)
  const [sortConfig, setSortConfig] = useState(() => ({ ...DEFAULT_SORT }))
  const [hiddenColumns, setHiddenColumns] = useState([])
  const [filters, setFilters] = useState({})
  const [freezeConfig, setFreezeConfig] = useState({ rows: true, columns: 3 })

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

  async function loadData() {
    setIsLoading(true)
    try {
      const devData = await getAllDevModeData()
      const safeRows = Array.isArray(devData) ? devData : []
      const sorted = [...safeRows].sort((a, b) => {
        const parse = (value) => {
          if (!value) return null
          const date = new Date(value)
          return isNaN(date.getTime()) ? null : date.getTime()
        }
        const aTime = parse(a?.complete_at)
        const bTime = parse(b?.complete_at)
        if (aTime === bTime) return 0
        if (aTime == null) return 1
        if (bTime == null) return -1
        return bTime - aTime
      })
      setRows(sorted)
      setColumns([])
      setLastUpdated(new Date())
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } catch (error) {
      console.error('Error loading dev mode data:', error)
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

  const columnKeys = useMemo(() => {
    const keys = Object.keys(rows[0] || {})
    const base = keys.length > 0 ? keys : DEV_FALLBACK_COLUMNS
    return base.filter((k) => k !== 'id')
  }, [rows, DEV_FALLBACK_COLUMNS])

  const tableColumnDefs = useMemo(() => columnKeys.map((k) => ({
    key: k,
    label: k,
    width: k.toLowerCase().includes('address') || k.toLowerCase().includes('mint') ? 220 : undefined,
    align: /count|amount|usd|cap|pct|percentage|volume|holders|dev|pairs|days|liquidity/i.test(k) ? 'right' : 'left',
  })), [columnKeys])

  useEffect(() => {
    setHiddenColumns((prev) => {
      if (tableColumnDefs.length === 0) {
        return prev.length === 0 ? prev : []
      }
      const allowed = new Set(tableColumnDefs.map((col) => col.key))
      const next = prev.filter((key) => allowed.has(key))
      return next.length === prev.length ? prev : next
    })
  }, [tableColumnDefs])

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
          activeSource="dev"
          onShowAll={() => navigate('/')}
          onShowDevMode={() => {}}
          onShowWallet={() => navigate('/wallet')}
          onShowGet={() => navigate('/get')}
          columnOptions={tableColumnDefs}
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
              const dataToExport = rows
              const keys = Object.keys(rows[0] || {})
              const headers = keys.length > 0 ? keys : DEV_FALLBACK_COLUMNS

              if (!headers || headers.length === 0) {
                toast.error('No data to export')
                return
              }

              const escapeCsvValue = (value) => {
                if (value == null || value === '') return ''
                const str = String(value)
                if (str.includes(',') || str.includes('\n') || str.includes('"') || str.includes('\r')) {
                  return `"${str.replace(/"/g, '""')}"`
                }
                return str
              }

              const csvHeader = headers.join(',')
              const csvRows = (dataToExport || []).map((row) =>
                headers.map((header) => escapeCsvValue(row ? row[header] : '')).join(',')
              )
              const csv = [csvHeader, ...csvRows].join('\n')

              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `tokens_dev_${new Date().toISOString().split('T')[0]}.csv`
              document.body.appendChild(a)
              a.click()
              document.body.removeChild(a)
              URL.revokeObjectURL(url)

              toast.success(`Exported ${dataToExport.length.toLocaleString()} dev rows to CSV`)
            } catch (error) {
              console.error('Error exporting CSV:', error)
              toast.error('Failed to export CSV file')
            }
          }}
        />
        {isLoading ? (
          <Loader label="Loading token data…" />
        ) : (
          <div className="flex flex-col gap-3">
            <WideTokenTable
              columns={tableColumnDefs}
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
        )}
      </main>
      <Footer />
    </div>
  )
}

export default DevPage

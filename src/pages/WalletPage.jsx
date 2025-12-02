import { useEffect, useMemo, useState, useCallback } from 'react'
import Header from '../components/Header'
import ControlsBar from '../components/ControlsBar'
import WideTokenTable from '../components/WideTokenTable'
import Footer from '../components/Footer'
import { saveWalletData, getWalletData, updateWalletCategory, deleteWalletData, deleteAllWallets } from '../api/TokenAPI'
import { Toaster, toast } from 'sonner'
import Loader from '../components/Loader'
import { useNavigate } from 'react-router-dom'

function WalletPage() {
  const REFRESH_INTERVAL_MS = 15 * 60 * 1000 // 15 minutes
  const navigate = useNavigate()

  const [walletAddresses, setWalletAddresses] = useState('')
  const [category, setCategory] = useState('')
  const [rows, setRows] = useState([])
  const [columns, setColumns] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [nextRefreshInMs, setNextRefreshInMs] = useState(REFRESH_INTERVAL_MS)
  const [categoryEditModal, setCategoryEditModal] = useState(null) // { walletAddress, currentCategory }
  const [newCategoryValue, setNewCategoryValue] = useState('')
  const DEFAULT_SORT = { field: 'complete_at', direction: 'desc' }
  const [sortConfig, setSortConfig] = useState(() => ({ ...DEFAULT_SORT }))
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null) // { walletAddress, row }
  const [deleteAllConfirmModal, setDeleteAllConfirmModal] = useState(false)
  const [hiddenColumns, setHiddenColumns] = useState([])
  const [filters, setFilters] = useState({})
  const [freezeConfig, setFreezeConfig] = useState({ rows: true, columns: 3 })

  const sortByCompleteAtDesc = useCallback((items) => {
    if (!Array.isArray(items)) return []
    return [...items].sort((a, b) => {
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
  }, [])

  // Fallback headers for Wallet mode when there are no rows
  const WALLET_FALLBACK_COLUMNS = useMemo(() => ([
    'whitelist',
    'category',
    'no_of_tokens_created',
    'latest_token_creation_timestamp',
    'latest_trade_timestamp',
    'latest_token_mcap',
    'top_mcap_coin',
    'top_mcap',
    'coin_created_dates',
  ]), [])

  // Function to order columns so category comes right after whitelist
  const orderColumns = useMemo(() => {
    return (columns) => {
      const ordered = []
      let rest = []
      let whitelistFound = false
      let categoryFound = false

      for (const col of columns) {
        const key = col.key || col
        const lowerKey = String(key).toLowerCase()

        if (lowerKey === 'whitelist') {
          ordered.push(col)
          whitelistFound = true
        } else if (lowerKey === 'category') {
          if (whitelistFound) {
            ordered.push(col)
            categoryFound = true
          } else {
            rest.push(col)
          }
        } else {
          rest.push(col)
        }
      }

      // If category wasn't added yet, add it after whitelist
      if (whitelistFound && !categoryFound) {
        const categoryCol = rest.find(c => {
          const key = c.key || c
          return String(key).toLowerCase() === 'category'
        })
        if (categoryCol) {
          ordered.push(categoryCol)
          rest = rest.filter(c => {
            const key = c.key || c
            return String(key).toLowerCase() !== 'category'
          })
        }
      }

      return [...ordered, ...rest]
    }
  }, [])

  const baseColumnKeys = useMemo(() => {
    const keys = Object.keys(rows[0] || {})
    const base = keys.length > 0 ? keys : WALLET_FALLBACK_COLUMNS
    return base.filter((k) => k !== 'id')
  }, [rows, WALLET_FALLBACK_COLUMNS])

  const orderedColumnKeys = useMemo(() => orderColumns(baseColumnKeys), [orderColumns, baseColumnKeys])

  const tableColumnDefs = useMemo(() => orderedColumnKeys.map((k) => ({
    key: k,
    label: k,
    width: k.toLowerCase().includes('address') || k.toLowerCase().includes('mint') ? 220 : undefined,
    align: /count|amount|usd|cap|pct|percentage|volume|holders|dev|pairs|days|liquidity/i.test(k) ? 'right' : 'left',
  })), [orderedColumnKeys])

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

  const nextRefreshIn = useMemo(() => {
    const total = Math.max(0, nextRefreshInMs)
    const seconds = Math.floor((total / 1000) % 60)
    const minutes = Math.floor(total / 60000)
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }, [nextRefreshInMs])

  async function loadData() {
    // Parse wallet addresses from textarea (split by newlines or commas)
    const addresses = walletAddresses
      .split(/[\n,]/)
      .map(addr => addr.trim())
      .filter(addr => addr.length > 0)

    const response = await saveWalletDataToBackend(addresses, category.trim())
    toast.success(response.message)
  }

  // Function to load all wallet data
  const loadAllWalletData = useCallback(async (showToast = false) => {
    setIsLoading(true)
    try {
      const allWalletData = await getWalletData()
      if (Array.isArray(allWalletData) && allWalletData.length > 0) {
        setRows(sortByCompleteAtDesc(allWalletData))
        setColumns([])
        setHasSearched(true)
        if (showToast) {
          toast.success(`Loaded ${allWalletData.length} wallet record(s)`)
        }
      } else {
        setRows([])
        setColumns([])
        setHasSearched(true)
        if (showToast) {
          toast.info('No wallet data found')
        }
      }
      setLastUpdated(new Date())
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } catch (error) {
      console.error('Error loading wallet data:', error)
      setRows([])
      setColumns([])
      toast.error('Failed to load wallet data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }, [sortByCompleteAtDesc])

  // Load wallet data when component mounts (silent - no toast)
  useEffect(() => {
    loadAllWalletData(false)
  }, [loadAllWalletData])

  useEffect(() => {
    const interval = setInterval(() => {
      setNextRefreshInMs((ms) => {
        const newMs = Math.max(0, ms - 1000)
        return newMs
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.txt')) {
      toast.error('Please upload a .txt file only')
      event.target.value = '' // Reset file input
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const content = e.target?.result || ''
        // Parse the file content and populate textarea
        const addresses = content
          .split(/[\n\r,]/)
          .map(addr => addr.trim())
          .filter(addr => addr.length > 0)
          .join('\n')

        if (addresses.length === 0) {
          toast.error('The file appears to be empty or has no valid wallet addresses')
          return
        }

        setWalletAddresses(addresses)
        toast.success(`Loaded ${addresses.split('\n').length} wallet address(es) from file. Click "Save" button to save data.`)
      } catch (error) {
        console.error('Error reading file:', error)
        toast.error('Failed to read file. Please try again.')
      }
    }

    reader.onerror = () => {
      toast.error('Error reading file. Please try again.')
    }

    reader.readAsText(file)
    // Reset file input so same file can be uploaded again
    event.target.value = ''
  }

  const saveWalletDataToBackend = async (addresses, categoryValue = '') => {
    if (!addresses || addresses.length === 0) {
      toast.error('Please enter at least one wallet address')
      return
    }

    setIsLoading(true)
    setHasSearched(true)
    try {
      const data = await saveWalletData(addresses, categoryValue)
      if (data) {
        // After successful save, fetch all wallet data to display in table
        const allWalletData = await getWalletData()
        if (Array.isArray(allWalletData) && allWalletData.length > 0) {
          setRows(sortByCompleteAtDesc(allWalletData))
          setColumns([]) // Not used in wallet mode, similar to dev mode
          toast.success(`Saved wallet data. Displaying ${allWalletData.length} wallet record(s)`)
        } else {
          setRows([])
          setColumns([])
          toast.success('Wallet data saved successfully')
        }
      } else {
        setRows([])
        setColumns([])
      }
      setLastUpdated(new Date())
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } catch (error) {
      console.error('Error saving wallet data:', error)
      setRows([])
      setColumns([])
      toast.error('Failed to save wallet data. Please try again.')
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCategoryCellClick = (row, columnKey) => {
    if (columnKey === 'category' || String(columnKey).toLowerCase() === 'category') {
      const walletAddress = row.whitelist || row.wallet_address || ''
      const currentCategory = row.category || ''
      setCategoryEditModal({ walletAddress, currentCategory, row })
      setNewCategoryValue(currentCategory)
    }
  }

  const handleUpdateCategory = async () => {
    if (!categoryEditModal) return

    setIsLoading(true)
    try {
      await updateWalletCategory(categoryEditModal.walletAddress, newCategoryValue.trim())

      // Fetch all wallet data again to display updated category
      const allWalletData = await getWalletData()
      if (Array.isArray(allWalletData) && allWalletData.length > 0) {
        setRows(sortByCompleteAtDesc(allWalletData))
        setColumns([]) // Not used in wallet mode, similar to dev mode
        toast.success('Category updated successfully')
      } else {
        setRows([])
        setColumns([])
        toast.success('Category updated successfully')
      }

      setCategoryEditModal(null)
      setNewCategoryValue('')
      setLastUpdated(new Date())
      setNextRefreshInMs(REFRESH_INTERVAL_MS)
    } catch (error) {
      console.error('Error updating category:', error)
      toast.error('Failed to update category. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteWallet = async () => {
    if (!deleteConfirmModal) return

    setIsLoading(true)
    try {
      const response = await deleteWalletData(deleteConfirmModal.walletAddress)
      if (response.success) {
        toast.success('Wallet deleted successfully')

        // Fetch all wallet data again to refresh the table
        const allWalletData = await getWalletData()
        if (Array.isArray(allWalletData) && allWalletData.length > 0) {
          setRows(sortByCompleteAtDesc(allWalletData))
          setColumns([])
        } else {
          setRows([])
          setColumns([])
        }

        setDeleteConfirmModal(null)
        setLastUpdated(new Date())
        setNextRefreshInMs(REFRESH_INTERVAL_MS)
      } else {
        toast.error('Failed to delete wallet. Please try again.')
      }
    } catch (error) {
      console.error('Error deleting wallet:', error)
      toast.error('Failed to delete wallet. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteAllWallets = async () => {
    setIsLoading(true)
    try {
      const response = await deleteAllWallets()
      if (response.success) {
        toast.success('All wallets deleted successfully')

        // Clear the table
        setRows([])
        setColumns([])
        setHasSearched(true)

        setDeleteAllConfirmModal(false)
        setLastUpdated(new Date())
        setNextRefreshInMs(REFRESH_INTERVAL_MS)
      } else {
        toast.error('Failed to delete all wallets. Please try again.')
      }
    } catch (error) {
      console.error('Error deleting all wallets:', error)
      toast.error('Failed to delete all wallets. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }



  return (
    <div className="app-shell">
      <Toaster richColors position="top-center" />
      <Header
        title="Wallet Data Dashboard"
        lastUpdated={lastUpdated}
        nextRefreshIn={nextRefreshIn}
        onManualRefresh={() => loadAllWalletData(true)}
        isRefreshing={isLoading}
      />
      <main className="content">
        <ControlsBar
          activeSource="wallet"
          onShowAll={() => navigate('/')}
          onShowDevMode={() => navigate('/dev')}
          onShowWallet={() => { }}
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
          deleteAllButton={
            <button
              onClick={() => setDeleteAllConfirmModal(true)}
              disabled={isLoading || rows.length === 0}
              className="px-3 py-1.5 rounded-md text-sm font-semibold border bg-red-600 text-white border-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Delete All Wallets
            </button>
          }
          onExport={() => {
            try {
              const dataToExport = rows
              const keys = Object.keys(rows[0] || {})
              const headers = keys.length > 0 ? keys : WALLET_FALLBACK_COLUMNS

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
              a.download = `wallet_data_${new Date().toISOString().split('T')[0]}.csv`
              document.body.appendChild(a)
              a.click()
              document.body.removeChild(a)
              URL.revokeObjectURL(url)

              toast.success(`Exported ${dataToExport.length.toLocaleString()} rows to CSV`)
            } catch (error) {
              console.error('Error exporting CSV:', error)
              toast.error('Failed to export CSV file')
            }
          }}
        />

        {/* Wallet Address Input Form */}
        <div className="max-w-[1400px] mx-auto px-5 py-4">
          <div className=" rounded-lg border border-gray-200 dark:border-gray-700 p-6 shadow-sm dark:shadow-gray-900/30">
            <div className="flex flex-col gap-4">
              <div>
                <label htmlFor="wallet-addresses" className="block text-sm font-semibold mb-2">
                  Wallet Addresses (one per line or comma-separated)
                </label>
                <textarea
                  id="wallet-addresses"
                  value={walletAddresses}
                  onChange={(e) => setWalletAddresses(e.target.value)}
                  placeholder="Enter wallet addresses here, one per line or separated by commas
  Example:
  Address1
  Address2
  Address3"
                  className="w-full px-4 py-3 rounded-md border border-gray-300 dark:border-gray-700 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y min-h-[120px] font-mono text-sm"
                  disabled={isLoading}
                />
              </div>
              <div>
                <label htmlFor="category" className="block text-sm font-semibold mb-2">
                  Category <span className="text-xs font-normal">(optional)</span>
                </label>
                <input
                  id="category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Enter category name"
                  className="w-full px-4 py-3 rounded-md border border-gray-300 dark:border-gray-700 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={isLoading}
                />
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={loadData}
                  disabled={isLoading || !walletAddresses.trim()}
                  className="px-6 py-2.5 rounded-md text-sm font-semibold bg-blue-600 text-white border border-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? 'Loading...' : 'Save'}
                </button>
                <div className="relative">
                  <input
                    type="file"
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                    disabled={isLoading}
                  />
                  <label
                    htmlFor="file-upload"
                    className={`px-6 py-2.5 rounded-md text-sm font-semibold border cursor-pointer transition-colors ${isLoading
                      ? 'border-gray-300 dark:border-gray-700 cursor-not-allowed'
                      : ' text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                  >
                    Upload .txt
                  </label>
                </div>
                {hasSearched && !isLoading && (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {rows.length > 0 ? `Found ${rows.length} record(s)` : 'No data found'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Data Table or Loading Spinner */}
        {isLoading && rows.length === 0 ? (
          <Loader label="Loading wallet data…" />
        ) : hasSearched && rows.length > 0 ? (
          <div className="flex flex-col gap-3">
            <WideTokenTable
              columns={tableColumnDefs}
              rows={rows}
              loading={isLoading}
              startIndex={0}
              onCellClick={handleCategoryCellClick}
              sortConfig={sortConfig}
              onSortChange={setSortConfig}
              hiddenColumns={hiddenColumns}
              filters={filters}
              freezeConfig={freezeConfig}
              onDeleteClick={(row) => {
                const walletAddress = row.whitelist || row.wallet_address || ''
                setDeleteConfirmModal({ walletAddress, row })
              }}
            />
          </div>
        ) : hasSearched && rows.length === 0 ? (
          <div className="max-w-[1400px] mx-auto px-5 py-8 ">
            <div className="text-center text-gray-700 dark:text-gray-400">
              <p className="text-lg font-semibold">No wallet data found</p>
              <p className="text-sm mt-2">Add wallet addresses and save to get started.</p>
            </div>
          </div>
        ) : null}

        {/* Delete Confirm Modal */}
        {deleteConfirmModal && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50 p-4"
            onClick={() => setDeleteConfirmModal(null)}
          >
            <div
              className=" rounded-lg shadow-xl dark:shadow-gray-900/50 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <h3 className="text-lg font-semibold mb-4">
                  Confirm Delete
                </h3>
                <div className="mb-4">
                  <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                    Are you sure you want to delete this wallet?
                  </p>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Wallet Address
                  </label>
                  <div className="px-3 py-2 bg-gray-50 dark:bg-gray-800 rounded-md text-sm text-gray-600 dark:text-gray-400 font-mono break-all">
                    {deleteConfirmModal.walletAddress}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={() => setDeleteConfirmModal(null)}
                    className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    disabled={isLoading}
                  >
                    No
                  </button>
                  <button
                    onClick={handleDeleteWallet}
                    disabled={isLoading}
                    className="px-4 py-2 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? 'Deleting...' : 'Yes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete All Wallets Confirm Modal */}
        {deleteAllConfirmModal && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50 p-4"
            onClick={() => setDeleteAllConfirmModal(false)}
          >
            <div
              className=" rounded-lg shadow-xl dark:shadow-gray-900/50 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <h3 className="text-lg font-semibold mb-4">
                  Confirm Delete All Wallets
                </h3>
                <div className="mb-4">
                  <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                    Are you sure you want to delete all wallets? This action cannot be undone.
                  </p>
                  {rows.length > 0 && (
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      This will delete {rows.length} wallet(s).
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={() => setDeleteAllConfirmModal(false)}
                    className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    disabled={isLoading}
                  >
                    No
                  </button>
                  <button
                    onClick={handleDeleteAllWallets}
                    disabled={isLoading}
                    className="px-4 py-2 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? 'Deleting...' : 'Yes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Category Edit Modal */}
        {categoryEditModal && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setCategoryEditModal(null)
              setNewCategoryValue('')
            }}
          >
            <div
              className=" rounded-lg shadow-xl dark:shadow-gray-900/50 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <h3 className="text-lg font-semibold mb-4">
                  Edit Category
                </h3>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Wallet Address
                  </label>
                  <div className="px-3 py-2 bg-gray-50 dark:bg-gray-800 rounded-md text-sm text-gray-600 dark:text-gray-400 font-mono break-all">
                    {categoryEditModal.walletAddress}
                  </div>
                </div>
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Category
                  </label>
                  <input
                    type="text"
                    value={newCategoryValue}
                    onChange={(e) => setNewCategoryValue(e.target.value)}
                    placeholder="Enter category name"
                    className="w-full px-4 py-2 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleUpdateCategory()
                      } else if (e.key === 'Escape') {
                        setCategoryEditModal(null)
                        setNewCategoryValue('')
                      }
                    }}
                  />
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={() => {
                      setCategoryEditModal(null)
                      setNewCategoryValue('')
                    }}
                    className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    disabled={isLoading}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateCategory}
                    disabled={isLoading}
                    className="px-4 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? 'Updating...' : 'Update'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default WalletPage

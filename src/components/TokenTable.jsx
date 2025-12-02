function TokenTable({ rows, loading, page, pageCount, total, rowsPerPage, onPageChange }) {
  return (
    <div className=" rounded-2xl shadow mt-4 overflow-hidden">
      <table className="min-w-full">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700">
            <th className="px-6 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">Signature</th>
            <th className="px-4 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">Time</th>
            <th className="px-4 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">Action</th>
            <th className="px-4 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">From</th>
            <th className="px-4 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">To</th>
            <th className="px-4 py-4 text-right text-[11px] font-extrabold tracking-wider  uppercase">Amount</th>
            <th className="px-4 py-4 text-right text-[11px] font-extrabold tracking-wider  uppercase">Value</th>
            <th className="px-4 py-4 text-left text-[11px] font-extrabold tracking-wider  uppercase">Token</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
          {loading ? (
            <tr>
              <td colSpan={8} className="text-center py-12 text-gray-500 dark:text-gray-400">Loading…</td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={8} className="text-center py-12 text-gray-500 dark:text-gray-400">No data</td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr
                key={r.signature}
                className="transition"
              >
                <td className="px-6 py-3 whitespace-nowrap max-w-xs truncate text-sm font-semibold text-blue-800 dark:text-blue-300" title={r.signature}>{r.signature}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm ">{r.time}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-blue-300 bg-blue-50 dark:bg-blue-900/20 text-[11px] font-bold text-blue-600 dark:text-blue-300 leading-tight">{r.action}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap max-w-xs truncate text-sm " title={r.from}>{r.from}</td>
                <td className="px-4 py-3 whitespace-nowrap max-w-xs truncate text-sm " title={r.to}>{r.to}</td>
                <td className={`px-4 py-3 whitespace-nowrap text-right text-sm font-semibold ${r.amount < 0 ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>{r.amount}</td>
                <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-semibold ">{r.value}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">{r.token}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div className="flex justify-end items-center gap-4 px-6 py-5 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
        <button className="btn btn-sm px-4 py-2 border rounded disabled:opacity-60 dark:bg-gray-800 dark:border-gray-700" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>&lt; Prev</button>
        <span className="text-gray-600 dark:text-gray-300 text-sm">Page {page} of {pageCount}</span>
        <button className="btn btn-sm px-4 py-2 border rounded disabled:opacity-60 dark:bg-gray-800 dark:border-gray-700" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next &gt;</button>
      </div>
    </div>
  )
}

export default TokenTable
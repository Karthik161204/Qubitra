export default function DataTable({ columns, rows, emptyMessage = 'No records available.' }) {
  if (!rows || rows.length === 0) {
    return (
      <div className="rounded-md border border-[#E1E5EA] bg-white p-6 text-center text-xs text-[#687586]">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-md border border-[#E1E5EA] bg-white">
      <table className="min-w-full divide-y divide-[#E1E5EA] text-left text-xs">
        <thead className="bg-[#F5F6F8] text-[#687586]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-3.5 py-2.5 font-semibold tracking-wide"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E1E5EA] text-[#202B38]">
          {rows.map((row, idx) => (
            <tr key={row.id || idx} className="hover:bg-[#F5F6F8]/60">
              {columns.map((col) => (
                <td key={col.key} className="px-3.5 py-2.5 align-middle">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

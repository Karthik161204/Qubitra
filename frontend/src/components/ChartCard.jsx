export default function ChartCard({ title, subtitle, action, children }) {
  return (
    <div className="rounded-md border border-[#E1E5EA] bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#202B38]">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#687586]">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      <div className="w-full">{children}</div>
    </div>
  )
}

export default function MetricCard({ label, value, subtext, tone = 'default' }) {
  const toneBorder =
    tone === 'success'
      ? 'border-l-2 border-l-[#27835B]'
      : tone === 'warning'
      ? 'border-l-2 border-l-[#C58A32]'
      : tone === 'error'
      ? 'border-l-2 border-l-[#C14F4F]'
      : ''

  return (
    <div
      className={`rounded-md border border-[#E1E5EA] bg-white p-4 ${toneBorder}`}
    >
      <div className="text-xs font-medium text-[#687586]">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202B38]">
        {value}
      </div>
      {subtext && (
        <div className="mt-1 text-xs text-[#687586]">{subtext}</div>
      )}
    </div>
  )
}

export default function StatusIndicator({ status }) {
  const normalized = (status || '').toUpperCase()
  let classes = 'bg-slate-100 text-[#687586] border-[#E1E5EA]'

  if (normalized === 'PASS' || normalized === 'COMPLETED' || normalized === 'AVAILABLE') {
    classes = 'bg-[#27835B]/10 text-[#27835B] border-[#27835B]/30'
  } else if (normalized === 'FAIL' || normalized === 'ERROR' || normalized === 'UNAVAILABLE') {
    classes = 'bg-[#C14F4F]/10 text-[#C14F4F] border-[#C14F4F]/30'
  } else if (normalized === 'INCONCLUSIVE' || normalized === 'WARNING') {
    classes = 'bg-[#C58A32]/10 text-[#C58A32] border-[#C58A32]/30'
  }

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${classes}`}
    >
      {normalized || 'N/A'}
    </span>
  )
}

export default function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-md border border-dashed border-[#E1E5EA] bg-white p-8 text-center">
      <h3 className="text-sm font-semibold text-[#202B38]">{title}</h3>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-xs text-[#687586]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

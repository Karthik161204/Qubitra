import { Loader2 } from 'lucide-react'

export default function LoadingState({ message = 'Processing quantum operation...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-md border border-[#E1E5EA] bg-white p-8 text-sm text-[#687586]">
      <Loader2 className="h-4 w-4 animate-spin text-[#315B85]" />
      <span>{message}</span>
    </div>
  )
}

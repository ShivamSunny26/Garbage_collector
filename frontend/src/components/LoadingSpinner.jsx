import { Loader2 } from 'lucide-react'

export default function LoadingSpinner({ size = 24 }) {
  return (
    <div className="flex items-center justify-center min-h-[200px]">
      <Loader2 size={size} className="animate-spin text-emerald-500" />
    </div>
  )
}

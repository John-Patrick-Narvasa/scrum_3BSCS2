import { AlertCircle } from 'lucide-react'

interface ModalErrorBannerProps {
  error: string | null
  details?: string
}

/**
 * Displays server or validation error messages inside a modal dialog.
 */
export default function ModalErrorBanner({ error, details }: ModalErrorBannerProps) {
  if (!error) return null

  return (
    <div
      role="alert"
      className="p-3 rounded-lg border border-maroon bg-red-50 dark:bg-red-950/30 text-maroon dark:text-red-300 text-xs space-y-1.5"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-maroon mt-0.5" />
        <span className="font-medium break-words">{error}</span>
      </div>
      {details && (
        <pre className="text-[11px] bg-white/70 dark:bg-black/20 p-2 rounded border border-maroon/20 overflow-x-auto font-mono whitespace-pre-wrap">
          {details}
        </pre>
      )}
    </div>
  )
}

'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'

export interface ToastMessage {
  type: 'ok' | 'err'
  text: string
  details?: string | string[]
}

interface ToastItem extends ToastMessage {
  id: string
}

interface ToastContextValue {
  showToast: (msg: ToastMessage) => void
  dismissToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id)
    if (existingTimer) {
      clearTimeout(existingTimer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (msg: ToastMessage) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      setToasts((prev) => [...prev.slice(-3), { ...msg, id }])

      if (msg.type === 'ok') {
        const timer = setTimeout(() => {
          dismissToast(id)
        }, 5000)
        timersRef.current.set(id, timer)
      }
    },
    [dismissToast]
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {/* Fixed bottom-right toast stack that follows scroll */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none print:hidden"
      >
        {toasts.map((t) => {
          const isOk = t.type === 'ok'
          return (
            <div
              key={t.id}
              role={isOk ? 'status' : 'alert'}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-lg shadow-lg border bg-white dark:bg-dark-card text-charcoal-text dark:text-dark-text transition-all ${
                isOk
                  ? 'border-leaf-green/40 border-l-4 border-l-leaf-green'
                  : 'border-maroon/40 border-l-4 border-l-maroon'
              }`}
            >
              {isOk ? (
                <CheckCircle2 className="w-4 h-4 text-leaf-green shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-maroon dark:text-red-400 shrink-0 mt-0.5" />
              )}

              <div className="flex-1 min-w-0 text-xs">
                <p
                  className={`font-semibold leading-snug ${
                    isOk
                      ? 'text-primary-green dark:text-leaf-green'
                      : 'text-maroon dark:text-red-300'
                  }`}
                >
                  {t.text}
                </p>
                {t.details && (
                  <p className="mt-1 text-[11px] text-muted-text dark:text-dark-muted break-words">
                    {Array.isArray(t.details) ? t.details.join(' · ') : t.details}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="p-1 -mr-1 -mt-1 rounded text-muted-text hover:text-charcoal-text dark:text-dark-muted dark:hover:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-border transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return {
      showToast: () => {},
      dismissToast: () => {},
    }
  }
  return ctx
}

/**
 * Drop-in replacement for local `[feedback, setFeedback]` state in dashboard managers.
 * Triggers a fixed bottom-right toast whenever a non-null feedback message is set,
 * while also returning `feedback` / `setFeedback` if inline dismissal is needed.
 */
export function useFeedbackToast() {
  const { showToast } = useToast()
  const [feedback, setFeedbackState] = useState<ToastMessage | null>(null)

  const setFeedback = useCallback(
    (msg: ToastMessage | null) => {
      setFeedbackState(msg)
      if (msg) {
        showToast(msg)
      }
    },
    [showToast]
  )

  return [feedback, setFeedback] as const
}

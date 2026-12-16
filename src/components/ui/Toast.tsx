'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

export type ToastInput = { title: string; emoji?: string }
type ToastItem = ToastInput & { id: number }
type ToastFn = (t: ToastInput) => void

const ToastContext = createContext<ToastFn>(() => {})

export function useToast(): { toast: ToastFn } {
  return { toast: useContext(ToastContext) }
}

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const toast = useCallback<ToastFn>((t) => {
    const id = nextId++
    setItems((prev) => [...prev, { ...t, id }])
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3500)
  }, [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 md:bottom-6">
        {items.map((i) => (
          <div key={i.id} className="sticker !transform-none animate-[toast-in_0.25s_ease-out] px-4 py-2 font-display motion-reduce:animate-none">
            {i.emoji && <span className="mr-2">{i.emoji}</span>}{i.title}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

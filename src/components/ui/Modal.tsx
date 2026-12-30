'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { nextTrapIndex } from './focus'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export type ModalProps = { open: boolean; onClose: () => void; title: string; size?: 'md' | 'lg'; children: ReactNode }

export function Modal({ open, onClose, title, size = 'md', children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null)

  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current
    dialog?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onCloseRef.current(); return }
      if (e.key !== 'Tab' || !dialog) return
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
      const idx = nextTrapIndex(items.length, items.indexOf(document.activeElement as HTMLElement), e.shiftKey)
      if (idx === null) return
      e.preventDefault()
      if (idx === -1) dialog.focus(); else items[idx].focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`sticker !transform-none max-h-[90vh] w-full ${size === 'lg' ? 'max-w-2xl' : 'max-w-md'} overflow-auto p-6 outline-none`}
      >
        <h2 className="font-display mb-3 text-2xl">{title}</h2>
        {children}
      </div>
    </div>
  )
}

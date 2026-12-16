'use client'

import { useId, useState, type ReactNode } from 'react'

export type TooltipProps = { label: string; children: ReactNode; className?: string }

export function Tooltip({ label, children, className = '' }: TooltipProps) {
  const [show, setShow] = useState(false)
  const id = useId()
  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
      aria-describedby={show ? id : undefined}
    >
      {children}
      {show && (
        <span id={id} role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-1 text-xs text-white shadow-lg">
          {label}
        </span>
      )}
    </span>
  )
}

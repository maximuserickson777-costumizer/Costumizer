import type { HTMLAttributes } from 'react'

export type CardProps = HTMLAttributes<HTMLDivElement> & { hoverable?: boolean }

export function Card({ hoverable = false, className = '', ...props }: CardProps) {
  return <div className={`${hoverable ? 'sticker' : 'sticker !transform-none'} p-5 ${className}`} {...props} />
}

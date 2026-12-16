import type { ButtonHTMLAttributes } from 'react'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

const VARIANTS = {
  primary: 'bg-candy text-ink hover:brightness-105',
  secondary: 'bg-lilac/40 text-ink hover:bg-lilac/60',
  ghost: 'bg-transparent text-ink hover:bg-lilac/20',
  danger: 'bg-red-100 text-red-700 hover:bg-red-200',
}

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }: ButtonProps) {
  const pad = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-5 py-2.5'
  return (
    <button
      type={type}
      className={`font-display inline-flex items-center justify-center gap-2 rounded-full font-semibold shadow-[0_3px_0_rgb(59_47_92/0.15)] transition active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${pad} ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

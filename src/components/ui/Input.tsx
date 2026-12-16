import { useId, type InputHTMLAttributes } from 'react'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-semibold">{label}</label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30 ${className}`}
        {...props}
      />
      {error && <p id={`${inputId}-error`} role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

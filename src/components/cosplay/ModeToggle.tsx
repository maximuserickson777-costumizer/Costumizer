import type { ItemMode } from '@/lib/domain/types'

export type ModeToggleProps = { mode: ItemMode; onChange: (m: ItemMode) => void; label?: string; disabled?: boolean }

const OPTIONS: { value: ItemMode; text: string }[] = [
  { value: 'buy', text: '🛒 Buy' },
  { value: 'make', text: '🪡 Make' },
]

/** Cute pill switch: 🛒 Buy | 🪡 Make. */
export function ModeToggle({ mode, onChange, label = 'How will you get this?', disabled }: ModeToggleProps) {
  return (
    <div role="group" aria-label={label} className="relative inline-grid grid-cols-2 rounded-full border-2 border-ink/15 bg-white p-0.5 text-sm font-semibold">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-transform duration-200 motion-reduce:transition-none ${mode === 'make' ? 'translate-x-full bg-lilac/50' : 'bg-butter/70'}`}
      />
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={disabled}
          aria-pressed={mode === o.value}
          onClick={() => { if (mode !== o.value) onChange(o.value) }}
          className="relative z-10 whitespace-nowrap rounded-full px-3 py-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
        >
          {o.text}
        </button>
      ))}
    </div>
  )
}

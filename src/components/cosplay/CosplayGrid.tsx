import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '@/components/ui/Button'
import { coverUrl } from '@/lib/data/storage'
import type { CosplaySummary } from '@/lib/domain/types'
import { CosplayBubble } from './CosplayBubble'
import { CosplayCard } from './CosplayCard'

export type ViewMode = 'cards' | 'bubbles'

export function CosplayGrid({
  cosplays, view, sb, currency, onToggleFavourite, hasAny,
}: {
  cosplays: CosplaySummary[]
  view: ViewMode
  sb: SupabaseClient
  currency: string
  onToggleFavourite: (c: CosplaySummary) => void
  hasAny: boolean
}) {
  if (cosplays.length === 0) {
    return (
      <div className="sticker !transform-none flex flex-col items-center gap-3 p-10 text-center">
        <div aria-hidden="true" className="text-6xl">{hasAny ? '🔍' : '🧵👗✨'}</div>
        <p className="font-display text-2xl">
          {hasAny ? 'No cosplays match those filters 🫧' : 'No cosplays yet — who are you becoming next? ✨'}
        </p>
        {!hasAny && (
          <Link href="/cosplays/new"><Button>New cosplay</Button></Link>
        )}
      </div>
    )
  }
  if (view === 'bubbles') {
    return (
      <ul className="flex flex-wrap gap-5 pb-10 pt-2">
        {cosplays.map((c) => (
          <li key={c.id}><CosplayBubble cosplay={c} coverUrl={coverUrl(sb, c.cover_image_path)} /></li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {cosplays.map((c) => (
        <li key={c.id} className="flex">
          <div className="flex w-full flex-col">
            <CosplayCard cosplay={c} coverUrl={coverUrl(sb, c.cover_image_path)} onToggleFavourite={onToggleFavourite} currency={currency} />
          </div>
        </li>
      ))}
    </ul>
  )
}

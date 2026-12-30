import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '@/components/ui/Button'
import { coverUrl } from '@/lib/data/storage'
import type { SortKey } from '@/lib/domain/sort-filter'
import type { CosplaySummary } from '@/lib/domain/types'
import { CosplayBubble } from './CosplayBubble'
import { CosplayCard } from './CosplayCard'
import { CosplayListView } from './CosplayListView'

export type ViewMode = 'cards' | 'bubbles' | 'list'

export function CosplayGrid({
  cosplays, view, sb, currency, onToggleFavourite, hasAny, sortKey = 'progress',
}: {
  cosplays: CosplaySummary[]
  view: ViewMode
  sb: SupabaseClient
  currency: string
  onToggleFavourite: (c: CosplaySummary) => void
  hasAny: boolean
  sortKey?: SortKey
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
  if (view === 'list') {
    return (
      <CosplayListView
        cosplays={cosplays}
        sb={sb}
        currency={currency}
        sortKey={sortKey}
        onToggleFavourite={onToggleFavourite}
      />
    )
  }
  if (view === 'bubbles') {
    return (
      <ul className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 pb-10 pt-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {cosplays.map((c) => (
          <li key={c.id}>
            <CosplayBubble cosplay={c} coverUrl={coverUrl(sb, c.cover_image_path)} size="lg" sortKey={sortKey} currency={currency} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {cosplays.map((c) => (
        <li key={c.id} className="flex">
          <div className="flex w-full flex-col">
            <CosplayCard
              cosplay={c}
              coverUrl={coverUrl(sb, c.cover_image_path)}
              onToggleFavourite={onToggleFavourite}
              currency={currency}
              sortKey={sortKey}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

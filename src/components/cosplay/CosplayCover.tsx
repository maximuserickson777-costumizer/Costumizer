/* eslint-disable @next/next/no-img-element */
import { initialOf } from '@/lib/data/cosplay-helpers'
import { frameImageStyle } from '@/lib/domain/image-frame'
import type { ImageFrame } from '@/lib/domain/types'

const GRADIENTS = [
  'linear-gradient(135deg,#ffb3dc,#d6c8ff)',
  'linear-gradient(135deg,#b8e8ff,#c9f5e4)',
  'linear-gradient(135deg,#ffe9a8,#ffc2e2)',
  'linear-gradient(135deg,#d6c8ff,#b8e8ff)',
]

function gradientFor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return GRADIENTS[h % GRADIENTS.length]
}

/** Cover picture, or a pastel gradient with the character's initial. Fills its parent. */
export function CosplayCover({
  url,
  name,
  frame,
  className = '',
}: {
  url: string | null
  name: string
  frame?: ImageFrame | null
  className?: string
}) {
  if (url) {
    return (
      <img
        src={url}
        alt=""
        style={frameImageStyle(frame)}
        className={`h-full w-full object-cover ${className}`}
      />
    )
  }
  return (
    <div
      aria-hidden="true"
      className={`font-display flex h-full w-full items-center justify-center text-4xl font-bold text-white/90 ${className}`}
      style={{ background: gradientFor(name) }}
    >
      {initialOf(name)}
    </div>
  )
}

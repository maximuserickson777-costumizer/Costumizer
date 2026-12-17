const COLORS = ['#ff8fc7', '#b8a4ff', '#8fe3c8', '#8fd3ff', '#ffe08f', '#ffb38f']

let enabled = true
/** Turn confetti on/off (user preference). Toasts are unaffected. */
export function setCelebrationsEnabled(on: boolean) { enabled = on }

/** Pastel confetti. Silent when the user prefers reduced motion or outside a browser. */
export async function celebrate(kind: 'small' | 'big'): Promise<void> {
  if (typeof window === 'undefined' || !enabled) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const { default: confetti } = await import('canvas-confetti')
  const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 100 }
  if (kind === 'small') {
    confetti({ ...base, particleCount: 40, spread: 60, startVelocity: 30, origin: { y: 0.7 } })
    return
  }
  const burst = (ratio: number, o: Record<string, unknown>) => confetti({ ...base, origin: { y: 0.65 }, particleCount: Math.floor(200 * ratio), ...o })
  burst(0.25, { spread: 26, startVelocity: 55 })
  burst(0.2, { spread: 60 })
  burst(0.35, { spread: 100, decay: 0.91, scalar: 0.9 })
  burst(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 })
  burst(0.1, { spread: 120, startVelocity: 45 })
  setTimeout(() => {
    confetti({ ...base, particleCount: 60, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } })
    confetti({ ...base, particleCount: 60, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } })
  }, 250)
}

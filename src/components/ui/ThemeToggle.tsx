'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { updateProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/client'

export const THEME_KEY = 'costumizer.theme'
const THEME_EVENT = 'costumizer:theme'

const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb)
  window.addEventListener(THEME_EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(THEME_EVENT, cb)
  }
}

const getSnapshot = () => {
  try { return localStorage.getItem(THEME_KEY) } catch { return null }
}
const getServerSnapshot = () => null

function applyTheme(dark: boolean) {
  if (typeof document === 'undefined') return
  if (dark) document.documentElement.setAttribute('data-theme', 'dark')
  else document.documentElement.removeAttribute('data-theme')
}

export function ThemeToggle({ initialTheme }: { initialTheme?: 'light' | 'dark' | 'system' }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const pref = stored || initialTheme || 'light'
  const dark = pref === 'dark' || (pref === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    applyTheme(dark)
  }, [dark])

  function toggle() {
    const nextMode = dark ? 'light' : 'dark'
    applyTheme(!dark)
    try { localStorage.setItem(THEME_KEY, nextMode) } catch { /* ignore */ }
    window.dispatchEvent(new Event(THEME_EVENT))
    const sb = createClient()
    void updateProfile(sb, { theme: nextMode }).catch(() => undefined)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode ☀️' : 'Midnight craft mode 🌙'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  )
}

'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { validateCoverFile } from '@/lib/data/cosplay-helpers'

export function CoverUpload({ file, onChange, name }: { file: File | null; onChange: (f: File | null) => void; name: string }) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">Cover picture</label>
      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-ink/15 bg-lilac/20">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={`Preview of ${name || 'cosplay'} cover`} className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-3xl">📸</span>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <input
            id={id}
            type="file"
            accept="image/*"
            className="text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-lilac/40 file:px-4 file:py-2 file:font-semibold file:text-ink hover:file:bg-lilac/60"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              if (!f) { setError(null); onChange(null); return }
              const problem = validateCoverFile(f)
              if (problem) { setError(problem); e.target.value = ''; onChange(null); return }
              setError(null)
              onChange(f)
            }}
          />
          <p className="text-xs text-ink/60">Images only, up to 5 MB.</p>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  )
}

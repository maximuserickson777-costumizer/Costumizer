import { NextResponse, type NextRequest } from 'next/server'
import { searchConDirectory, type ConTag, type DirectoryConvention } from '@/lib/domain/con-directory'
import { createClient } from '@/lib/supabase/server'

const CON_KEYWORDS = /\b(comic|con|expo|anime|cosplay|gaming|fanx|matsuri|festival|fest|convention)\b/i

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'").trim()
}

function extractLocation(snippet: string): string {
  // Match common Wikipedia phrasing: "held in City, State" or "in City, Country"
  const m = /\b(?:held|takes place|located|in)\s+([A-Z][A-Za-z.\- ]{1,24},\s*[A-Z][A-Za-z.\- ]{1,20})\b/.exec(snippet)
  return m ? m[1].trim() : 'See event site'
}

async function searchWikipediaCons(q: string): Promise<DirectoryConvention[]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const searchQuery = CON_KEYWORDS.test(q) ? q : `${q} comic con OR anime convention OR fan expo`
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQuery)}&srlimit=8&format=json&origin=*`
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Costumizer/1.0 (https://www.costumizer.com)' },
    })
    if (!res.ok) return []
    const json = (await res.json()) as {
      query?: { search?: { pageid: number; title: string; snippet: string }[] }
    }
    const hits = json.query?.search ?? []
    const results: DirectoryConvention[] = []
    for (const hit of hits) {
      const snippet = stripHtml(hit.snippet)
      if (!CON_KEYWORDS.test(hit.title) && !/\b(convention|comic con|fan expo|anime)\b/i.test(snippet)) continue
      if (/^List of /i.test(hit.title)) continue
      const tags: ConTag[] = []
      if (/fan expo/i.test(hit.title + ' ' + snippet)) tags.push('Fan Expo')
      if (/anime|manga|otaku|matsuri/i.test(hit.title + ' ' + snippet)) tags.push('Anime')
      if (/comic/i.test(hit.title + ' ' + snippet)) tags.push('Comic Con')
      if (/gam(e|ing)|esports/i.test(hit.title + ' ' + snippet)) tags.push('Gaming')
      if (tags.length === 0) tags.push('Pop Culture')
      results.push({
        id: `wiki-${hit.pageid}`,
        name: hit.title,
        location: extractLocation(snippet),
        country: '',
        typicalMonth: 6,
        typicalDay: 15,
        durationDays: 3,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
        tags,
        source: 'web',
        summary: snippet.slice(0, 140),
      })
    }
    return results
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

export async function GET(request: NextRequest) {
  const sb = await createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const q = (request.nextUrl.searchParams.get('q') ?? '').trim()
  const rawTag = request.nextUrl.searchParams.get('tag') ?? 'all'
  const tag = (['Comic Con', 'Fan Expo', 'Anime', 'Gaming', 'Pop Culture'].includes(rawTag) ? rawTag : 'all') as ConTag | 'all'
  const includeWeb = request.nextUrl.searchParams.get('web') === '1'

  const directory = searchConDirectory(q, tag).map((c) => ({ ...c, source: 'directory' as const }))
  let web: DirectoryConvention[] = []
  if (includeWeb && q.length >= 3) {
    const rawWeb = await searchWikipediaCons(q)
    const seen = new Set(directory.map((d) => d.name.toLowerCase()))
    web = rawWeb.filter((w) => !seen.has(w.name.toLowerCase()))
  }

  return NextResponse.json({ results: [...directory, ...web] })
}

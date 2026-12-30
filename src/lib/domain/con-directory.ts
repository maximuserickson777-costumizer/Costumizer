export type ConTag = 'Comic Con' | 'Fan Expo' | 'Anime' | 'Gaming' | 'Pop Culture'

export interface DirectoryConvention {
  id: string
  name: string
  location: string
  country: string
  /** 1-12 typical month */
  typicalMonth: number
  /** Typical day-of-month for default estimate */
  typicalDay: number
  /** Typical duration in days */
  durationDays: number
  url: string
  tags: ConTag[]
  source?: 'directory' | 'web'
  summary?: string
}

export const CON_TAGS: ConTag[] = ['Comic Con', 'Fan Expo', 'Anime', 'Gaming', 'Pop Culture']

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function monthLabel(month: number): string {
  return MONTH_NAMES[Math.max(0, Math.min(11, month - 1))] ?? 'TBA'
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Estimate the next upcoming occurrence (YYYY-MM-DD) for a convention's typical month/day. */
export function estimateNextDates(
  typicalMonth: number,
  typicalDay: number,
  durationDays: number,
  now: Date = new Date(),
): { start_date: string; end_date: string } {
  const thisYear = now.getFullYear()
  const candidate = new Date(thisYear, typicalMonth - 1, typicalDay)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const year = candidate >= today ? thisYear : thisYear + 1
  const start = new Date(year, typicalMonth - 1, typicalDay)
  const end = new Date(year, typicalMonth - 1, typicalDay + Math.max(0, durationDays - 1))
  return {
    start_date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    end_date: `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
  }
}

export const CON_DIRECTORY: DirectoryConvention[] = [
  // Flagship Comic Cons & Pop Culture
  { id: 'sdcc', name: 'San Diego Comic-Con', location: 'San Diego, CA', country: 'USA', typicalMonth: 7, typicalDay: 24, durationDays: 4, url: 'https://www.comic-con.org/cc/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'nycc', name: 'New York Comic Con', location: 'New York, NY', country: 'USA', typicalMonth: 10, typicalDay: 9, durationDays: 4, url: 'https://www.newyorkcomiccon.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'dragon-con', name: 'Dragon Con', location: 'Atlanta, GA', country: 'USA', typicalMonth: 9, typicalDay: 3, durationDays: 5, url: 'https://www.dragoncon.org/', tags: ['Pop Culture', 'Comic Con', 'Gaming'] },
  { id: 'eccc', name: 'Emerald City Comic Con', location: 'Seattle, WA', country: 'USA', typicalMonth: 3, typicalDay: 6, durationDays: 4, url: 'https://www.emeraldcitycomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'c2e2', name: 'C2E2 (Chicago Comic & Entertainment Expo)', location: 'Chicago, IL', country: 'USA', typicalMonth: 4, typicalDay: 11, durationDays: 3, url: 'https://www.c2e2.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'wondercon', name: 'WonderCon', location: 'Anaheim, CA', country: 'USA', typicalMonth: 3, typicalDay: 28, durationDays: 3, url: 'https://www.comic-con.org/wc/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'megacon-orlando', name: 'MEGACON Orlando', location: 'Orlando, FL', country: 'USA', typicalMonth: 2, typicalDay: 6, durationDays: 4, url: 'https://fanexpohq.com/megaconorlando/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'rccc', name: 'Rose City Comic Con', location: 'Portland, OR', country: 'USA', typicalMonth: 9, typicalDay: 5, durationDays: 3, url: 'https://rosecitycomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'awesome-con', name: 'Awesome Con', location: 'Washington, DC', country: 'USA', typicalMonth: 4, typicalDay: 4, durationDays: 3, url: 'https://awesome-con.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'lacomiccon', name: 'Los Angeles Comic Con', location: 'Los Angeles, CA', country: 'USA', typicalMonth: 10, typicalDay: 4, durationDays: 3, url: 'https://www.comicconla.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'fanx-slc', name: 'FanX Salt Lake Pop Culture & Comic Convention', location: 'Salt Lake City, UT', country: 'USA', typicalMonth: 9, typicalDay: 25, durationDays: 3, url: 'https://fanxsaltlake.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'comicpalooza', name: 'Comicpalooza', location: 'Houston, TX', country: 'USA', typicalMonth: 5, typicalDay: 23, durationDays: 3, url: 'https://www.comicpalooza.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'planet-comicon', name: 'Planet Comicon Kansas City', location: 'Kansas City, MO', country: 'USA', typicalMonth: 3, typicalDay: 21, durationDays: 3, url: 'https://planetcomicon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'phoenix-fan-fusion', name: 'Phoenix Fan Fusion', location: 'Phoenix, AZ', country: 'USA', typicalMonth: 6, typicalDay: 6, durationDays: 3, url: 'https://phoenixfanfusion.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'motor-city', name: 'Motor City Comic Con', location: 'Novi / Detroit, MI', country: 'USA', typicalMonth: 5, typicalDay: 16, durationDays: 3, url: 'https://motorcitycomiccon.com/', tags: ['Comic Con'] },
  { id: 'indiana-comic-con', name: 'Indiana Comic Convention', location: 'Indianapolis, IN', country: 'USA', typicalMonth: 3, typicalDay: 14, durationDays: 3, url: 'https://indianacomicconvention.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'terrificon', name: 'TerrifiCon', location: 'Uncasville, CT', country: 'USA', typicalMonth: 8, typicalDay: 8, durationDays: 3, url: 'https://www.terrificon.com/', tags: ['Comic Con'] },
  { id: 'baltimore-cc', name: 'Baltimore Comic-Con', location: 'Baltimore, MD', country: 'USA', typicalMonth: 10, typicalDay: 17, durationDays: 3, url: 'https://baltimorecomiccon.com/', tags: ['Comic Con'] },
  { id: 'florida-supercon', name: 'Florida Supercon', location: 'Miami Beach, FL', country: 'USA', typicalMonth: 7, typicalDay: 18, durationDays: 3, url: 'https://www.floridasupercon.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'rhode-island-cc', name: 'Rhode Island Comic Con', location: 'Providence, RI', country: 'USA', typicalMonth: 11, typicalDay: 7, durationDays: 3, url: 'https://www.ricomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'heroescon', name: 'HeroesCon', location: 'Charlotte, NC', country: 'USA', typicalMonth: 6, typicalDay: 20, durationDays: 3, url: 'https://www.heroesonline.com/heroescon/', tags: ['Comic Con'] },
  { id: 'steel-city-con', name: 'Steel City Con', location: 'Monroeville / Pittsburgh, PA', country: 'USA', typicalMonth: 8, typicalDay: 8, durationDays: 3, url: 'https://www.steelcitycon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'pensacon', name: 'Pensacon', location: 'Pensacola, FL', country: 'USA', typicalMonth: 2, typicalDay: 14, durationDays: 3, url: 'https://pensacon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'tampa-bay-cc', name: 'Tampa Bay Comic Convention', location: 'Tampa, FL', country: 'USA', typicalMonth: 8, typicalDay: 1, durationDays: 3, url: 'https://tampabaycomicconvention.com/', tags: ['Comic Con', 'Pop Culture'] },

  // Fan Expo Circuit
  { id: 'fan-expo-canada', name: 'FAN EXPO Canada', location: 'Toronto, ON', country: 'Canada', typicalMonth: 8, typicalDay: 21, durationDays: 4, url: 'https://fanexpohq.com/fanexpocanada/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'fan-expo-dallas', name: 'FAN EXPO Dallas', location: 'Dallas, TX', country: 'USA', typicalMonth: 5, typicalDay: 30, durationDays: 3, url: 'https://fanexpohq.com/fanexpodallas/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-chicago', name: 'FAN EXPO Chicago', location: 'Rosemont / Chicago, IL', country: 'USA', typicalMonth: 8, typicalDay: 15, durationDays: 3, url: 'https://fanexpohq.com/fanexpochicago/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-boston', name: 'FAN EXPO Boston', location: 'Boston, MA', country: 'USA', typicalMonth: 8, typicalDay: 8, durationDays: 3, url: 'https://fanexpohq.com/fanexpoboston/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-denver', name: 'FAN EXPO Denver', location: 'Denver, CO', country: 'USA', typicalMonth: 7, typicalDay: 3, durationDays: 4, url: 'https://fanexpohq.com/fanexpodenver/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-philly', name: 'FAN EXPO Philadelphia', location: 'Philadelphia, PA', country: 'USA', typicalMonth: 5, typicalDay: 16, durationDays: 3, url: 'https://fanexpohq.com/fanexpophiladelphia/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-sf', name: 'FAN EXPO San Francisco', location: 'San Francisco, CA', country: 'USA', typicalMonth: 11, typicalDay: 28, durationDays: 3, url: 'https://fanexpohq.com/fanexposanfrancisco/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-nola', name: 'FAN EXPO New Orleans', location: 'New Orleans, LA', country: 'USA', typicalMonth: 1, typicalDay: 10, durationDays: 3, url: 'https://fanexpohq.com/fanexponeworleans/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-cleveland', name: 'FAN EXPO Cleveland', location: 'Cleveland, OH', country: 'USA', typicalMonth: 3, typicalDay: 21, durationDays: 3, url: 'https://fanexpohq.com/fanexpocleveland/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-portland', name: 'FAN EXPO Portland', location: 'Portland, OR', country: 'USA', typicalMonth: 1, typicalDay: 24, durationDays: 3, url: 'https://fanexpohq.com/fanexpoportland/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-vancouver', name: 'FAN EXPO Vancouver', location: 'Vancouver, BC', country: 'Canada', typicalMonth: 2, typicalDay: 21, durationDays: 3, url: 'https://fanexpohq.com/fanexpovancouver/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'calgary-expo', name: 'Calgary Comic & Entertainment Expo', location: 'Calgary, AB', country: 'Canada', typicalMonth: 4, typicalDay: 24, durationDays: 4, url: 'https://fanexpohq.com/calgaryexpo/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },

  // GalaxyCon Circuit
  { id: 'galaxycon-richmond', name: 'GalaxyCon Richmond', location: 'Richmond, VA', country: 'USA', typicalMonth: 3, typicalDay: 27, durationDays: 4, url: 'https://galaxycon.com/pages/galaxycon-richmond', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-raleigh', name: 'GalaxyCon Raleigh', location: 'Raleigh, NC', country: 'USA', typicalMonth: 7, typicalDay: 24, durationDays: 4, url: 'https://galaxycon.com/pages/galaxycon-raleigh', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-columbus', name: 'GalaxyCon Columbus', location: 'Columbus, OH', country: 'USA', typicalMonth: 12, typicalDay: 5, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-columbus', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-austin', name: 'GalaxyCon Austin', location: 'Austin, TX', country: 'USA', typicalMonth: 8, typicalDay: 29, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-austin', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-sanjose', name: 'GalaxyCon San Jose', location: 'San Jose, CA', country: 'USA', typicalMonth: 8, typicalDay: 15, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-san-jose', tags: ['Comic Con', 'Pop Culture', 'Anime'] },

  // Major Anime Conventions
  { id: 'anime-expo', name: 'Anime Expo (AX)', location: 'Los Angeles, CA', country: 'USA', typicalMonth: 7, typicalDay: 3, durationDays: 4, url: 'https://www.anime-expo.org/', tags: ['Anime', 'Pop Culture'] },
  { id: 'otakon', name: 'Otakon', location: 'Washington, DC', country: 'USA', typicalMonth: 8, typicalDay: 8, durationDays: 3, url: 'https://www.otakon.com/', tags: ['Anime'] },
  { id: 'anime-nyc', name: 'Anime NYC', location: 'New York, NY', country: 'USA', typicalMonth: 8, typicalDay: 21, durationDays: 4, url: 'https://animenyc.com/', tags: ['Anime'] },
  { id: 'sakura-con', name: 'Sakura-Con', location: 'Seattle, WA', country: 'USA', typicalMonth: 4, typicalDay: 18, durationDays: 3, url: 'https://sakuracon.org/', tags: ['Anime'] },
  { id: 'acen', name: 'Anime Central (ACen)', location: 'Rosemont / Chicago, IL', country: 'USA', typicalMonth: 5, typicalDay: 16, durationDays: 3, url: 'https://www.acen.org/', tags: ['Anime'] },
  { id: 'katsucon', name: 'Katsucon', location: 'National Harbor, MD', country: 'USA', typicalMonth: 2, typicalDay: 14, durationDays: 3, url: 'https://www.katsucon.org/', tags: ['Anime'] },
  { id: 'anime-boston', name: 'Anime Boston', location: 'Boston, MA', country: 'USA', typicalMonth: 5, typicalDay: 23, durationDays: 3, url: 'https://www.animeboston.com/', tags: ['Anime'] },
  { id: 'fanimecon', name: 'FanimeCon', location: 'San Jose, CA', country: 'USA', typicalMonth: 5, typicalDay: 23, durationDays: 4, url: 'https://www.fanime.com/', tags: ['Anime'] },
  { id: 'momocon', name: 'MomoCon', location: 'Atlanta, GA', country: 'USA', typicalMonth: 5, typicalDay: 22, durationDays: 4, url: 'https://www.momocon.com/', tags: ['Anime', 'Gaming', 'Pop Culture'] },
  { id: 'awa', name: 'Anime Weekend Atlanta (AWA)', location: 'Atlanta, GA', country: 'USA', typicalMonth: 12, typicalDay: 12, durationDays: 4, url: 'https://awa-con.com/', tags: ['Anime'] },
  { id: 'colossalcon', name: 'Colossalcon', location: 'Sandusky, OH', country: 'USA', typicalMonth: 5, typicalDay: 29, durationDays: 4, url: 'https://colossalcon.com/', tags: ['Anime'] },
  { id: 'holmat', name: 'Holiday Matsuri (HolMat)', location: 'Orlando, FL', country: 'USA', typicalMonth: 12, typicalDay: 19, durationDays: 3, url: 'https://holidaymatsuri.com/', tags: ['Anime', 'Pop Culture'] },
  { id: 'anime-matsuri', name: 'Anime Matsuri', location: 'Houston, TX', country: 'USA', typicalMonth: 7, typicalDay: 10, durationDays: 4, url: 'https://www.animematsuri.com/', tags: ['Anime'] },
  { id: 'youmacon', name: 'Youmacon', location: 'Detroit, MI', country: 'USA', typicalMonth: 10, typicalDay: 31, durationDays: 4, url: 'https://www.youmacon.com/', tags: ['Anime', 'Gaming'] },
  { id: 'anime-detour', name: 'Anime Detour', location: 'Minneapolis, MN', country: 'USA', typicalMonth: 3, typicalDay: 28, durationDays: 3, url: 'https://www.animedetour.com/', tags: ['Anime'] },
  { id: 'tekko', name: 'Tekko', location: 'Pittsburgh, PA', country: 'USA', typicalMonth: 7, typicalDay: 17, durationDays: 4, url: 'https://tekko.us/', tags: ['Anime'] },
  { id: 'anime-north', name: 'Anime North', location: 'Toronto, ON', country: 'Canada', typicalMonth: 5, typicalDay: 23, durationDays: 3, url: 'https://www.animenorth.com/', tags: ['Anime'] },
  { id: 'otakuthon', name: 'Otakuthon', location: 'Montreal, QC', country: 'Canada', typicalMonth: 8, typicalDay: 8, durationDays: 3, url: 'https://www.otakuthon.com/', tags: ['Anime'] },

  // Gaming Conventions
  { id: 'pax-east', name: 'PAX East', location: 'Boston, MA', country: 'USA', typicalMonth: 5, typicalDay: 8, durationDays: 4, url: 'https://east.paxsite.com/', tags: ['Gaming'] },
  { id: 'pax-west', name: 'PAX West', location: 'Seattle, WA', country: 'USA', typicalMonth: 8, typicalDay: 29, durationDays: 4, url: 'https://west.paxsite.com/', tags: ['Gaming'] },
  { id: 'pax-unplugged', name: 'PAX Unplugged', location: 'Philadelphia, PA', country: 'USA', typicalMonth: 11, typicalDay: 21, durationDays: 3, url: 'https://unplugged.paxsite.com/', tags: ['Gaming'] },
  { id: 'magfest', name: 'Super MAGFest', location: 'National Harbor, MD', country: 'USA', typicalMonth: 1, typicalDay: 23, durationDays: 4, url: 'https://super.magfest.org/', tags: ['Gaming', 'Pop Culture'] },
  { id: 'gen-con', name: 'Gen Con', location: 'Indianapolis, IN', country: 'USA', typicalMonth: 7, typicalDay: 31, durationDays: 4, url: 'https://www.gencon.com/', tags: ['Gaming'] },
  { id: 'twitchcon', name: 'TwitchCon', location: 'San Diego, CA', country: 'USA', typicalMonth: 10, typicalDay: 17, durationDays: 3, url: 'https://www.twitchcon.com/', tags: ['Gaming', 'Pop Culture'] },

  // International Flagships
  { id: 'mcm-london', name: 'MCM Comic Con London', location: 'London', country: 'UK', typicalMonth: 5, typicalDay: 23, durationDays: 3, url: 'https://www.mcmcomiccon.com/london/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'mcm-birmingham', name: 'MCM Comic Con Birmingham', location: 'Birmingham', country: 'UK', typicalMonth: 11, typicalDay: 28, durationDays: 3, url: 'https://www.mcmcomiccon.com/birmingham/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'japan-expo', name: 'Japan Expo Paris', location: 'Paris', country: 'France', typicalMonth: 7, typicalDay: 3, durationDays: 4, url: 'https://www.japan-expo-paris.com/', tags: ['Anime', 'Pop Culture'] },
  { id: 'dokomi', name: 'DoKomi', location: 'Düsseldorf', country: 'Germany', typicalMonth: 6, typicalDay: 6, durationDays: 3, url: 'https://www.dokomi.de/', tags: ['Anime'] },
  { id: 'gamescom', name: 'Gamescom', location: 'Cologne', country: 'Germany', typicalMonth: 8, typicalDay: 20, durationDays: 5, url: 'https://www.gamescom.global/', tags: ['Gaming'] },
  { id: 'supanova-sydney', name: 'Supanova Comic Con & Gaming Sydney', location: 'Sydney', country: 'Australia', typicalMonth: 6, typicalDay: 21, durationDays: 2, url: 'https://www.supanova.com.au/', tags: ['Comic Con', 'Gaming', 'Pop Culture'] },
  { id: 'pax-aus', name: 'PAX Aus', location: 'Melbourne', country: 'Australia', typicalMonth: 10, typicalDay: 10, durationDays: 3, url: 'https://aus.paxsite.com/', tags: ['Gaming'] },
  { id: 'comiket', name: 'Comiket (Comic Market)', location: 'Tokyo', country: 'Japan', typicalMonth: 8, typicalDay: 16, durationDays: 2, url: 'https://www.comiket.co.jp/', tags: ['Anime', 'Comic Con'] },
]

export function searchConDirectory(query: string, tag: ConTag | 'all' = 'all'): DirectoryConvention[] {
  const q = query.trim().toLowerCase()
  const terms = q.split(/\s+/).filter(Boolean)
  return CON_DIRECTORY.filter((con) => {
    if (tag !== 'all' && !con.tags.includes(tag)) return false
    if (terms.length === 0) return true
    const haystack = `${con.name} ${con.location} ${con.country} ${monthLabel(con.typicalMonth)} ${con.tags.join(' ')}`.toLowerCase()
    return terms.every((t) => haystack.includes(t))
  })
}

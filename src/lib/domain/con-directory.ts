export type ConTag = 'Comic Con' | 'Fan Expo' | 'Anime' | 'Gaming' | 'Pop Culture'

export interface DirectoryConvention {
  id: string
  name: string
  venue?: string
  location: string
  country: string
  /** Verified 2027 start/end dates (YYYY-MM-DD) when published by organizers */
  start2027?: string
  end2027?: string
  /** 1-12 typical month (fallback when exact 2027 dates are still TBA) */
  typicalMonth: number
  typicalDay: number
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

export function formatConLocation(con: Pick<DirectoryConvention, 'venue' | 'location' | 'country'>): string {
  const city = con.country && con.country !== 'USA' && !con.location.includes(con.country)
    ? `${con.location}, ${con.country}`
    : con.location
  return con.venue ? `${con.venue} — ${city}` : city
}

/** Return verified 2027 dates when available (and not yet passed), otherwise estimate the next upcoming occurrence. */
export function resolveConventionDates(
  con: Pick<DirectoryConvention, 'start2027' | 'end2027' | 'typicalMonth' | 'typicalDay' | 'durationDays'>,
  now: Date = new Date(),
): { start_date: string; end_date: string; confirmed2027: boolean } {
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  if (con.start2027 && con.end2027 && con.end2027 >= todayStr) {
    return { start_date: con.start2027, end_date: con.end2027, confirmed2027: true }
  }
  const est = estimateNextDates(con.typicalMonth, con.typicalDay, con.durationDays, now)
  return { ...est, confirmed2027: false }
}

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
  // Verified 2027 Flagship Comic Cons & Pop Culture
  { id: 'sdcc', name: 'San Diego Comic-Con 2027', venue: 'San Diego Convention Center', location: 'San Diego, CA', country: 'USA', start2027: '2027-07-22', end2027: '2027-07-25', typicalMonth: 7, typicalDay: 22, durationDays: 4, url: 'https://www.comic-con.org/cc/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'nycc', name: 'New York Comic Con 2027', venue: 'Javits Center', location: 'New York, NY', country: 'USA', start2027: '2027-10-07', end2027: '2027-10-10', typicalMonth: 10, typicalDay: 7, durationDays: 4, url: 'https://www.newyorkcomiccon.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'dragon-con', name: 'Dragon Con 2027', venue: 'Downtown Hotels / Peachtree Center', location: 'Atlanta, GA', country: 'USA', start2027: '2027-09-02', end2027: '2027-09-06', typicalMonth: 9, typicalDay: 2, durationDays: 5, url: 'https://www.dragoncon.org/', tags: ['Pop Culture', 'Comic Con', 'Gaming'] },
  { id: 'eccc', name: 'Emerald City Comic Con 2027', venue: 'Seattle Convention Center', location: 'Seattle, WA', country: 'USA', start2027: '2027-03-04', end2027: '2027-03-07', typicalMonth: 3, typicalDay: 4, durationDays: 4, url: 'https://www.emeraldcitycomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'wondercon', name: 'WonderCon 2027', venue: 'Anaheim Convention Center', location: 'Anaheim, CA', country: 'USA', start2027: '2027-03-26', end2027: '2027-03-28', typicalMonth: 3, typicalDay: 26, durationDays: 3, url: 'https://www.comic-con.org/wc/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'c2e2', name: 'C2E2 2027 (Chicago Comic & Entertainment Expo)', venue: 'McCormick Place', location: 'Chicago, IL', country: 'USA', start2027: '2027-04-30', end2027: '2027-05-02', typicalMonth: 4, typicalDay: 30, durationDays: 3, url: 'https://www.c2e2.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'megacon-orlando', name: 'MEGACON Orlando 2027', venue: 'Orange County Convention Center', location: 'Orlando, FL', country: 'USA', start2027: '2027-05-20', end2027: '2027-05-23', typicalMonth: 5, typicalDay: 20, durationDays: 4, url: 'https://fanexpohq.com/megaconorlando/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'rccc', name: 'Rose City Comic Con 2027', venue: 'Oregon Convention Center', location: 'Portland, OR', country: 'USA', start2027: '2027-09-10', end2027: '2027-09-12', typicalMonth: 9, typicalDay: 10, durationDays: 3, url: 'https://rosecitycomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'awesome-con', name: 'Awesome Con 2027', venue: 'Walter E. Washington Convention Center', location: 'Washington, DC', country: 'USA', start2027: '2027-04-23', end2027: '2027-04-25', typicalMonth: 4, typicalDay: 23, durationDays: 3, url: 'https://awesome-con.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'planet-comicon', name: 'Planet Comicon Kansas City 2027', venue: 'Bartle Hall Convention Center', location: 'Kansas City, MO', country: 'USA', start2027: '2027-04-02', end2027: '2027-04-04', typicalMonth: 4, typicalDay: 2, durationDays: 3, url: 'https://planetcomicon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'comicpalooza', name: 'Comicpalooza 2027', venue: 'George R. Brown Convention Center', location: 'Houston, TX', country: 'USA', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://www.comicpalooza.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'phoenix-fan-fusion', name: 'Phoenix Fan Fusion 2027', venue: 'Phoenix Convention Center', location: 'Phoenix, AZ', country: 'USA', start2027: '2027-06-04', end2027: '2027-06-06', typicalMonth: 6, typicalDay: 4, durationDays: 3, url: 'https://phoenixfanfusion.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'lacomiccon', name: 'Los Angeles Comic Con', venue: 'Los Angeles Convention Center', location: 'Los Angeles, CA', country: 'USA', typicalMonth: 10, typicalDay: 1, durationDays: 3, url: 'https://www.comicconla.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'fanx-slc', name: 'FanX Salt Lake Pop Culture & Comic Convention', venue: 'Salt Palace Convention Center', location: 'Salt Lake City, UT', country: 'USA', typicalMonth: 9, typicalDay: 24, durationDays: 3, url: 'https://fanxsaltlake.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'motor-city', name: 'Motor City Comic Con', venue: 'Suburban Collection Showplace', location: 'Novi / Detroit, MI', country: 'USA', typicalMonth: 5, typicalDay: 14, durationDays: 3, url: 'https://motorcitycomiccon.com/', tags: ['Comic Con'] },
  { id: 'indiana-comic-con', name: 'Indiana Comic Convention', venue: 'Indiana Convention Center', location: 'Indianapolis, IN', country: 'USA', typicalMonth: 3, typicalDay: 12, durationDays: 3, url: 'https://indianacomicconvention.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'terrificon', name: 'TerrifiCon', venue: 'Mohegan Sun', location: 'Uncasville, CT', country: 'USA', typicalMonth: 8, typicalDay: 6, durationDays: 3, url: 'https://www.terrificon.com/', tags: ['Comic Con'] },
  { id: 'baltimore-cc', name: 'Baltimore Comic-Con', venue: 'Baltimore Convention Center', location: 'Baltimore, MD', country: 'USA', typicalMonth: 10, typicalDay: 15, durationDays: 3, url: 'https://baltimorecomiccon.com/', tags: ['Comic Con'] },
  { id: 'florida-supercon', name: 'Florida Supercon', venue: 'Miami Beach Convention Center', location: 'Miami Beach, FL', country: 'USA', typicalMonth: 7, typicalDay: 16, durationDays: 3, url: 'https://www.floridasupercon.com/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'rhode-island-cc', name: 'Rhode Island Comic Con', venue: 'Rhode Island Convention Center', location: 'Providence, RI', country: 'USA', typicalMonth: 11, typicalDay: 5, durationDays: 3, url: 'https://www.ricomiccon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'heroescon', name: 'HeroesCon', venue: 'Charlotte Convention Center', location: 'Charlotte, NC', country: 'USA', typicalMonth: 6, typicalDay: 18, durationDays: 3, url: 'https://www.heroesonline.com/heroescon/', tags: ['Comic Con'] },
  { id: 'steel-city-con', name: 'Steel City Con', venue: 'Monroeville Convention Center', location: 'Pittsburgh, PA', country: 'USA', typicalMonth: 8, typicalDay: 6, durationDays: 3, url: 'https://www.steelcitycon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'pensacon', name: 'Pensacon', venue: 'Pensacola Bay Center', location: 'Pensacola, FL', country: 'USA', typicalMonth: 2, typicalDay: 19, durationDays: 3, url: 'https://pensacon.com/', tags: ['Comic Con', 'Pop Culture'] },
  { id: 'tampa-bay-cc', name: 'Tampa Bay Comic Convention', venue: 'Tampa Convention Center', location: 'Tampa, FL', country: 'USA', typicalMonth: 7, typicalDay: 30, durationDays: 3, url: 'https://tampabaycomicconvention.com/', tags: ['Comic Con', 'Pop Culture'] },

  // Verified 2027 FAN EXPO Circuit
  { id: 'fan-expo-nola', name: 'FAN EXPO New Orleans 2027', venue: 'Ernest N. Morial Convention Center', location: 'New Orleans, LA', country: 'USA', start2027: '2027-01-08', end2027: '2027-01-10', typicalMonth: 1, typicalDay: 8, durationDays: 3, url: 'https://fanexpohq.com/fanexponeworleans/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-portland', name: 'FAN EXPO Portland 2027', venue: 'Oregon Convention Center', location: 'Portland, OR', country: 'USA', start2027: '2027-01-29', end2027: '2027-01-31', typicalMonth: 1, typicalDay: 29, durationDays: 3, url: 'https://fanexpohq.com/fanexpoportland/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-vancouver', name: 'FAN EXPO Vancouver 2027', venue: 'Vancouver Convention Centre', location: 'Vancouver, BC', country: 'Canada', start2027: '2027-02-13', end2027: '2027-02-15', typicalMonth: 2, typicalDay: 13, durationDays: 3, url: 'https://fanexpohq.com/fanexpovancouver/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-cleveland', name: 'FAN EXPO Cleveland 2027', venue: 'Huntington Convention Center', location: 'Cleveland, OH', country: 'USA', start2027: '2027-03-12', end2027: '2027-03-14', typicalMonth: 3, typicalDay: 12, durationDays: 3, url: 'https://fanexpohq.com/fanexpocleveland/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'calgary-expo', name: 'Calgary Expo 2027', venue: 'BMO Centre at Stampede Park', location: 'Calgary, AB', country: 'Canada', start2027: '2027-04-22', end2027: '2027-04-25', typicalMonth: 4, typicalDay: 22, durationDays: 4, url: 'https://fanexpohq.com/calgaryexpo/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-philly', name: 'FAN EXPO Philadelphia 2027', venue: 'Pennsylvania Convention Center', location: 'Philadelphia, PA', country: 'USA', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://fanexpohq.com/fanexpophiladelphia/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-dallas', name: 'FAN EXPO Dallas 2027', venue: 'Kay Bailey Hutchison Convention Center', location: 'Dallas, TX', country: 'USA', start2027: '2027-06-11', end2027: '2027-06-13', typicalMonth: 6, typicalDay: 11, durationDays: 3, url: 'https://fanexpohq.com/fanexpodallas/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-denver', name: 'FAN EXPO Denver 2027', venue: 'Colorado Convention Center', location: 'Denver, CO', country: 'USA', start2027: '2027-07-02', end2027: '2027-07-05', typicalMonth: 7, typicalDay: 2, durationDays: 4, url: 'https://fanexpohq.com/fanexpodenver/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-chicago', name: 'FAN EXPO Chicago 2027', venue: 'Donald E. Stephens Convention Center', location: 'Rosemont / Chicago, IL', country: 'USA', start2027: '2027-08-20', end2027: '2027-08-22', typicalMonth: 8, typicalDay: 20, durationDays: 3, url: 'https://fanexpohq.com/fanexpochicago/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-canada', name: 'FAN EXPO Canada 2027', venue: 'Metro Toronto Convention Centre', location: 'Toronto, ON', country: 'Canada', start2027: '2027-08-26', end2027: '2027-08-29', typicalMonth: 8, typicalDay: 26, durationDays: 4, url: 'https://fanexpohq.com/fanexpocanada/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'fan-expo-boston', name: 'FAN EXPO Boston 2027', venue: 'Boston Convention & Exhibition Center', location: 'Boston, MA', country: 'USA', start2027: '2027-12-03', end2027: '2027-12-05', typicalMonth: 12, typicalDay: 3, durationDays: 3, url: 'https://fanexpohq.com/fanexpoboston/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },
  { id: 'fan-expo-sf', name: 'FAN EXPO San Francisco', venue: 'Moscone Center', location: 'San Francisco, CA', country: 'USA', typicalMonth: 11, typicalDay: 26, durationDays: 3, url: 'https://fanexpohq.com/fanexposanfrancisco/', tags: ['Fan Expo', 'Comic Con', 'Pop Culture'] },

  // GalaxyCon 2027 Circuit
  { id: 'galaxycon-okc', name: 'GalaxyCon Oklahoma City 2027', venue: 'Oklahoma City Convention Center', location: 'Oklahoma City, OK', country: 'USA', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-oklahoma-city', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-columbus', name: 'GalaxyCon Columbus 2027', venue: 'Greater Columbus Convention Center', location: 'Columbus, OH', country: 'USA', start2027: '2027-12-10', end2027: '2027-12-12', typicalMonth: 12, typicalDay: 10, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-columbus', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-richmond', name: 'GalaxyCon Richmond', venue: 'Greater Richmond Convention Center', location: 'Richmond, VA', country: 'USA', typicalMonth: 3, typicalDay: 26, durationDays: 4, url: 'https://galaxycon.com/pages/galaxycon-richmond', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-raleigh', name: 'GalaxyCon Raleigh', venue: 'Raleigh Convention Center', location: 'Raleigh, NC', country: 'USA', typicalMonth: 7, typicalDay: 29, durationDays: 4, url: 'https://galaxycon.com/pages/galaxycon-raleigh', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-austin', name: 'GalaxyCon Austin', venue: 'Austin Convention Center', location: 'Austin, TX', country: 'USA', typicalMonth: 8, typicalDay: 27, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-austin', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'galaxycon-sanjose', name: 'GalaxyCon San Jose', venue: 'San Jose McEnery Convention Center', location: 'San Jose, CA', country: 'USA', typicalMonth: 8, typicalDay: 13, durationDays: 3, url: 'https://galaxycon.com/pages/galaxycon-san-jose', tags: ['Comic Con', 'Pop Culture', 'Anime'] },

  // Verified 2027 Anime Conventions
  { id: 'katsucon', name: 'Katsucon 2027', venue: 'Gaylord National Resort & Convention Center', location: 'National Harbor, MD', country: 'USA', start2027: '2027-02-12', end2027: '2027-02-14', typicalMonth: 2, typicalDay: 12, durationDays: 3, url: 'https://www.katsucon.org/', tags: ['Anime'] },
  { id: 'sakura-con', name: 'Sakura-Con 2027', venue: 'Seattle Convention Center', location: 'Seattle, WA', country: 'USA', start2027: '2027-03-26', end2027: '2027-03-28', typicalMonth: 3, typicalDay: 26, durationDays: 3, url: 'https://sakuracon.org/', tags: ['Anime'] },
  { id: 'colossalcon-va', name: 'Colossalcon Virginia 2027', venue: 'Kalahari Resorts', location: 'Woodford, VA', country: 'USA', start2027: '2027-05-07', end2027: '2027-05-09', typicalMonth: 5, typicalDay: 7, durationDays: 3, url: 'https://colossalcon.com/', tags: ['Anime'] },
  { id: 'acen', name: 'Anime Central (ACen) 2027', venue: 'Donald E. Stephens Convention Center', location: 'Rosemont / Chicago, IL', country: 'USA', start2027: '2027-05-14', end2027: '2027-05-16', typicalMonth: 5, typicalDay: 14, durationDays: 3, url: 'https://www.acen.org/', tags: ['Anime'] },
  { id: 'momocon', name: 'MomoCon 2027', venue: 'Georgia World Congress Center', location: 'Atlanta, GA', country: 'USA', start2027: '2027-05-27', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 27, durationDays: 4, url: 'https://www.momocon.com/', tags: ['Anime', 'Gaming', 'Pop Culture'] },
  { id: 'anime-boston', name: 'Anime Boston 2027', venue: 'Hynes Convention Center', location: 'Boston, MA', country: 'USA', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://www.animeboston.com/', tags: ['Anime'] },
  { id: 'fanimecon', name: 'FanimeCon 2027', venue: 'San Jose McEnery Convention Center', location: 'San Jose, CA', country: 'USA', start2027: '2027-05-28', end2027: '2027-05-31', typicalMonth: 5, typicalDay: 28, durationDays: 4, url: 'https://www.fanime.com/', tags: ['Anime'] },
  { id: 'anime-north', name: 'Anime North 2027', venue: 'Toronto Congress Centre', location: 'Toronto, ON', country: 'Canada', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://www.animenorth.com/', tags: ['Anime'] },
  { id: 'colossalcon', name: 'Colossalcon Prime 2027', venue: 'Kalahari Resorts', location: 'Sandusky, OH', country: 'USA', start2027: '2027-06-02', end2027: '2027-06-06', typicalMonth: 6, typicalDay: 2, durationDays: 5, url: 'https://colossalcon.com/', tags: ['Anime'] },
  { id: 'anime-expo', name: 'Anime Expo (AX) 2027', venue: 'Los Angeles Convention Center', location: 'Los Angeles, CA', country: 'USA', start2027: '2027-07-02', end2027: '2027-07-05', typicalMonth: 7, typicalDay: 2, durationDays: 4, url: 'https://www.anime-expo.org/', tags: ['Anime', 'Pop Culture'] },
  { id: 'otakon', name: 'Otakon 2027', venue: 'Walter E. Washington Convention Center', location: 'Washington, DC', country: 'USA', start2027: '2027-08-06', end2027: '2027-08-08', typicalMonth: 8, typicalDay: 6, durationDays: 3, url: 'https://www.otakon.com/', tags: ['Anime'] },
  { id: 'otakuthon', name: 'Otakuthon 2027', venue: 'Palais des congrès de Montréal', location: 'Montreal, QC', country: 'Canada', start2027: '2027-08-13', end2027: '2027-08-15', typicalMonth: 8, typicalDay: 13, durationDays: 3, url: 'https://www.otakuthon.com/', tags: ['Anime'] },
  { id: 'colossalcon-tx', name: 'Colossalcon Texas 2027', venue: 'Kalahari Resorts', location: 'Round Rock / Austin, TX', country: 'USA', start2027: '2027-08-20', end2027: '2027-08-22', typicalMonth: 8, typicalDay: 20, durationDays: 3, url: 'https://colossalcon.com/', tags: ['Anime'] },
  { id: 'anime-nyc', name: 'Anime NYC 2027', venue: 'Javits Center', location: 'New York, NY', country: 'USA', start2027: '2027-08-26', end2027: '2027-08-29', typicalMonth: 8, typicalDay: 26, durationDays: 4, url: 'https://animenyc.com/', tags: ['Anime'] },
  { id: 'colossalcon-east', name: 'Colossalcon East 2027', venue: 'Kalahari Resorts', location: 'Pocono Mountains, PA', country: 'USA', start2027: '2027-09-09', end2027: '2027-09-12', typicalMonth: 9, typicalDay: 9, durationDays: 4, url: 'https://colossalconeast.com/', tags: ['Anime'] },
  { id: 'colossalcon-north', name: 'Colossalcon North 2027', venue: 'Kalahari Resorts', location: 'Wisconsin Dells, WI', country: 'USA', start2027: '2027-11-19', end2027: '2027-11-21', typicalMonth: 11, typicalDay: 19, durationDays: 3, url: 'https://colossalcon.com/', tags: ['Anime'] },
  { id: 'awa', name: 'Anime Weekend Atlanta (AWA) 2027', venue: 'Georgia World Congress Center', location: 'Atlanta, GA', country: 'USA', start2027: '2027-12-09', end2027: '2027-12-12', typicalMonth: 12, typicalDay: 9, durationDays: 4, url: 'https://awa-con.com/', tags: ['Anime'] },
  { id: 'holmat', name: 'Holiday Matsuri (HolMat)', venue: 'Orange County Convention Center', location: 'Orlando, FL', country: 'USA', typicalMonth: 12, typicalDay: 17, durationDays: 3, url: 'https://holidaymatsuri.com/', tags: ['Anime', 'Pop Culture'] },
  { id: 'anime-matsuri', name: 'Anime Matsuri', venue: 'George R. Brown Convention Center', location: 'Houston, TX', country: 'USA', typicalMonth: 7, typicalDay: 9, durationDays: 4, url: 'https://www.animematsuri.com/', tags: ['Anime'] },
  { id: 'youmacon', name: 'Youmacon', venue: 'Huntington Place', location: 'Detroit, MI', country: 'USA', typicalMonth: 10, typicalDay: 29, durationDays: 4, url: 'https://www.youmacon.com/', tags: ['Anime', 'Gaming'] },
  { id: 'anime-detour', name: 'Anime Detour', venue: 'Hyatt Regency Minneapolis', location: 'Minneapolis, MN', country: 'USA', typicalMonth: 3, typicalDay: 26, durationDays: 3, url: 'https://www.animedetour.com/', tags: ['Anime'] },
  { id: 'tekko', name: 'Tekko', venue: 'David L. Lawrence Convention Center', location: 'Pittsburgh, PA', country: 'USA', typicalMonth: 7, typicalDay: 15, durationDays: 4, url: 'https://tekko.us/', tags: ['Anime'] },

  // Verified 2027 Gaming Conventions
  { id: 'magfest', name: 'Super MAGFest 2027', venue: 'Gaylord National Resort & Convention Center', location: 'National Harbor, MD', country: 'USA', start2027: '2027-01-07', end2027: '2027-01-10', typicalMonth: 1, typicalDay: 7, durationDays: 4, url: 'https://super.magfest.org/', tags: ['Gaming', 'Pop Culture'] },
  { id: 'pax-east', name: 'PAX East 2027', venue: 'Boston Convention & Exhibition Center', location: 'Boston, MA', country: 'USA', start2027: '2027-04-23', end2027: '2027-04-25', typicalMonth: 4, typicalDay: 23, durationDays: 3, url: 'https://east.paxsite.com/', tags: ['Gaming'] },
  { id: 'pax-unplugged-houston', name: 'PAX Unplugged Houston 2027', venue: 'George R. Brown Convention Center', location: 'Houston, TX', country: 'USA', start2027: '2027-06-25', end2027: '2027-06-27', typicalMonth: 6, typicalDay: 25, durationDays: 3, url: 'https://unplugged.paxsite.com/', tags: ['Gaming'] },
  { id: 'gen-con', name: 'Gen Con 2027', venue: 'Indiana Convention Center', location: 'Indianapolis, IN', country: 'USA', start2027: '2027-08-05', end2027: '2027-08-08', typicalMonth: 8, typicalDay: 5, durationDays: 4, url: 'https://www.gencon.com/', tags: ['Gaming'] },
  { id: 'pax-west', name: 'PAX West 2027', venue: 'Seattle Convention Center', location: 'Seattle, WA', country: 'USA', start2027: '2027-09-03', end2027: '2027-09-06', typicalMonth: 9, typicalDay: 3, durationDays: 4, url: 'https://west.paxsite.com/', tags: ['Gaming'] },
  { id: 'pax-unplugged', name: 'PAX Unplugged Philadelphia 2027', venue: 'Pennsylvania Convention Center', location: 'Philadelphia, PA', country: 'USA', start2027: '2027-11-19', end2027: '2027-11-21', typicalMonth: 11, typicalDay: 19, durationDays: 3, url: 'https://unplugged.paxsite.com/', tags: ['Gaming'] },
  { id: 'twitchcon', name: 'TwitchCon', venue: 'San Diego Convention Center', location: 'San Diego, CA', country: 'USA', typicalMonth: 10, typicalDay: 15, durationDays: 3, url: 'https://www.twitchcon.com/', tags: ['Gaming', 'Pop Culture'] },

  // Verified 2027 International Flagships
  { id: 'mcm-london-spring', name: 'MCM Comic Con London (Spring) 2027', venue: 'ExCeL London', location: 'London', country: 'UK', start2027: '2027-05-28', end2027: '2027-05-30', typicalMonth: 5, typicalDay: 28, durationDays: 3, url: 'https://www.mcmcomiccon.com/london/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'japan-expo', name: 'Japan Expo Paris 2027', venue: 'Paris-Nord Villepinte', location: 'Paris', country: 'France', start2027: '2027-07-08', end2027: '2027-07-11', typicalMonth: 7, typicalDay: 8, durationDays: 4, url: 'https://www.japan-expo-paris.com/', tags: ['Anime', 'Pop Culture'] },
  { id: 'gamescom', name: 'Gamescom 2027', venue: 'Koelnmesse', location: 'Cologne', country: 'Germany', start2027: '2027-08-25', end2027: '2027-08-29', typicalMonth: 8, typicalDay: 25, durationDays: 5, url: 'https://www.gamescom.global/', tags: ['Gaming'] },
  { id: 'mcm-london-autumn', name: 'MCM Comic Con London (Autumn) 2027', venue: 'ExCeL London', location: 'London', country: 'UK', start2027: '2027-10-22', end2027: '2027-10-24', typicalMonth: 10, typicalDay: 22, durationDays: 3, url: 'https://www.mcmcomiccon.com/london/', tags: ['Comic Con', 'Pop Culture', 'Anime'] },
  { id: 'dokomi', name: 'DoKomi', venue: 'Messe Düsseldorf', location: 'Düsseldorf', country: 'Germany', typicalMonth: 6, typicalDay: 4, durationDays: 3, url: 'https://www.dokomi.de/', tags: ['Anime'] },
  { id: 'supanova-sydney', name: 'Supanova Comic Con & Gaming Sydney', venue: 'Sydney Showground', location: 'Sydney', country: 'Australia', typicalMonth: 6, typicalDay: 19, durationDays: 2, url: 'https://www.supanova.com.au/', tags: ['Comic Con', 'Gaming', 'Pop Culture'] },
  { id: 'pax-aus', name: 'PAX Aus', venue: 'Melbourne Convention & Exhibition Centre', location: 'Melbourne', country: 'Australia', typicalMonth: 10, typicalDay: 8, durationDays: 3, url: 'https://aus.paxsite.com/', tags: ['Gaming'] },
  { id: 'comiket', name: 'Comiket (Comic Market)', venue: 'Tokyo Big Sight', location: 'Tokyo', country: 'Japan', typicalMonth: 8, typicalDay: 14, durationDays: 2, url: 'https://www.comiket.co.jp/', tags: ['Anime', 'Comic Con'] },
]

export function searchConDirectory(query: string, tag: ConTag | 'all' = 'all'): DirectoryConvention[] {
  const q = query.trim().toLowerCase()
  const terms = q.split(/\s+/).filter(Boolean)
  return CON_DIRECTORY.filter((con) => {
    if (tag !== 'all' && !con.tags.includes(tag)) return false
    if (terms.length === 0) return true
    const haystack = `${con.name} ${con.venue ?? ''} ${con.location} ${con.country} ${monthLabel(con.typicalMonth)} ${con.start2027 ?? ''} ${con.tags.join(' ')}`.toLowerCase()
    return terms.every((t) => haystack.includes(t))
  }).sort((a, b) => {
    // Confirmed 2027 dates sorted chronologically first, then estimated
    if (a.start2027 && b.start2027) return a.start2027.localeCompare(b.start2027)
    if (a.start2027) return -1
    if (b.start2027) return 1
    return a.typicalMonth - b.typicalMonth || a.name.localeCompare(b.name)
  })
}

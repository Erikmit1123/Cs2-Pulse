import { HLTV_TOP_20, findVerifiedProByQuery } from '../../../../data/proPlayers';
import {
  VERIFIED_COLLECTIBLE_CATALOG,
  mapByMykelCollectibles,
  type ByMykelCollectible,
} from '../../../../lib/collectibles';
import { getFaceitLevel, parsePlayerIdentifier } from '../../../../lib/ranks';
import { checkAnomalies } from '../../../../server/anomalies';
import {
  buildPlayerProfileReport,
  parsePlaytimeForeverHours,
  safePercent,
  safeRatio,
  type BuildReportSourceHints,
} from '../../../../server/metrics';
import type {
  CS2Medal,
  PlayerProfile,
  PlayerSearchResponse,
  RecentMatch,
  SteamLifetimeStats,
  WeaponStat,
} from '../../../../types/cs2';
import type {
  DataMetric,
  PlayerTelemetryEnvelope,
  Reason,
  TelemetryMetricStatus,
} from '../../../../types/telemetry';

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
};

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const searchCache = new Map<string, CacheEntry<PlayerSearchResponse>>();
const inFlightPlayerLookups = new Map<string, Promise<PlayerSearchResponse>>();
let proListCache: CacheEntry<PlayerProfile[]> | null = null;
let collectiblesCache: CacheEntry<Record<string, CS2Medal>> | null = null;

const SEARCH_CACHE_TTL_MS = 90_000;
const PRO_CACHE_TTL_MS = 300_000;
const COLLECTIBLES_TTL_MS = 12 * 3600_000;

async function fetchWithTimeout(
  url: string,
  timeoutMs = 6000,
  extraHeaders?: Record<string, string>
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: extraHeaders ? { ...REQUEST_HEADERS, ...extraHeaders } : REQUEST_HEADERS,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeXmlEntity(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractXmlTag(xml: string, tag: string): string | null {
  const rx = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i');
  const m = xml.match(rx);
  return m ? decodeXmlEntity(m[1]) : null;
}

function steam64ToAccountId(steam64: string): string | null {
  try {
    if (!/^7656119\d{10}$/.test(steam64)) return null;
    return (BigInt(steam64) - 76561197960265728n).toString();
  } catch {
    return null;
  }
}

/**
 * Parses strictly total lifetime CS2 (AppID 730) hours from Steam XML <mostPlayedGame>.
 * Strictly ignores <hoursPlayed> / <hoursPlayed2Wk> (which report 2-week hours ~28-35h).
 */
export function parseSteamCs2HoursFromXml(xml: string): number | null {
  const blocks = xml.match(/<mostPlayedGame>[\s\S]*?<\/mostPlayedGame>/gi);
  if (!blocks) return null;

  for (const block of blocks) {
    const gameLink = extractXmlTag(block, 'gameLink') ?? '';
    const gameName = extractXmlTag(block, 'gameName') ?? '';
    const isCs2 =
      /\/app\/730\b/i.test(gameLink) ||
      /counter-strike\s*2/i.test(gameName);
    if (!isCs2) continue;

    const hoursOnRecord = extractXmlTag(block, 'hoursOnRecord');
    if (hoursOnRecord) {
      const cleaned = hoursOnRecord.replace(/[\s,]/g, '');
      const numeric = Number(cleaned);
      if (!Number.isNaN(numeric) && numeric >= 0) {
        return Math.floor(numeric);
      }
    }
  }
  return null;
}

/**
 * Parses total CS2 (AppID 730) hours on record from Steam profile HTML fallback.
 */
export function parseSteamCs2HoursFromHtml(html: string): number | null {
  const rx =
    /steamcommunity\.com\/app\/730[\s\S]{0,600}?([\d,\s]+(?:\.\d+)?)\s*(?:hrs on record|ч\. всего)/i;
  const match = html.match(rx);
  if (!match) return null;
  const cleaned = match[1].replace(/[\s,]/g, '');
  const numeric = Number(cleaned);
  return !Number.isNaN(numeric) && numeric >= 0 ? Math.floor(numeric) : null;
}

export async function getCollectiblesCatalog(): Promise<Record<string, CS2Medal>> {
  if (collectiblesCache && collectiblesCache.expiresAt > Date.now()) {
    return collectiblesCache.data;
  }

  const urls = [
    'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/ru/collectibles.json',
    'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/collectibles.json',
  ];

  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, 8000);
      if (res.ok) {
        const items = (await res.json()) as ByMykelCollectible[];
        const mapped = mapByMykelCollectibles(items);
        collectiblesCache = { expiresAt: Date.now() + COLLECTIBLES_TTL_MS, data: mapped };
        return mapped;
      }
    } catch {
      // Try next language endpoint or catalog fallback
    }
  }

  return VERIFIED_COLLECTIBLE_CATALOG;
}

interface SteamInventoryTag {
  category?: string;
  internal_name?: string;
  localized_tag_name?: string;
}

interface SteamInventoryDescription {
  classid?: string;
  name?: string;
  market_name?: string;
  icon_url?: string;
  type?: string;
  tags?: SteamInventoryTag[];
}

interface SteamInventoryResult {
  status: 'public' | 'private' | 'rate_limited';
  badges: CS2Medal[];
}

function inferMedalCategory(name: string): CS2Medal['category'] {
  const lower = name.toLowerCase();
  if (lower.includes('trophy') || lower.includes('чемпион') || lower.includes('major')) {
    return 'major';
  }
  if (lower.includes('operation') || lower.includes('операц')) {
    return 'operation';
  }
  return 'service';
}

function inferMedalYear(name: string): number {
  const m = name.match(/\b(201[3-9]|202[0-7])\b/);
  return m ? Number(m[1]) : 2025;
}

async function fetchSteamInventoryBadges(steamId64: string): Promise<SteamInventoryResult> {
  if (!/^7656119\d{10}$/.test(steamId64)) {
    return { status: 'private', badges: [] };
  }

  for (const count of [1000, 200]) {
    try {
      const url = `https://steamcommunity.com/inventory/${steamId64}/730/2?l=russian&count=${count}`;
      const res = await fetchWithTimeout(url, 5500);
      if (res.status === 403 || res.status === 401) {
        return { status: 'private', badges: [] };
      }
      if (res.status === 429) {
        return { status: 'rate_limited', badges: [] };
      }
      if (res.status === 400 && count === 1000) {
        continue;
      }
      if (!res.ok) {
        return { status: 'private', badges: [] };
      }

      const data = (await res.json()) as {
        success?: number | boolean;
        descriptions?: SteamInventoryDescription[];
      };
      if (!data.descriptions || !Array.isArray(data.descriptions)) {
        return { status: 'public', badges: [] };
      }

      const seen = new Set<string>();
      const badges: CS2Medal[] = [];
      for (const desc of data.descriptions) {
        const tags = Array.isArray(desc.tags) ? desc.tags : [];
        const isCollectibleBadge = tags.some(
          (t) =>
            t.category === 'Type' &&
            t.internal_name === 'Type_CustomPlayerBadge'
        );
        if (!isCollectibleBadge || !desc.icon_url) continue;

        const name = (desc.market_name || desc.name || 'Медаль CS2').trim();
        if (seen.has(name)) continue;
        seen.add(name);

        badges.push({
          id: `inv-${desc.classid || badges.length}`,
          name,
          year: inferMedalYear(name),
          category: inferMedalCategory(name),
          tier:
            name.toLowerCase().includes('бриллиант') || name.toLowerCase().includes('diamond')
              ? 'diamond'
              : name.toLowerCase().includes('золот') || name.toLowerCase().includes('gold')
              ? 'gold'
              : 'emerald',
          detail: 'Инвентарь Steam (Type_CustomPlayerBadge)',
          imageUrl: `https://community.akamai.steamstatic.com/economy/image/${desc.icon_url}`,
        });
      }

      return { status: 'public', badges };
    } catch {
      return { status: 'rate_limited', badges: [] };
    }
  }
  return { status: 'rate_limited', badges: [] };
}

interface LeetifyProfileData {
  premierRating: number | null;
  winrate: number | null;
  aim: number | null;
  positioning: number | null;
  utility: number | null;
  kd: number | null;
  adr: number | null;
  hsPercent: number | null;
}

async function fetchLeetifyProfile(steamId64: string): Promise<LeetifyProfileData | null> {
  if (!/^7656119\d{10}$/.test(steamId64)) return null;

  // 1. Try public unauthenticated Leetify profile endpoint
  try {
    const pubRes = await fetchWithTimeout(
      `https://api.leetify.com/api/profile/${steamId64}`,
      4500
    );
    if (pubRes.ok) {
      const contentType = pubRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = (await pubRes.json()) as {
          ranks?: { premier?: number | null };
          meta?: { premierRank?: number | null };
          winrate?: number;
          rating?: { aim?: number; positioning?: number; utility?: number };
          stats?: { kd?: number; adr?: number; hs_percentage?: number };
        };
        const premierCandidate =
          typeof json.ranks?.premier === 'number'
            ? json.ranks.premier
            : typeof json.meta?.premierRank === 'number'
            ? json.meta.premierRank
            : null;
        if (
          premierCandidate !== null ||
          json.stats?.kd !== undefined ||
          json.rating?.aim !== undefined
        ) {
          return {
            premierRating: premierCandidate,
            winrate:
              typeof json.winrate === 'number'
                ? Number((json.winrate <= 1 ? json.winrate * 100 : json.winrate).toFixed(1))
                : null,
            aim: typeof json.rating?.aim === 'number' ? Math.round(json.rating.aim) : null,
            positioning:
              typeof json.rating?.positioning === 'number'
                ? Math.round(json.rating.positioning)
                : null,
            utility:
              typeof json.rating?.utility === 'number'
                ? Number(json.rating.utility.toFixed(1))
                : null,
            kd: typeof json.stats?.kd === 'number' ? Number(json.stats.kd.toFixed(2)) : null,
            adr: typeof json.stats?.adr === 'number' ? Number(json.stats.adr.toFixed(1)) : null,
            hsPercent:
              typeof json.stats?.hs_percentage === 'number'
                ? Number(json.stats.hs_percentage.toFixed(1))
                : null,
          };
        }
      }
    }
  } catch {
    // Continue to optional authenticated v3 check
  }

  // 2. Optional server-side authenticated v3 endpoint (never asked from user)
  const apiKey = process.env.LEETIFY_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetchWithTimeout(
      `https://api-public.cs-prod.leetify.com/v3/profile?steam64_id=${steamId64}`,
      5000,
      { Authorization: `Bearer ${apiKey}` }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      ranks?: { premier?: number | null };
      winrate?: number;
      rating?: { aim?: number; positioning?: number; utility?: number };
      stats?: { kd?: number; adr?: number; hs_percentage?: number };
    };
    return {
      premierRating: typeof json.ranks?.premier === 'number' ? json.ranks.premier : null,
      winrate:
        typeof json.winrate === 'number' ? Number((json.winrate * 100).toFixed(1)) : null,
      aim: typeof json.rating?.aim === 'number' ? Math.round(json.rating.aim) : null,
      positioning:
        typeof json.rating?.positioning === 'number' ? Math.round(json.rating.positioning) : null,
      utility:
        typeof json.rating?.utility === 'number' ? Number(json.rating.utility.toFixed(1)) : null,
      kd: typeof json.stats?.kd === 'number' ? Number(json.stats.kd.toFixed(2)) : null,
      adr: typeof json.stats?.adr === 'number' ? Number(json.stats.adr.toFixed(1)) : null,
      hsPercent:
        typeof json.stats?.hs_percentage === 'number'
          ? Number(json.stats.hs_percentage.toFixed(1))
          : null,
    };
  } catch {
    return null;
  }
}

function getSteamApiKey(): string | undefined {
  const k = process.env.STEAM_KEY || process.env.STEAM_API_KEY;
  return k && k.trim() && !k.startsWith('MY_') ? k.trim() : undefined;
}

function getFaceitApiKey(): string | undefined {
  const k = process.env.FACEIT_KEY || process.env.FACEIT_API_KEY;
  return k && k.trim() && !k.startsWith('MY_') ? k.trim() : undefined;
}

export function parseSteamOwnedGamesPlaytime(json: unknown): number | null {
  const data = json as {
    response?: {
      games?: Array<{ appid?: number; playtime_forever?: number }>;
    };
  };
  const cs2 = data?.response?.games?.find((g) => g.appid === 730);
  if (cs2 && typeof cs2.playtime_forever === 'number' && cs2.playtime_forever >= 0) {
    // Strictly use playtime_forever (Math.round(playtime_forever / 60)), never playtime_2weeks
    return parsePlaytimeForeverHours(cs2.playtime_forever);
  }
  return null;
}

export function parseSteamUserStatsForCs2(json: unknown): SteamLifetimeStats | null {
  const data = json as {
    playerstats?: {
      stats?: Array<{ name?: string; value?: number }>;
    };
  };
  const statsList = data?.playerstats?.stats;
  if (!Array.isArray(statsList) || statsList.length === 0) return null;

  const map = new Map<string, number>();
  for (const item of statsList) {
    if (typeof item.name === 'string' && typeof item.value === 'number') {
      map.set(item.name, item.value);
    }
  }

  const kills = map.get('total_kills');
  const deaths = map.get('total_deaths');
  if (typeof kills !== 'number' || typeof deaths !== 'number') return null;

  const kd = safeRatio(kills, deaths);
  if (kd === null) return null;

  const wins = map.get('total_wins');
  const hsKills = map.get('total_kills_headshot');
  const matchesPlayed = map.get('total_matches_played');
  const matchesWon = map.get('total_matches_won');

  const hsPercent = safePercent(hsKills, kills);
  const winrate = safePercent(matchesWon, matchesPlayed);

  const weaponDefs: Array<{
    key: string;
    name: WeaponStat['name'];
  }> = [
    { key: 'ak47', name: 'AK-47' },
    { key: 'm4a1', name: 'M4A1-S' },
    { key: 'awp', name: 'AWP' },
    { key: 'deagle', name: 'Desert Eagle' },
    { key: 'hkp2000', name: 'USP-S' },
    { key: 'glock', name: 'Glock-18' },
  ];

  const weapons: WeaponStat[] = [];
  for (const def of weaponDefs) {
    const wKills = map.get(`total_kills_${def.key}`);
    const wShots = map.get(`total_shots_${def.key}`);
    const wHits = map.get(`total_hits_${def.key}`);
    const killShare = safePercent(wKills, kills);
    const accuracy = safePercent(wHits, wShots);
    if (typeof wKills === 'number' && wKills > 0 && accuracy !== null && killShare !== null) {
      weapons.push({
        name: def.name,
        kills: wKills,
        killSharePct: killShare,
        hsPercent: hsPercent ?? null,
        accuracyPct: accuracy,
      });
    }
  }

  return {
    kills,
    deaths,
    kd,
    wins: typeof wins === 'number' ? wins : null,
    matchesPlayed: typeof matchesPlayed === 'number' && matchesPlayed > 0 ? matchesPlayed : null,
    winrate,
    hsPercent,
    weapons: weapons.length > 0 ? weapons : undefined,
  };
}

async function resolveVanityUrlWithSteamKey(
  vanity: string,
  steamKey: string
): Promise<string | null> {
  try {
    const url = `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(
      steamKey
    )}&vanityurl=${encodeURIComponent(vanity)}`;
    const res = await fetchWithTimeout(url, 4500);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      response?: { success?: number; steamid?: string };
    };
    if (json.response?.success === 1 && json.response.steamid) {
      return json.response.steamid;
    }
  } catch {
    // Fallback cleanly to Steam Community XML/HTML
  }
  return null;
}

interface SteamWebApiBundle {
  nickname?: string;
  avatarUrl?: string;
  country?: string;
  privacy?: 'public' | 'private';
  onlineStatus?: string | null;
  hoursPlayed: number | null;
  steamLevel: number | null;
  steamStats: SteamLifetimeStats | null;
}

async function fetchSteamWebApiBundle(
  steamId64: string,
  steamKey: string
): Promise<SteamWebApiBundle> {
  const empty: SteamWebApiBundle = {
    hoursPlayed: null,
    steamLevel: null,
    steamStats: null,
  };
  if (!/^7656119\d{10}$/.test(steamId64)) return empty;

  const encodedKey = encodeURIComponent(steamKey);
  const settled = await Promise.allSettled([
    fetchWithTimeout(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodedKey}&steamids=${steamId64}`,
      4500
    ),
    fetchWithTimeout(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodedKey}&steamid=${steamId64}&include_played_free_games=true&appids_filter[0]=730`,
      4500
    ),
    fetchWithTimeout(
      `https://api.steampowered.com/IPlayerService/GetSteamLevel/v1/?key=${encodedKey}&steamid=${steamId64}`,
      4500
    ),
    fetchWithTimeout(
      `https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v2/?appid=730&key=${encodedKey}&steamid=${steamId64}`,
      4500
    ),
  ]);
  const summaryRes = settled[0].status === 'fulfilled' ? settled[0].value : null;
  const gamesRes = settled[1].status === 'fulfilled' ? settled[1].value : null;
  const levelRes = settled[2].status === 'fulfilled' ? settled[2].value : null;
  const statsRes = settled[3].status === 'fulfilled' ? settled[3].value : null;

  let nickname: string | undefined;
  let avatarUrl: string | undefined;
  let country: string | undefined;
  let privacy: 'public' | 'private' | undefined;
  let onlineStatus: string | null = null;

  if (summaryRes?.ok) {
    try {
      const json = (await summaryRes.json()) as {
        response?: {
          players?: Array<{
            personaname?: string;
            avatarfull?: string;
            loccountrycode?: string;
            communityvisibilitystate?: number;
            personastate?: number;
          }>;
        };
      };
      const player = json.response?.players?.[0];
      if (player) {
        nickname = player.personaname;
        avatarUrl = player.avatarfull;
        country = player.loccountrycode;
        if (player.communityvisibilitystate !== undefined) {
          privacy = player.communityvisibilitystate === 3 ? 'public' : 'private';
        }
        if (typeof player.personastate === 'number') {
          onlineStatus = player.personastate > 0 ? 'В сети' : 'Не в сети';
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  let hoursPlayed: number | null = null;
  if (gamesRes?.ok) {
    try {
      hoursPlayed = parseSteamOwnedGamesPlaytime(await gamesRes.json());
    } catch {
      // ignore
    }
  }

  let steamLevel: number | null = null;
  if (levelRes?.ok) {
    try {
      const json = (await levelRes.json()) as { response?: { player_level?: number } };
      if (typeof json.response?.player_level === 'number') {
        steamLevel = json.response.player_level;
      }
    } catch {
      // ignore
    }
  }

  let steamStats: SteamLifetimeStats | null = null;
  if (statsRes?.ok) {
    try {
      steamStats = parseSteamUserStatsForCs2(await statsRes.json());
    } catch {
      // ignore
    }
  }

  return {
    nickname,
    avatarUrl,
    country,
    privacy,
    onlineStatus,
    hoursPlayed,
    steamLevel,
    steamStats,
  };
}

interface SteamPublicData {
  found: boolean;
  steamId64?: string;
  nickname?: string;
  avatarUrl?: string;
  privacy: 'public' | 'private';
  vacBanned: boolean;
  gameBanCount: number;
  steamLevel: number | null;
  onlineStatus: string | null;
  hoursPlayed: number | null;
  hoursStatus: TelemetryMetricStatus;
  steamStats: SteamLifetimeStats | null;
  steamUrl: string;
  country?: string;
}

async function fetchSteamPublicData(
  mode: 'steamid64' | 'vanity',
  identifier: string
): Promise<SteamPublicData | null> {
  const steamKey = getSteamApiKey();
  let resolvedMode = mode;
  let resolvedIdentifier = identifier;

  if (mode === 'vanity' && steamKey) {
    const resolvedFromKey = await resolveVanityUrlWithSteamKey(identifier, steamKey);
    if (resolvedFromKey) {
      resolvedMode = 'steamid64';
      resolvedIdentifier = resolvedFromKey;
    }
  }

  const baseProfileUrl =
    resolvedMode === 'steamid64'
      ? `https://steamcommunity.com/profiles/${encodeURIComponent(resolvedIdentifier)}`
      : `https://steamcommunity.com/id/${encodeURIComponent(resolvedIdentifier)}`;

  let steamId64 = resolvedMode === 'steamid64' ? resolvedIdentifier : undefined;
  let nickname: string | undefined;
  let avatarUrl: string | undefined;
  let privacy: 'public' | 'private' = 'public';
  let vacBanned = false;
  let gameBanCount = 0;
  let steamLevel: number | null = null;
  let onlineStatus: string | null = null;
  let hoursPlayed: number | null = null;
  let steamStats: SteamLifetimeStats | null = null;
  let country: string | undefined;
  let found = false;

  // 1. Try Steam Public XML Endpoint (strictly extract <hoursOnRecord> for /app/730)
  try {
    const xmlRes = await fetchWithTimeout(`${baseProfileUrl}/?xml=1`, 5000);
    if (xmlRes.ok) {
      const xml = await xmlRes.text();
      if (xml.includes('<steamID64>')) {
        found = true;
        steamId64 = extractXmlTag(xml, 'steamID64') || steamId64;
        nickname = extractXmlTag(xml, 'steamID') || undefined;
        avatarUrl =
          extractXmlTag(xml, 'avatarFull') || extractXmlTag(xml, 'avatarMedium') || undefined;
        const priv = extractXmlTag(xml, 'privacyState');
        if (priv && priv.toLowerCase() !== 'public') {
          privacy = 'private';
        }
        const vacStr = extractXmlTag(xml, 'vacBanned');
        if (vacStr === '1') vacBanned = true;
        onlineStatus = extractXmlTag(xml, 'stateMessage');
        country = extractXmlTag(xml, 'location') || undefined;

        const totalCs2Hours = parseSteamCs2HoursFromXml(xml);
        if (totalCs2Hours !== null) {
          hoursPlayed = totalCs2Hours;
        }
      }
    }
  } catch {
    // Continue to HTML & Web API fallbacks
  }

  // 2. Steam Community HTML check (for profiles/vanity + hrs on record fallback)
  if (!found || !steamId64 || hoursPlayed === null) {
    try {
      const htmlRes = await fetchWithTimeout(baseProfileUrl, 6000);
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const notFound =
          html.includes('The specified profile could not be found') ||
          html.includes('error_ctn');
        if (!notFound) {
          const gMatch = html.match(/g_rgProfileData\s*=\s*(\{[\s\S]*?\});/);
          if (gMatch) {
            try {
              const parsed = JSON.parse(gMatch[1]) as {
                steamid?: string;
                personaname?: string;
              };
              if (parsed.steamid) {
                found = true;
                steamId64 = parsed.steamid;
                nickname = parsed.personaname || nickname;
              }
            } catch {
              // ignore malformed snippet
            }
          }

          if (
            html.includes('profile_private_info') ||
            html.includes('This profile is private')
          ) {
            privacy = 'private';
          }

          if (html.includes('profile_ban_info')) {
            if (/VAC ban/i.test(html)) vacBanned = true;
            const gameBanMatch = html.match(/(\d+)\s+game ban/i);
            if (gameBanMatch) gameBanCount = Number(gameBanMatch[1]);
          }

          if (!avatarUrl) {
            const avMatch = html.match(
              /https:\/\/avatars\.(?:fastly\.|akamai\.)?steamstatic\.com\/[a-z0-9_]+_full\.jpg/i
            );
            if (avMatch) avatarUrl = avMatch[0];
          }

          if (hoursPlayed === null) {
            const htmlHours = parseSteamCs2HoursFromHtml(html);
            if (htmlHours !== null) {
              hoursPlayed = htmlHours;
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. Server-side Steam Web API Promise.all bundle (GetPlayerSummaries, GetOwnedGames, GetSteamLevel, GetUserStatsForGame)
  if (steamId64 && steamKey) {
    const bundle = await fetchSteamWebApiBundle(steamId64, steamKey);
    if (bundle.nickname) {
      found = true;
      nickname = nickname || bundle.nickname;
    }
    if (bundle.avatarUrl && !avatarUrl) avatarUrl = bundle.avatarUrl;
    if (bundle.country && !country) country = bundle.country;
    if (bundle.privacy) privacy = bundle.privacy;
    if (bundle.onlineStatus && !onlineStatus) onlineStatus = bundle.onlineStatus;
    if (bundle.hoursPlayed !== null && hoursPlayed === null) {
      hoursPlayed = bundle.hoursPlayed;
    }
    if (bundle.steamLevel !== null) steamLevel = bundle.steamLevel;
    if (bundle.steamStats) steamStats = bundle.steamStats;
  }

  // 4. Steam Miniprofile supplement for avatar/level
  if (steamId64 && (!avatarUrl || steamLevel === null)) {
    const accountId = steam64ToAccountId(steamId64);
    if (accountId) {
      try {
        const miniRes = await fetchWithTimeout(
          `https://steamcommunity.com/miniprofile/${accountId}`,
          4500
        );
        if (miniRes.ok) {
          const miniHtml = await miniRes.text();
          found = true;
          const miniAvatar = miniHtml.match(
            /https:\/\/avatars\.(?:fastly\.|akamai\.)?steamstatic\.com\/[a-z0-9_]+\.jpg/i
          );
          if (miniAvatar && !avatarUrl) {
            avatarUrl = miniAvatar[0].replace('_medium.jpg', '_full.jpg');
          }
          const miniName = miniHtml.match(/class="persona[^"]*"[^>]*>([^<]+)</i);
          if (miniName && !nickname) {
            nickname = decodeXmlEntity(miniName[1]);
          }
          const lvlMatch = miniHtml.match(/class="friendPlayerLevelNum">(\d+)</i);
          if (lvlMatch && steamLevel === null) {
            steamLevel = Number(lvlMatch[1]);
          }
          const stateMatch = miniHtml.match(/class="persona_status[^"]*">([^<]+)</i);
          if (stateMatch && !onlineStatus) {
            onlineStatus = decodeXmlEntity(stateMatch[1]);
          }
        }
      } catch {
        // ignore miniprofile error
      }
    }
  }

  if (!found || !steamId64) return null;

  return {
    found: true,
    steamId64,
    nickname,
    avatarUrl,
    privacy,
    vacBanned,
    gameBanCount,
    steamLevel,
    onlineStatus,
    hoursPlayed,
    hoursStatus: hoursPlayed !== null ? 'VERIFIED' : 'PRIVATE',
    steamStats,
    steamUrl: `https://steamcommunity.com/profiles/${steamId64}`,
    country,
  };
}

interface FaceitPublicUser {
  id: string;
  nickname: string;
  avatar?: string;
  country?: string;
  verified?: boolean;
  games?: {
    cs2?: {
      faceit_elo?: number;
      skill_level?: number;
      region?: string;
      game_id?: string;
    };
  };
}

interface FaceitResolvedData {
  faceitId: string;
  nickname: string;
  steamId64?: string;
  avatarUrl?: string;
  countryCode: string;
  verified: boolean;
  faceitElo: number | null;
  faceitLevel: number | null;
  region: string;
  challengerRank?: number;
  isChallenger: boolean;
  matchesTotal: number | null;
  winrate: number | null;
  kd: number | null;
  hsPercent: number | null;
  adr: number | null;
  recentMatches: RecentMatch[];
}

function parseFaceitNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[%\s,]/g, '');
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

async function fetchFaceitStatsAndMatches(
  faceitId: string,
  faceitKey?: string
): Promise<{
  matchesTotal: number | null;
  winrate: number | null;
  kd: number | null;
  hsPercent: number | null;
  adr: number | null;
  recentMatches: RecentMatch[];
}> {
  let matchesTotal: number | null = null;
  let winrate: number | null = null;
  let kd: number | null = null;
  let hsPercent: number | null = null;
  let adr: number | null = null;
  const recentMatches: RecentMatch[] = [];

  if (faceitKey) {
    try {
      const [statsRes, historyRes] = await Promise.allSettled([
        fetchWithTimeout(`https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/stats/cs2`, 4500, {
          Authorization: `Bearer ${faceitKey}`,
        }),
        fetchWithTimeout(`https://open.faceit.com/data/v4/players/${encodeURIComponent(faceitId)}/history?game=cs2&limit=5`, 4500, {
          Authorization: `Bearer ${faceitKey}`,
        }),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value.ok) {
        const statsJson = (await statsRes.value.json()) as {
          lifetime?: Record<string, unknown>;
        };
        const lt = statsJson.lifetime;
        if (lt) {
          matchesTotal = parseFaceitNumber(lt.Matches);
          winrate = parseFaceitNumber(lt['Win Rate %']);
          kd = parseFaceitNumber(lt['Average K/D Ratio']);
          hsPercent = parseFaceitNumber(lt['Average Headshots %']);
          adr = parseFaceitNumber(lt.ADR);
        }
      }

      if (historyRes.status === 'fulfilled' && historyRes.value.ok) {
        const histJson = (await historyRes.value.json()) as {
          items?: Array<{ match_id?: string; finished_at?: number }>;
        };
        const matchIds = (histJson.items ?? [])
          .map((item) => item.match_id)
          .filter((id): id is string => Boolean(id))
          .slice(0, 5);

        if (matchIds.length > 0) {
          const matchDetails = await Promise.allSettled(
            matchIds.map((id) =>
              fetchWithTimeout(`https://open.faceit.com/data/v4/matches/${encodeURIComponent(id)}/stats`, 4000, {
                Authorization: `Bearer ${faceitKey}`,
              })
            )
          );

          const adrSamples: number[] = [];
          for (const detail of matchDetails) {
            if (detail.status !== 'fulfilled' || !detail.value.ok) continue;
            const mJson = (await detail.value.json()) as {
              rounds?: Array<{
                match_id?: string;
                round_stats?: { Map?: string; Score?: string };
                teams?: Array<{
                  team_stats?: { 'Team Win'?: string };
                  players?: Array<{
                    player_id?: string;
                    player_stats?: Record<string, string>;
                  }>;
                }>;
              }>;
            };
            const r = mJson.rounds?.[0];
            if (!r?.teams) continue;
            for (const team of r.teams) {
              const found = team.players?.find((p) => p.player_id === faceitId);
              if (!found?.player_stats) continue;
              const ps = found.player_stats;
              const mAdr = parseFaceitNumber(ps.ADR);
              const mKills = parseFaceitNumber(ps.Kills);
              const mDeaths = parseFaceitNumber(ps.Deaths);
              const mAssists = parseFaceitNumber(ps.Assists);
              const mHs = parseFaceitNumber(ps['Headshots %']);
              const mKd = parseFaceitNumber(ps['K/D Ratio']);
              if (mAdr !== null) adrSamples.push(mAdr);
              if (mKills !== null && mDeaths !== null) {
                recentMatches.push({
                  id: r.match_id || `fc-${recentMatches.length}`,
                  date: 'FACEIT',
                  map: (r.round_stats?.Map?.replace('de_', '').replace(/^[a-z]/, (c) => c.toUpperCase()) ||
                    'Mirage') as RecentMatch['map'],
                  score: r.round_stats?.Score || '—',
                  result: team.team_stats?.['Team Win'] === '1' ? 'W' : 'L',
                  kills: mKills,
                  deaths: mDeaths,
                  assists: mAssists ?? 0,
                  adr: mAdr ?? 0,
                  hsPercent: mHs ?? 0,
                  rating: mKd ?? 1,
                  eloDelta: 0,
                  source: 'FACEIT',
                  timeToDamageMs: 0,
                  prefireScore: 0,
                });
              }
            }
          }
          if (adr === null && adrSamples.length > 0) {
            adr = Number((adrSamples.reduce((a, b) => a + b, 0) / adrSamples.length).toFixed(1));
          }
        }
      }
    } catch {
      // Fall through cleanly to public FACEIT stats endpoints
    }
  }

  // Public FACEIT lifetime/recent stats endpoint fallback when FACEIT_KEY is absent or returned incomplete fields
  if (matchesTotal === null || adr === null) {
    try {
      const [pubLtRes, pubRecentRes] = await Promise.allSettled([
        fetchWithTimeout(
          `https://www.faceit.com/api/stats/v1/stats/users/${encodeURIComponent(faceitId)}/games/cs2`,
          4500
        ),
        fetchWithTimeout(
          `https://www.faceit.com/api/stats/v1/stats/time/users/${encodeURIComponent(faceitId)}/games/cs2?size=10`,
          4500
        ),
      ]);

      if (pubLtRes.status === 'fulfilled' && pubLtRes.value.ok) {
        const pubJson = (await pubLtRes.value.json()) as {
          lifetime?: Record<string, unknown>;
        };
        const lt = pubJson.lifetime;
        if (lt) {
          matchesTotal = matchesTotal ?? parseFaceitNumber(lt.m1 ?? lt.Matches);
          winrate = winrate ?? parseFaceitNumber(lt.k6 ?? lt['Win Rate %']);
          kd = kd ?? parseFaceitNumber(lt.k5 ?? lt['Average K/D Ratio']);
          hsPercent = hsPercent ?? parseFaceitNumber(lt.k8 ?? lt['Average Headshots %']);
          adr = adr ?? parseFaceitNumber(lt.ADR);
        }
      }

      if (pubRecentRes.status === 'fulfilled' && pubRecentRes.value.ok) {
        const items = (await pubRecentRes.value.json()) as Array<Record<string, unknown>>;
        if (Array.isArray(items) && items.length > 0) {
          const adrVals: number[] = [];
          for (const item of items) {
            const mAdr = parseFaceitNumber(item.c10 ?? item.ADR);
            if (mAdr !== null) adrVals.push(mAdr);
          }
          if (adr === null && adrVals.length > 0) {
            adr = Number((adrVals.reduce((a, b) => a + b, 0) / adrVals.length).toFixed(1));
          }
        }
      }
    } catch {
      // Public FACEIT stats endpoint optional
    }
  }

  return { matchesTotal, winrate, kd, hsPercent, adr, recentMatches };
}

async function fetchFaceitPublicUser(opts: {
  steamId64?: string;
  nickname?: string;
}): Promise<FaceitResolvedData | null> {
  let user: FaceitPublicUser | null = null;
  const faceitKey = getFaceitApiKey();

  // 0. Optional official FACEIT Data API v4 when server FACEIT_KEY is configured
  if (faceitKey && (opts.steamId64 || opts.nickname)) {
    try {
      const v4Url = opts.steamId64
        ? `https://open.faceit.com/data/v4/players?game=cs2&game_player_id=${encodeURIComponent(
            opts.steamId64
          )}`
        : `https://open.faceit.com/data/v4/players?nickname=${encodeURIComponent(
            opts.nickname!
          )}`;
      const v4Res = await fetchWithTimeout(v4Url, 5000, {
        Authorization: `Bearer ${faceitKey}`,
      });
      if (v4Res.ok) {
        const v4Json = (await v4Res.json()) as {
          player_id?: string;
          nickname?: string;
          avatar?: string;
          country?: string;
          verified?: boolean;
          games?: FaceitPublicUser['games'];
        };
        if (v4Json.player_id && v4Json.nickname) {
          user = {
            id: v4Json.player_id,
            nickname: v4Json.nickname,
            avatar: v4Json.avatar,
            country: v4Json.country,
            verified: v4Json.verified,
            games: v4Json.games,
          };
        }
      }
    } catch {
      // Fallback cleanly to FACEIT public endpoint
    }
  }

  if (!user && opts.steamId64) {
    try {
      const res = await fetchWithTimeout(
        `https://www.faceit.com/api/users/v1/users?game=cs2&game_id=${encodeURIComponent(
          opts.steamId64
        )}`,
        5500
      );
      if (res.ok) {
        const json = (await res.json()) as { payload?: FaceitPublicUser[] };
        if (json.payload && json.payload.length > 0) {
          user = json.payload[0];
        }
      }
    } catch {
      // ignore
    }
  }

  if (!user && opts.nickname) {
    try {
      const res = await fetchWithTimeout(
        `https://www.faceit.com/api/users/v1/nicknames/${encodeURIComponent(opts.nickname)}`,
        5500
      );
      if (res.ok) {
        const json = (await res.json()) as { payload?: FaceitPublicUser };
        if (json.payload?.id) {
          user = json.payload;
        }
      }
    } catch {
      // ignore
    }
  }

  if (!user) return null;

  const cs2 = user.games?.cs2;
  const elo = typeof cs2?.faceit_elo === 'number' ? cs2.faceit_elo : null;
  const region = cs2?.region || 'EU';
  let challengerRank: number | undefined;

  const [rankSettled, statsSettled] = await Promise.allSettled([
    elo && elo >= 3000
      ? fetchWithTimeout(
          `https://www.faceit.com/api/ranking/v1/globalranking/cs2/${encodeURIComponent(
            region
          )}/${encodeURIComponent(user.id)}`,
          4500
        )
      : Promise.resolve(null),
    fetchFaceitStatsAndMatches(user.id, faceitKey),
  ]);

  if (rankSettled.status === 'fulfilled' && rankSettled.value?.ok) {
    try {
      const rankJson = (await rankSettled.value.json()) as {
        payload?: number | { position?: number } | null;
      };
      const pos =
        typeof rankJson.payload === 'number'
          ? rankJson.payload
          : rankJson.payload?.position;
      if (typeof pos === 'number' && pos > 0 && pos <= 1000) {
        challengerRank = pos;
      }
    } catch {
      // optional ranking enrichment
    }
  }

  const faceitStats =
    statsSettled.status === 'fulfilled'
      ? statsSettled.value
      : { matchesTotal: null, winrate: null, kd: null, hsPercent: null, adr: null, recentMatches: [] };

  const levelInfo =
    elo !== null ? getFaceitLevel(elo, Boolean(challengerRank), challengerRank) : null;

  return {
    faceitId: user.id,
    nickname: user.nickname,
    steamId64: cs2?.game_id,
    avatarUrl: user.avatar || undefined,
    countryCode: (user.country || 'EU').toUpperCase(),
    verified: Boolean(user.verified),
    faceitElo: elo,
    faceitLevel: cs2?.skill_level ?? levelInfo?.level ?? null,
    region,
    challengerRank,
    isChallenger: Boolean(challengerRank && challengerRank <= 1000),
    matchesTotal: faceitStats.matchesTotal,
    winrate: faceitStats.winrate,
    kd: faceitStats.kd,
    hsPercent: faceitStats.hsPercent,
    adr: faceitStats.adr,
    recentMatches: faceitStats.recentMatches,
  };
}

function makeMetric<T>(
  value: T | null,
  source: DataMetric<T>['source'],
  fetchedAt: string,
  statusIfNull: TelemetryMetricStatus,
  reasonIfNull?: string
): DataMetric<T> {
  if (value !== null && value !== undefined) {
    return { value, source, fetchedAt, status: 'VERIFIED' };
  }
  return {
    value: null,
    source,
    fetchedAt,
    status: statusIfNull,
    reason: reasonIfNull,
  };
}

export async function getLiveHltvTop20(): Promise<PlayerProfile[]> {
  if (proListCache && proListCache.expiresAt > Date.now()) {
    return proListCache.data;
  }

  const catalog = await getCollectiblesCatalog();

  const settled = await Promise.allSettled(
    HLTV_TOP_20.map(async (pro) => {
      const liveFaceit = await fetchFaceitPublicUser({ steamId64: pro.steamId64 });
      const fetchedAt = new Date().toISOString();
      const syncedMedals = pro.medals.map((m) => {
        const match = Object.values(catalog).find((c) => c.id === m.id);
        return match ? { ...m, imageUrl: match.imageUrl } : m;
      });

      if (!liveFaceit) {
        const baselineProfile: PlayerProfile = {
          ...pro,
          medals: syncedMedals,
          lastSyncedAt: fetchedAt,
        };
        baselineProfile.profileReport = buildPlayerProfileReport(
          baselineProfile,
          'ok',
          checkAnomalies
        );
        return baselineProfile;
      }

      const resolvedElo = liveFaceit.faceitElo ?? pro.faceitElo;
      const resolvedLevel = liveFaceit.faceitLevel ?? pro.faceitLevel;

      const updatedProfile: PlayerProfile = {
        ...pro,
        avatarUrl: liveFaceit.avatarUrl || pro.avatarUrl,
        faceitNickname: liveFaceit.nickname || pro.faceitNickname,
        faceitUrl: `https://www.faceit.com/en/players/${liveFaceit.nickname}`,
        faceitElo: resolvedElo,
        faceitLevel: resolvedLevel,
        isChallenger: liveFaceit.isChallenger || pro.isChallenger,
        challengerRank: liveFaceit.challengerRank ?? pro.challengerRank,
        countryCode: liveFaceit.countryCode || pro.countryCode,
        medals: syncedMedals,
        telemetry: pro.telemetry
          ? {
              ...pro.telemetry,
              faceitElo: makeMetric(resolvedElo, 'FACEIT_API_V4', fetchedAt, 'UNRANKED'),
              faceitLevel: makeMetric(resolvedLevel, 'FACEIT_API_V4', fetchedAt, 'UNRANKED'),
            }
          : undefined,
        lastSyncedAt: fetchedAt,
        dataSources: ['FACEIT Live API', 'Steam Community CDN', 'HLTV Pro Baseline'],
      };
      updatedProfile.profileReport = buildPlayerProfileReport(
        updatedProfile,
        'ok',
        checkAnomalies
      );
      return updatedProfile;
    })
  );

  const hydrated = settled.map((entry, idx) =>
    entry.status === 'fulfilled'
      ? entry.value
      : {
          ...HLTV_TOP_20[idx],
          profileReport: buildPlayerProfileReport(HLTV_TOP_20[idx], 'ok', checkAnomalies),
        }
  );

  proListCache = {
    expiresAt: Date.now() + PRO_CACHE_TTL_MS,
    data: hydrated,
  };

  return hydrated;
}

export async function resolvePlayerTelemetry(rawQuery: string): Promise<PlayerSearchResponse> {
  const parsed = parsePlayerIdentifier(rawQuery);
  if (!parsed.valid) {
    return buildCanonicalPlayerResponse({
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        title: 'Некорректный идентификатор',
        message:
          parsed.reason ||
          'Введите 17-значный SteamID64, ссылку Steam (/id/... или /profiles/...) или ник FACEIT.',
      },
    });
  }

  const cacheKey = `${parsed.type}:${parsed.value.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // In-Flight Mutex: deduplicate concurrent identical lookups before external requests hit rate limits
  const existingInFlight = inFlightPlayerLookups.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const lookupPromise = performPlayerLookup(parsed, cacheKey).finally(() => {
    inFlightPlayerLookups.delete(cacheKey);
  });
  inFlightPlayerLookups.set(cacheKey, lookupPromise);
  return lookupPromise;
}

function classifyPromiseErrorReason(err: unknown): Reason {
  const name = (err as Error)?.name ?? '';
  const msg = String((err as Error)?.message ?? '').toLowerCase();
  if (name === 'AbortError' || msg.includes('abort') || msg.includes('timeout')) {
    return 'timeout';
  }
  if (msg.includes('429') || msg.includes('rate')) {
    return 'rate_limited';
  }
  return 'request_error';
}

async function performPlayerLookup(
  parsed: ReturnType<typeof parsePlayerIdentifier>,
  cacheKey: string
): Promise<PlayerSearchResponse> {
  const matchedPro = findVerifiedProByQuery(parsed.value);

  let steamData: SteamPublicData | null = null;
  let faceitData: FaceitResolvedData | null = null;
  let faceitFailedReason: Reason | undefined;

  if (parsed.type === 'steamid64' || parsed.type === 'vanity') {
    const steamSettled = await Promise.allSettled([
      fetchSteamPublicData(parsed.type, parsed.value),
    ]);
    steamData = steamSettled[0].status === 'fulfilled' ? steamSettled[0].value : null;

    const resolvedSteam64 =
      steamData?.steamId64 ??
      (parsed.type === 'steamid64' ? parsed.value : matchedPro?.steamId64);
    const faceitSettled = await Promise.allSettled([
      fetchFaceitPublicUser({
        steamId64: resolvedSteam64,
        nickname: steamData?.nickname,
      }),
    ]);
    if (faceitSettled[0].status === 'fulfilled') {
      faceitData = faceitSettled[0].value;
    } else {
      faceitFailedReason = classifyPromiseErrorReason(faceitSettled[0].reason);
    }
  } else if (matchedPro) {
    const [sRes, fRes] = await Promise.allSettled([
      fetchSteamPublicData('steamid64', matchedPro.steamId64),
      fetchFaceitPublicUser({ steamId64: matchedPro.steamId64 }),
    ]);
    steamData = sRes.status === 'fulfilled' ? sRes.value : null;
    if (fRes.status === 'fulfilled') {
      faceitData = fRes.value;
    } else {
      faceitFailedReason = classifyPromiseErrorReason(fRes.reason);
    }
  } else {
    const fSettled = await Promise.allSettled([
      fetchFaceitPublicUser({ nickname: parsed.value }),
    ]);
    if (fSettled[0].status === 'fulfilled') {
      faceitData = fSettled[0].value;
    } else {
      faceitFailedReason = classifyPromiseErrorReason(fSettled[0].reason);
    }
    if (faceitData?.steamId64) {
      steamData = await fetchSteamPublicData('steamid64', faceitData.steamId64);
    } else {
      const vanityAttempt = await fetchSteamPublicData('vanity', parsed.value);
      if (vanityAttempt) {
        steamData = vanityAttempt;
        if (!faceitData && vanityAttempt.steamId64) {
          faceitData = await fetchFaceitPublicUser({ steamId64: vanityAttempt.steamId64 });
        }
      }
    }
  }

  const steamId64 = steamData?.steamId64 ?? faceitData?.steamId64 ?? matchedPro?.steamId64;

  if (!steamData && !faceitData && !matchedPro) {
    return buildCanonicalPlayerResponse({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        title: 'Игрок не найден',
        message:
          'Профиль не обнаружен в публичных базах Steam Community и FACEIT. Проверьте SteamID64, ссылку /id/... или ник FACEIT.',
      },
    });
  }

  if (steamData && (steamData.vacBanned || steamData.gameBanCount > 0)) {
    const bannedResp = buildCanonicalPlayerResponse({
      ok: false,
      error: {
        code: 'BANNED_PROFILE',
        title: 'Обнаружена блокировка анти-чита (VAC / Game Ban)',
        message: `Публичный профиль Steam (${steamData.nickname || steamId64}) имеет активную блокировку: ${
          steamData.vacBanned ? 'VAC Ban' : ''
        }${steamData.vacBanned && steamData.gameBanCount > 0 ? ' + ' : ''}${
          steamData.gameBanCount > 0 ? `Game Ban (${steamData.gameBanCount})` : ''
        }.`,
        banDetails: {
          vacBanned: steamData.vacBanned,
          gameBanCount: steamData.gameBanCount,
          faceitBanned: false,
        },
      },
    });
    searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data: bannedResp });
    return bannedResp;
  }

  if (steamData?.privacy === 'private' && !faceitData && !matchedPro) {
    const privResp = buildCanonicalPlayerResponse({
      ok: false,
      error: {
        code: 'PRIVATE_PROFILE',
        title: 'Профиль Steam скрыт',
        message:
          'Владелец скрыл профиль Steam, а привязанный аккаунт FACEIT не обнаружен. Откройте профиль в настройках приватности Steam.',
      },
    });
    searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data: privResp });
    return privResp;
  }

  const proOverlay =
    matchedPro ?? (steamId64 ? findVerifiedProByQuery(steamId64) : null);

  const [catalogRes, invRes, leetifyRes] = await Promise.allSettled([
    getCollectiblesCatalog(),
    steamId64 && !proOverlay
      ? fetchSteamInventoryBadges(steamId64)
      : Promise.resolve<SteamInventoryResult>({ status: 'public', badges: [] }),
    steamId64 ? fetchLeetifyProfile(steamId64) : Promise.resolve(null),
  ]);

  const catalog =
    catalogRes.status === 'fulfilled' ? catalogRes.value : VERIFIED_COLLECTIBLE_CATALOG;
  const invResult: SteamInventoryResult =
    invRes.status === 'fulfilled' ? invRes.value : { status: 'rate_limited', badges: [] };
  const leetify = leetifyRes.status === 'fulfilled' ? leetifyRes.value : null;

  const inventoryReason: Reason | undefined =
    invRes.status === 'rejected'
      ? classifyPromiseErrorReason(invRes.reason)
      : invResult.status === 'private'
      ? 'private_profile'
      : invResult.status === 'rate_limited'
      ? 'rate_limited'
      : undefined;

  const fetchedAt = new Date().toISOString();
  const sources: string[] = [];
  if (steamData) sources.push('Steam Community Public');
  if (steamData?.steamStats) sources.push('Steam Web API Stats');
  if (faceitData && faceitData.faceitElo !== null) sources.push('FACEIT Public API');
  if (invResult.badges.length > 0) sources.push('Steam CS2 Inventory');
  if (leetify) sources.push('Leetify Telemetry API');
  if (proOverlay) sources.push('HLTV Pro Baseline');

  const resolvedPremier = leetify?.premierRating ?? proOverlay?.premierRating ?? null;
  const resolvedHours = steamData?.hoursPlayed ?? null;
  const resolvedFaceitElo = faceitData?.faceitElo ?? proOverlay?.faceitElo ?? null;
  const resolvedFaceitLevel = faceitData?.faceitLevel ?? proOverlay?.faceitLevel ?? null;
  const resolvedWinrate =
    faceitData?.winrate ?? leetify?.winrate ?? proOverlay?.winrate ?? null;
  const resolvedMatchesTotal =
    faceitData?.matchesTotal ?? proOverlay?.matchesTotal ?? null;

  const unavailableNotes: string[] = [];
  if (steamData?.privacy === 'private') {
    unavailableNotes.push('Профиль Steam скрыт настройками приватности.');
  } else if (resolvedHours === null) {
    unavailableNotes.push('Игровая статистика и часы CS2 скрыты в настройках приватности Steam.');
  }
  if (!proOverlay && invResult.status === 'private') {
    unavailableNotes.push('Инвентарь скрыт настройками приватности Steam.');
  } else if (!proOverlay && invResult.status === 'rate_limited') {
    unavailableNotes.push('Steam временно ограничил чтение инвентаря CS2.');
  }
  if (resolvedFaceitElo === null && !proOverlay) {
    unavailableNotes.push('Аккаунт FACEIT CS2 не привязан к данному SteamID64.');
  }
  if (resolvedPremier === null) {
    unavailableNotes.push(
      'Рейтинг Premier скрыт настройками приватности или не откалиброван (<10 побед).'
    );
  }

  // Strictly individualized trophies for verified pros, real Steam inventory badges for regular users, ZERO fake fallback medals!
  const finalMedals: CS2Medal[] = proOverlay
    ? proOverlay.medals.map((m) => {
        const match = Object.values(catalog).find((c) => c.id === m.id);
        return match ? { ...m, imageUrl: match.imageUrl } : m;
      })
    : invResult.badges;

  const faceitOrLeetifyHasCombat =
    Boolean(faceitData && (faceitData.kd !== null || faceitData.adr !== null || faceitData.hsPercent !== null)) ||
    Boolean(leetify && (leetify.aim !== null || leetify.kd !== null || leetify.adr !== null));

  const mergedMetrics = proOverlay?.metrics
    ? proOverlay.metrics
    : faceitOrLeetifyHasCombat
    ? {
        positioning: leetify?.positioning ?? null,
        aim: leetify?.aim ?? null,
        economyScore: null,
        clutch1v1Pct: null,
        clutch1v2Pct: null,
        clutch1v3Pct: null,
        clutchOverallPct: null,
        kd: faceitData?.kd ?? leetify?.kd ?? steamData?.steamStats?.kd ?? null,
        avgKills: null,
        adr: faceitData?.adr ?? leetify?.adr ?? null,
        hsPercent: faceitData?.hsPercent ?? leetify?.hsPercent ?? steamData?.steamStats?.hsPercent ?? null,
        entrySuccessPct: null,
        entryAttemptPct: null,
        utilityDamagePerRound: leetify?.utility ?? null,
        consistency: null,
        timeToDamageMs: null,
        prefireSuspicion: null,
        formTrend: [],
      }
    : null;

  const effectiveKd = mergedMetrics?.kd ?? steamData?.steamStats?.kd ?? null;

  const premierStatus: TelemetryMetricStatus =
    resolvedPremier !== null
      ? 'VERIFIED'
      : steamData?.privacy === 'private'
      ? 'PRIVATE'
      : 'UNRANKED';

  const telemetry: PlayerTelemetryEnvelope = {
    hoursPlayed: makeMetric(
      resolvedHours,
      'STEAM_COMMUNITY',
      fetchedAt,
      'PRIVATE',
      'Скрыто в Steam'
    ),
    premierRating: makeMetric(
      resolvedPremier,
      'AGGREGATOR_PROXY',
      fetchedAt,
      premierStatus === 'PRIVATE' ? 'PRIVATE' : 'UNRANKED',
      'Рейтинг Premier скрыт настройками приватности или не откалиброван (<10 побед)'
    ),
    faceitElo: makeMetric(
      resolvedFaceitElo,
      'FACEIT_API_V4',
      fetchedAt,
      'UNRANKED',
      'Аккаунт FACEIT не найден'
    ),
    faceitLevel: makeMetric(
      resolvedFaceitLevel,
      'FACEIT_API_V4',
      fetchedAt,
      'UNRANKED',
      'Аккаунт FACEIT не найден'
    ),
    winrate: makeMetric(
      resolvedWinrate,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    kd: makeMetric(
      effectiveKd,
      steamData?.steamStats && !mergedMetrics?.kd ? 'STEAM_COMMUNITY' : 'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    adr: makeMetric(
      mergedMetrics?.adr ?? null,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    hsPercent: makeMetric(
      mergedMetrics?.hsPercent ?? null,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    aim: makeMetric(
      mergedMetrics?.aim ?? null,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    positioning: makeMetric(
      mergedMetrics?.positioning ?? null,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    utilityDamagePerRound: makeMetric(
      mergedMetrics?.utilityDamagePerRound ?? null,
      'AGGREGATOR_PROXY',
      fetchedAt,
      'SOURCE_UNAVAILABLE'
    ),
    inventoryStatus: proOverlay
      ? 'VERIFIED'
      : invResult.status === 'public'
      ? 'VERIFIED'
      : invResult.status === 'private'
      ? 'PRIVATE'
      : 'SOURCE_UNAVAILABLE',
  };

  const resolvedProfile: PlayerProfile = {
    id: (proOverlay?.id ?? faceitData?.nickname ?? steamId64 ?? parsed.value).toLowerCase(),
    steamId64: steamId64 || 'Нет данных',
    vanityUrl: parsed.value,
    nickname: proOverlay?.nickname ?? faceitData?.nickname ?? steamData?.nickname ?? parsed.value,
    realName: proOverlay?.realName,
    country: proOverlay?.country ?? steamData?.country ?? (faceitData?.countryCode || 'Не указана'),
    countryCode: proOverlay?.countryCode ?? faceitData?.countryCode ?? 'EU',
    team: proOverlay?.team,
    hltvRank: proOverlay?.hltvRank,
    verified: Boolean(proOverlay?.verified || faceitData?.verified),
    avatarUrl: faceitData?.avatarUrl || steamData?.avatarUrl || proOverlay?.avatarUrl || null,
    faceitNickname: faceitData?.nickname ?? proOverlay?.faceitNickname ?? null,
    faceitUrl: faceitData
      ? `https://www.faceit.com/en/players/${faceitData.nickname}`
      : proOverlay?.faceitUrl ?? null,
    steamUrl:
      steamData?.steamUrl ??
      (steamId64 ? `https://steamcommunity.com/profiles/${steamId64}` : null),
    steamLevel: steamData?.steamLevel ?? null,
    onlineStatus: steamData?.onlineStatus ?? null,
    hoursPlayed: resolvedHours,
    accountAgeDays: null,
    premierRating: resolvedPremier,
    premierSource:
      resolvedPremier !== null
        ? 'api'
        : steamData?.privacy === 'private'
        ? 'private'
        : 'uncalibrated',
    faceitElo: resolvedFaceitElo,
    faceitLevel: resolvedFaceitLevel,
    isChallenger: Boolean(faceitData?.isChallenger || proOverlay?.isChallenger),
    challengerRank: faceitData?.challengerRank ?? proOverlay?.challengerRank,
    winrate: resolvedWinrate,
    matchesTotal: resolvedMatchesTotal,
    banStatus: {
      vacBanned: steamData?.vacBanned ?? false,
      gameBanCount: steamData?.gameBanCount ?? 0,
      faceitBanned: false,
    },
    privacy: steamData?.privacy ?? 'public',
    inventoryStatus: proOverlay ? 'public' : invResult.status,
    steamStats: steamData?.steamStats ?? null,
    telemetry,
    medals: finalMedals,
    medalCatalog: Object.values(catalog),
    metrics: mergedMetrics,
    maps: proOverlay?.maps ?? [],
    weapons: proOverlay?.weapons ?? steamData?.steamStats?.weapons ?? [],
    recentMatches: faceitData?.recentMatches ?? [],
    lastSyncedAt: fetchedAt,
    dataSources: sources.length > 0 ? sources : ['Публичный поиск'],
    unavailableNotes,
  };

  const sourcesFailed: string[] = [];
  if (!steamData) sourcesFailed.push('Steam Community Public');
  if (resolvedFaceitElo === null) sourcesFailed.push('FACEIT CS2');
  if (resolvedPremier === null) sourcesFailed.push('Premier Game Coordinator');
  if (!proOverlay && invResult.status !== 'public') sourcesFailed.push('Steam Inventory');

  const reportHints: BuildReportSourceHints = {
    faceitFailedReason,
    steamPrivate: steamData?.privacy === 'private',
    inventoryReason,
    sourcesOk: sources,
    sourcesFailed,
  };
  const reportStatus =
    steamData?.privacy === 'private' && resolvedHours === null && resolvedFaceitElo === null
      ? 'private'
      : 'ok';
  resolvedProfile.profileReport = buildPlayerProfileReport(
    resolvedProfile,
    reportStatus,
    checkAnomalies,
    reportHints
  );

  const response = buildCanonicalPlayerResponse({ ok: true, player: resolvedProfile });
  searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data: response });
  return response;
}

export function buildCanonicalPlayerResponse(
  res: PlayerSearchResponse
): PlayerSearchResponse {
  if (!res.ok || !res.player) {
    const status: PlayerSearchResponse['status'] =
      res.error?.code === 'PRIVATE_PROFILE' ? 'private' : 'not_found';
    return {
      ...res,
      ok: false,
      status,
    };
  }

  const p = res.player;
  const faceitObj =
    p.faceitElo !== null && p.faceitLevel !== null
      ? {
          elo: p.faceitElo,
          level: p.faceitLevel,
          nickname: p.faceitNickname || p.nickname,
          isChallenger: p.isChallenger,
          challengerRank: p.challengerRank,
          url: p.faceitUrl || undefined,
        }
      : null;

  const premierObj: NonNullable<PlayerSearchResponse['premier']> =
    p.premierRating !== null
      ? {
          value: p.premierRating,
          status: 'verified',
        }
      : {
          value: null,
          status: 'unranked_or_private',
          message:
            'Рейтинг Premier скрыт настройками приватности или не откалиброван (<10 побед)',
        };

  const canonicalStatus =
    p.privacy === 'private' && p.hoursPlayed === null && !faceitObj ? 'private' : 'ok';
  const profileReport =
    p.profileReport ?? buildPlayerProfileReport(p, canonicalStatus, checkAnomalies);

  return {
    ok: true,
    status: canonicalStatus,
    steamid: p.steamId64,
    personaName: p.nickname,
    avatar: p.avatarUrl ?? null,
    hoursCS2: p.hoursPlayed,
    steamLevel: p.steamLevel ?? null,
    stats: p.steamStats ?? null,
    medals: p.medals,
    medalsStatus: p.inventoryStatus ?? 'public',
    faceit: faceitObj,
    premier: premierObj,
    profileReport,
    player: p,
  };
}

export async function handleTelemetryPlayerRequest(
  req: { query: Record<string, unknown> },
  res: { json: (body: unknown) => void; status: (code: number) => { json: (body: unknown) => void } }
): Promise<void> {
  const rawQuery =
    typeof req.query.q === 'string'
      ? req.query.q
      : typeof req.query.steamid === 'string'
      ? req.query.steamid
      : '';
  if (!rawQuery.trim()) {
    res.status(400).json({
      ok: false,
      status: 'not_found',
      error: {
        code: 'INVALID_INPUT',
        title: 'Пустой запрос',
        message: 'Передайте параметр q или steamid (SteamID64, /id/... или ник FACEIT).',
      },
    });
    return;
  }
  const result = await resolvePlayerTelemetry(rawQuery);
  res.json(buildCanonicalPlayerResponse(result));
}

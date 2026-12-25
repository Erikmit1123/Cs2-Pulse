import type { PlayerProfile } from '../types/cs2';
import type {
  AnalysisFlag,
  Field,
  PlayerProfileReport,
  Reason,
  StrictTelemetrySource,
} from '../types/telemetry';

export const MIN_MATCHES_FOR_CONCLUSION = 20;
export const PRELIMINARY_BENCHMARKS_NOTE =
  'Предварительные ориентиры распределения (не официальная норма CS2).';

export function hasEnoughSample(matches: number | null | undefined): boolean {
  return matches !== null && matches !== undefined && Number.isFinite(matches) && matches >= MIN_MATCHES_FOR_CONCLUSION;
}

/**
 * Safe division enforcing strict zero-division & null safety.
 * Never coerces null to 0 or denominator to 1.
 */
export function safeRatio(
  a: number | null | undefined,
  b: number | null | undefined
): number | null {
  if (a === null || a === undefined || b === null || b === undefined) {
    return null;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) {
    return null;
  }
  return Number((a / b).toFixed(2));
}

/**
 * Safe percentage calculation (0..100). Returns null if denominator is 0 or null.
 */
export function safePercent(
  a: number | null | undefined,
  b: number | null | undefined
): number | null {
  if (a === null || a === undefined || b === null || b === undefined) {
    return null;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) {
    return null;
  }
  return Number(((a / b) * 100).toFixed(1));
}

/**
 * Strictly wraps a value into Field<T>, enforcing null !== 0 and explicit Reason when missing.
 */
export function makeField<T>(
  value: T | null | undefined,
  source: StrictTelemetrySource,
  updatedAt: string | null,
  reasonIfNull: Reason = 'source_no_field'
): Field<T> {
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'number' && !Number.isFinite(value))
  ) {
    return {
      value: null,
      reason: reasonIfNull,
      source,
      updatedAt,
    };
  }

  return {
    value,
    source,
    updatedAt,
  };
}

/**
 * Strictly converts Steam playtime_forever (minutes) into hours using Math.round.
 */
export function parsePlaytimeForeverHours(
  playtimeMinutes: number | null | undefined
): number | null {
  if (
    playtimeMinutes === null ||
    playtimeMinutes === undefined ||
    !Number.isFinite(playtimeMinutes) ||
    playtimeMinutes < 0
  ) {
    return null;
  }
  return Math.round(playtimeMinutes / 60);
}

export interface BuildReportSourceHints {
  faceitFailedReason?: Reason;
  steamPrivate?: boolean;
  inventoryReason?: Reason;
  sourcesOk?: string[];
  sourcesFailed?: string[];
}

/**
 * Deterministic Layer 2/3 builder converting a PlayerProfile into the normalized PlayerProfileReport.
 * Never uses AI and never substitutes 0 for null metrics.
 */
export function buildPlayerProfileReport(
  player: PlayerProfile,
  status: PlayerProfileReport['status'] = 'ok',
  anomalyChecker?: (report: PlayerProfileReport) => AnalysisFlag[],
  hints?: BuildReportSourceHints
): PlayerProfileReport {
  const updatedAt = player.lastSyncedAt || null;
  const isPrivate = hints?.steamPrivate ?? player.privacy === 'private';
  const steamNullReason: Reason = isPrivate ? 'private_profile' : 'source_no_field';
  const faceitNullReason: Reason =
    hints?.faceitFailedReason ??
    (player.faceitElo === null ? 'not_played_mode' : 'source_no_field');

  const mmKdVal =
    player.steamStats?.kd ??
    safeRatio(player.steamStats?.kills, player.steamStats?.deaths) ??
    null;
  const mmHsVal = player.steamStats?.hsPercent ?? null;
  const mmWinrateVal = player.steamStats?.winrate ?? null;
  const mmMatchesVal = player.steamStats?.matchesPlayed ?? null;

  const faceitMatches = player.matchesTotal ?? null;
  const faceitKd = player.metrics?.kd ?? null;
  const faceitHs = player.metrics?.hsPercent ?? null;
  const faceitAdr = player.metrics?.adr ?? null;
  const faceitWinrate = player.winrate ?? null;

  const premierStatus: PlayerProfileReport['modes']['premier']['status'] =
    player.premierRating !== null
      ? 'calibrated'
      : isPrivate
      ? 'private'
      : player.premierSource === 'uncalibrated'
      ? 'not_calibrated'
      : 'source_unavailable';

  const premierReason: Reason =
    premierStatus === 'private'
      ? 'private_profile'
      : premierStatus === 'not_calibrated'
      ? 'not_calibrated'
      : 'source_no_field';

  const weaponsList =
    player.weapons.length > 0
      ? player.weapons.map((w) => ({
          id: w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: w.name,
          accuracy: w.accuracyPct ?? null,
          hsPercent: w.hsPercent ?? null,
        }))
      : null;

  const medalsReason: Reason =
    hints?.inventoryReason ??
    (player.inventoryStatus === 'private'
      ? 'private_profile'
      : player.inventoryStatus === 'rate_limited'
      ? 'rate_limited'
      : 'source_no_field');

  const medalsList =
    player.medals.length > 0
      ? player.medals.map((m) => ({
          id: m.id,
          name: m.name,
          icon_url: m.imageUrl || '',
          verified: !m.name.startsWith('Неизвестная медаль #'),
        }))
      : player.inventoryStatus === 'public'
      ? []
      : null;

  const sampleMatches = faceitMatches ?? mmMatchesVal;

  const report: PlayerProfileReport = {
    status,
    steamid: /^\d{17}$/.test(player.steamId64) ? player.steamId64 : null,
    profile: {
      name: player.nickname,
      avatar: player.avatarUrl ?? null,
      steamLevel: makeField<number>(player.steamLevel ?? null, 'steam', updatedAt, steamNullReason),
    },
    hoursCS2: makeField<number>(player.hoursPlayed, 'steam', updatedAt, steamNullReason),
    sample: {
      matches: sampleMatches,
      enough: hasEnoughSample(sampleMatches),
      required: MIN_MATCHES_FOR_CONCLUSION,
    },
    modes: {
      mm: {
        kd: makeField<number>(mmKdVal, 'steam', updatedAt, steamNullReason),
        hsPercent: makeField<number>(mmHsVal, 'steam', updatedAt, steamNullReason),
        adr: makeField<number>(null, 'steam', updatedAt, 'source_no_field'),
        winrate: makeField<number>(mmWinrateVal, 'steam', updatedAt, steamNullReason),
        matches: makeField<number>(mmMatchesVal, 'steam', updatedAt, steamNullReason),
      },
      faceit: {
        elo: makeField<number>(player.faceitElo, 'faceit', updatedAt, faceitNullReason),
        level: makeField<number>(player.faceitLevel, 'faceit', updatedAt, faceitNullReason),
        matches: makeField<number>(
          faceitMatches,
          'faceit',
          updatedAt,
          player.faceitElo === null ? faceitNullReason : 'source_no_field'
        ),
        kd: makeField<number>(
          faceitKd,
          'calc',
          updatedAt,
          player.faceitElo === null ? faceitNullReason : 'source_no_field'
        ),
        hsPercent: makeField<number>(
          faceitHs,
          'calc',
          updatedAt,
          player.faceitElo === null ? faceitNullReason : 'source_no_field'
        ),
        adr: makeField<number>(
          faceitAdr,
          'faceit',
          updatedAt,
          player.faceitElo === null ? faceitNullReason : 'source_no_field'
        ),
        winrate: makeField<number>(
          faceitWinrate,
          'faceit',
          updatedAt,
          player.faceitElo === null ? faceitNullReason : 'source_no_field'
        ),
      },
      premier: {
        rating: makeField<number>(player.premierRating, 'bot_gc', updatedAt, premierReason),
        status: premierStatus,
      },
    },
    weapons: makeField(weaponsList, 'demoparser', updatedAt, 'source_no_field'),
    medals: makeField(medalsList, 'inventory', updatedAt, medalsReason),
    flags: [],
    dataQuality: {
      sourcesOk: hints?.sourcesOk ?? player.dataSources ?? [],
      sourcesFailed: hints?.sourcesFailed ?? [],
      preliminaryBenchmarksNote: PRELIMINARY_BENCHMARKS_NOTE,
    },
  };

  if (anomalyChecker) {
    report.flags = anomalyChecker(report);
  }

  return report;
}

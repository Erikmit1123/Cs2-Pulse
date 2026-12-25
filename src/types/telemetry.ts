export type Reason =
  | 'private_profile'
  | 'not_played_mode'
  | 'source_no_field'
  | 'rate_limited'
  | 'request_error'
  | 'timeout'
  | 'not_calibrated';

export const REASON_LABELS: Record<Reason, string> = {
  private_profile: 'Профиль или данные игры скрыты в Steam',
  not_played_mode: 'Нет матчей в данном режиме',
  source_no_field: 'Источник не отдаёт поле (нужен разбор .dem)',
  rate_limited: 'Превышен лимит запросов к источнику',
  request_error: 'Сетевая ошибка или сбой шлюза источника',
  timeout: 'Источник не ответил вовремя',
  not_calibrated: 'Ранг не откалиброван (<10 побед)',
};

export type StrictTelemetrySource =
  | 'steam'
  | 'faceit'
  | 'inventory'
  | 'bot_gc'
  | 'demoparser'
  | 'calc';

export interface Field<T> {
  value: T | null;
  reason?: Reason;
  source: StrictTelemetrySource;
  updatedAt: string | null;
}

export interface AnalysisFlag {
  id: string;
  level: 'info' | 'review' | 'data_quality';
  mode?: 'mm' | 'faceit';
  metric: string;
  value: number;
  benchmarkP99?: number;
  text: string;
  reasons: string[];
}

export interface PlayerProfileReport {
  status: 'ok' | 'private' | 'not_found' | 'error';
  steamid: string | null;
  profile: {
    name: string;
    avatar: string | null;
    steamLevel: Field<number>;
  };
  hoursCS2: Field<number>;
  sample: {
    matches: number | null;
    enough: boolean;
    required: number;
  };
  modes: {
    mm: {
      kd: Field<number>;
      hsPercent: Field<number>;
      adr: Field<number>;
      winrate: Field<number>;
      matches: Field<number>;
    };
    faceit: {
      elo: Field<number>;
      level: Field<number>;
      matches: Field<number>;
      kd: Field<number>;
      hsPercent: Field<number>;
      adr: Field<number>;
      winrate: Field<number>;
    };
    premier: {
      rating: Field<number>;
      status: 'calibrated' | 'not_calibrated' | 'private' | 'source_unavailable';
    };
  };
  weapons: Field<
    Array<{
      id: string;
      name: string;
      accuracy: number | null;
      hsPercent: number | null;
    }>
  >;
  medals: Field<
    Array<{
      id: string;
      name: string;
      icon_url: string;
      verified: boolean;
    }>
  >;
  flags: AnalysisFlag[];
  dataQuality: {
    sourcesOk: string[];
    sourcesFailed: string[];
    preliminaryBenchmarksNote: string;
  };
}

export type TelemetrySource =
  | StrictTelemetrySource
  | 'FACEIT_API_V4'
  | 'STEAM_COMMUNITY'
  | 'DEMOPARSER2'
  | 'AGGREGATOR_PROXY';

export type TelemetryMetricStatus =
  | 'VERIFIED'
  | 'UNRANKED'
  | 'PRIVATE'
  | 'SOURCE_UNAVAILABLE';

export interface DataMetric<T> {
  value: T | null;
  source: TelemetrySource;
  fetchedAt: string; // ISO String
  status: TelemetryMetricStatus;
  reason?: string;
}

export interface PlayerTrophy {
  id: string;
  name: string;
  year: number;
  category: 'service' | 'operation' | 'major' | 'trophy';
  tier: 'bronze' | 'silver' | 'gold' | 'diamond' | 'emerald' | 'ruby' | 'hltv';
  detail: string;
  tournament?: string;
  placement?: string;
  imageUrl?: string;
}

export interface PlayerTelemetryEnvelope {
  hoursPlayed: DataMetric<number>;
  premierRating: DataMetric<number>;
  faceitElo: DataMetric<number>;
  faceitLevel: DataMetric<number>;
  winrate: DataMetric<number>;
  kd: DataMetric<number>;
  adr: DataMetric<number>;
  hsPercent: DataMetric<number>;
  aim: DataMetric<number>;
  positioning: DataMetric<number>;
  utilityDamagePerRound: DataMetric<number>;
  inventoryStatus: TelemetryMetricStatus;
}

export type VerifiedPlayerRole =
  | 'AWPer'
  | 'Entry'
  | 'Support'
  | 'Lurker'
  | 'Rifler'
  | 'IGL';

export interface VerifiedPlayerStats {
  playerId: string;
  steamId64: string;
  nickname: string;
  verified: boolean;
  privacy: 'public' | 'private';
  banStatus: {
    vacBanned: boolean;
    gameBanCount: number;
    faceitBanned: boolean;
  };
  hoursPlayed: DataMetric<number>;
  premierRating: DataMetric<number>;
  faceitElo: DataMetric<number>;
  faceitLevel: DataMetric<number>;
  isChallenger: boolean;
  challengerRank?: number;
  winrate: DataMetric<number>;
  kd: DataMetric<number>;
  adr: DataMetric<number>;
  hsPercent: DataMetric<number>;
  aim: DataMetric<number>;
  positioning: DataMetric<number>;
  utilityDamagePerRound: DataMetric<number>;
  entryAttemptPct: number | null;
  entrySuccessPct: number | null;
  clutch1v1Pct: number | null;
  clutch1v2Pct: number | null;
  clutch1v3Pct: number | null;
  clutchOverallPct: number | null;
  consistency: number | null;
  timeToDamageMs: number | null;
  prefireSuspicion: number | null;
  economyScore: number | null;
  avgKills: number | null;
  formTrend: number[];
  awpKillSharePct: number;
  rifleKillSharePct: number;
  pistolKillSharePct: number;
  utilityKillSharePct: number;
  awpAccuracyPct: number | null;
  recentMatchSummaries: Array<{
    matchId: string;
    map: string;
    date: string;
    hsPercent: number;
    timeToDamageMs: number;
    prefireScore: number;
  }>;
}

export interface DemoDamageEvent {
  tick: number;
  round: number;
  isWarmupPeriod: boolean;
  attackerId: string;
  attackerTeam: 'CT' | 'T';
  victimId: string;
  victimTeam: 'CT' | 'T';
  dmgHealth: number;
  targetRemainingHp: number;
}

export interface DemoKillEvent {
  tick: number;
  round: number;
  isWarmupPeriod: boolean;
  attackerId: string | null;
  attackerTeam: 'CT' | 'T' | 'WORLD';
  victimId: string;
  victimTeam: 'CT' | 'T';
  assisterId?: string | null;
  assisterTeam?: 'CT' | 'T' | null;
  weapon?: string;
  isHeadshot?: boolean;
}

export interface DemoRoundInput {
  round: number;
  isWarmupPeriod: boolean;
  tickRate: number;
  survivorIds: string[];
  kills: DemoKillEvent[];
  damageEvents: DemoDamageEvent[];
}

export interface DemoparserPlayerMetrics {
  playerId: string;
  roundsPlayed: number;
  totalRealDamage: number;
  adr: number | null;
  kastPct: number | null;
  openingKills: number;
  openingDeaths: number;
  openingAttemptPct: number | null;
  openingSuccessPct: number | null;
}

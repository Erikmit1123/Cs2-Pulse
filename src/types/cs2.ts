export type PremierTierId =
  | 'gray'
  | 'lightblue'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red'
  | 'gold';

export interface PremierTierInfo {
  id: PremierTierId;
  label: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  borderColor: string;
  formattedRating: string;
  hasMicroShimmer: boolean;
}

export interface FaceitLevelInfo {
  level: number;
  elo: number;
  isChallenger: boolean;
  challengerRank?: number;
  challengerTier?: 'gold' | 'silver' | 'bronze' | 'top1000';
  color: string;
  ringColor: string;
  badgeAssetPath: string;
}

export type MedalCategory = 'service' | 'operation' | 'major' | 'trophy';

export interface CS2Medal {
  id: string;
  name: string;
  year: number;
  category: MedalCategory;
  tier: 'bronze' | 'silver' | 'gold' | 'diamond' | 'emerald' | 'ruby' | 'hltv';
  detail: string;
  imageUrl?: string;
}

export interface MapStat {
  map: 'Mirage' | 'Inferno' | 'Ancient' | 'Anubis' | 'Nuke' | 'Dust2' | 'Train' | 'Vertigo';
  matches: number;
  winrate: number;
  kd: number;
  adr: number;
  rating: number;
}

export interface WeaponStat {
  name: 'AK-47' | 'M4A1-S' | 'M4A4' | 'AWP' | 'Desert Eagle' | 'USP-S' | 'Glock-18' | 'Utility';
  kills: number;
  killSharePct: number;
  hsPercent: number | null;
  accuracyPct: number | null;
}

export interface RecentMatch {
  id: string;
  date: string;
  map: MapStat['map'];
  score: string;
  result: 'W' | 'L' | 'D';
  kills: number;
  deaths: number;
  assists: number;
  adr: number;
  hsPercent: number;
  rating: number;
  eloDelta: number;
  source: 'FACEIT' | 'Premier';
  timeToDamageMs: number;
  prefireScore: number;
}

export interface CombatMetrics {
  positioning: number | null; // 0-100
  aim: number | null; // 0-100
  crosshairPlacementAngle?: number | null; // degrees
  counterStrafingPct?: number | null; // 0-100
  economyScore?: number | null; // 0-100 (ADR per $ invested)
  clutch1v1Pct: number | null;
  clutch1v2Pct: number | null;
  clutch1v3Pct: number | null;
  clutchOverallPct: number | null;
  kd: number | null;
  avgKills: number | null;
  adr: number | null;
  hsPercent: number | null;
  entrySuccessPct: number | null;
  entryAttemptPct: number | null;
  utilityDamagePerRound: number | null;
  consistency: number | null; // 0-100
  timeToDamageMs: number | null;
  prefireSuspicion: number | null; // 0-1
  formTrend: number[];
}

import type {
  DataMetric,
  PlayerProfileReport,
  PlayerTelemetryEnvelope,
  TelemetrySource,
} from './telemetry';

export type { DataMetric, PlayerProfileReport, PlayerTelemetryEnvelope, TelemetrySource };

export type PlayerRole =
  | 'AWPer'
  | 'Entry'
  | 'Lurker'
  | 'Support'
  | 'Rifler'
  | 'IGL';

export interface SteamLifetimeStats {
  kills: number;
  deaths: number;
  kd: number;
  wins?: number | null;
  matchesPlayed?: number | null;
  winrate?: number | null;
  hsPercent?: number | null;
  weapons?: WeaponStat[];
}

export interface PlayerProfile {
  id: string;
  steamId64: string;
  vanityUrl: string;
  nickname: string;
  realName?: string;
  country: string;
  countryCode: string;
  team?: string;
  hltvRank?: number;
  verified: boolean;
  avatarUrl?: string | null;
  faceitId?: string | null;
  faceitNickname?: string | null;
  faceitUrl?: string | null;
  steamUrl?: string | null;
  steamLevel?: number | null;
  onlineStatus?: string | null;
  hoursPlayed: number | null;
  accountAgeDays: number | null;
  premierRating: number | null;
  premierSource?: 'api' | 'uncalibrated' | 'private';
  faceitElo: number | null;
  faceitLevel: number | null;
  isChallenger: boolean;
  challengerRank?: number;
  winrate: number | null;
  matchesTotal: number | null;
  banStatus: {
    vacBanned: boolean;
    gameBanCount: number;
    faceitBanned: boolean;
    reason?: string;
  };
  privacy: 'public' | 'private';
  inventoryStatus?: 'public' | 'private' | 'rate_limited';
  steamStats?: SteamLifetimeStats | null;
  profileReport?: PlayerProfileReport;
  telemetry?: PlayerTelemetryEnvelope;
  medals: CS2Medal[];
  /** Full CS2 collectibles catalog used to render locked medals as grey slots. */
  medalCatalog?: CS2Medal[];
  metrics: CombatMetrics | null;
  maps: MapStat[];
  weapons: WeaponStat[];
  recentMatches: RecentMatch[];
  lastSyncedAt: string;
  dataSources: string[];
  unavailableNotes?: string[];
}

export type ReportSourceMode = 'today' | 'faceit' | 'demo';

export type ReportScenario =
  | 'anticheat_smurf'
  | 'passive_sniper'
  | 'aggressive_spacemaker'
  | 'low_impact_aim'
  | 'balanced_elite'
  | 'insufficient_data';

export interface ReportStage {
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  title: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  bullets: string[];
}

export interface AntiCheatVerdict {
  isSuspicious: boolean;
  riskLevel: 'clean' | 'watch' | 'critical' | 'insufficient';
  suspicionScore: number;
  flags: string[];
  anomalousMatches: Array<{
    matchId: string;
    map: string;
    date: string;
    reason: string;
  }>;
  verdictHeadline: string;
  verdictSummary: string;
}

export interface RoleRecommendation {
  recommendedRole: PlayerRole;
  confidencePct: number;
  weaponBreakdown: Array<{
    weapon: string;
    sharePct: number;
    efficiency: string;
  }>;
  rationale: string;
}

export interface TelemetryReport {
  playerId: string;
  nickname: string;
  sourceMode: ReportSourceMode;
  scenario: ReportScenario;
  generatedAt: string;
  blockedByToxicGuard: boolean;
  toxicReason?: string;
  insufficientData?: boolean;
  insufficientMessage?: string;
  reportSource?: 'gemini' | 'telemetry_engine';
  angle?: string;
  aiNarrative?: string;
  geminiError?: string;
  unverifiedNumbers?: string[];
  antiCheat: AntiCheatVerdict;
  stages: ReportStage[];
  predictedFaceitLevel: number | null;
  predictedEloRange: string;
  roleRecommendation?: RoleRecommendation;
  queryAnswer?: {
    question: string;
    answer: string;
  };
}

export interface ComparisonAxis {
  axis: string;
  playerAValue: number;
  playerBValue: number;
}

export interface ComparisonDeltaRow {
  metric: string;
  valueA: string;
  valueB: string;
  deltaFormatted: string;
  winner: 'A' | 'B' | 'tie';
}

export interface ComparisonResult {
  playerA: PlayerProfile;
  playerB: PlayerProfile;
  axes: ComparisonAxis[];
  deltas: ComparisonDeltaRow[];
}

export interface DemoEntityState {
  id: string;
  name: string;
  team: 'CT' | 'T';
  x: number;
  y: number;
  angle: number;
  hp: number;
  alive: boolean;
  weapon: string;
  isFocusPlayer?: boolean;
  flashedAlpha?: number;
}

export interface DemoEventFx {
  tick: number;
  type: 'shot' | 'kill' | 'smoke' | 'flash' | 'he' | 'molotov';
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
  actor?: string;
  victim?: string;
  weapon?: string;
  headshot?: boolean;
  durationTicks?: number;
}

export interface DemoHighlight {
  id: string;
  title: string;
  category: 'Uploaded .dem' | 'Match ID' | 'Share Code';
  playerNickname: string;
  map: 'Mirage' | 'Inferno' | 'Ancient' | 'Anubis' | 'Nuke' | 'Dust2';
  roundNumber: number;
  tickRate: number;
  startTick: number;
  endTick: number;
  durationSec: number;
  killsInClip: number;
  headshotsInClip: number;
  scoreline: string;
  headerInfo?: {
    engine: string;
    serverName?: string;
    clientName?: string;
    totalTicks?: number;
    matchId?: string;
    shareCode?: string;
    sourceNote?: string;
  };
  entitiesTimeline: Array<{
    tick: number;
    entities: DemoEntityState[];
  }>;
  events: DemoEventFx[];
  breakdown: {
    crosshairPlacementDeg: number;
    avgPeekTimingMs: number;
    flashEffectivenessPct: number;
    timeToDamageMs: number;
    frameNotes: Array<{
      timestampSec: number;
      phase: string;
      observation: string;
      opponentMistake: string;
    }>;
  };
}

export type PlayerSearchErrorCode =
  | 'INVALID_INPUT'
  | 'PRIVATE_PROFILE'
  | 'BANNED_PROFILE'
  | 'NOT_FOUND';

export interface PlayerSearchResponse {
  ok: boolean;
  status?: 'ok' | 'private' | 'not_found';
  steamid?: string;
  personaName?: string;
  avatar?: string | null;
  hoursCS2?: number | null;
  steamLevel?: number | null;
  stats?: SteamLifetimeStats | null;
  medals?: CS2Medal[];
  medalsStatus?: 'public' | 'private' | 'rate_limited';
  faceit?: {
    elo: number;
    level: number;
    nickname: string;
    isChallenger?: boolean;
    challengerRank?: number;
    url?: string;
  } | null;
  premier?: {
    value: number | null;
    status: 'verified' | 'unranked_or_private';
    message?: string;
  };
  profileReport?: PlayerProfileReport;
  player?: PlayerProfile;
  error?: {
    code: PlayerSearchErrorCode;
    title: string;
    message: string;
    banDetails?: {
      vacBanned: boolean;
      gameBanCount: number;
      faceitBanned: boolean;
    };
  };
}

export type CanonicalPlayerApiResponse = PlayerSearchResponse;

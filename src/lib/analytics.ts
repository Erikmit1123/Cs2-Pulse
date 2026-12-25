import type {
  AntiCheatVerdict,
  ComparisonAxis,
  ComparisonDeltaRow,
  ComparisonResult,
  PlayerProfile,
  ReportSourceMode,
  RoleRecommendation,
  TelemetryReport,
} from '../types/cs2';
import type { VerifiedPlayerStats } from '../types/telemetry';
import {
  checkToxicity,
  classifyPlayerRoleFromStats,
  evaluateAnomalyProtocol,
  generateTelemetryReport as generateParametricReport,
  toVerifiedPlayerStats,
} from './telemetryReport';

export { checkToxicity, classifyPlayerRoleFromStats, evaluateAnomalyProtocol, toVerifiedPlayerStats };

function isVerifiedPlayerStats(
  input: PlayerProfile | VerifiedPlayerStats
): input is VerifiedPlayerStats {
  return 'playerId' in input && 'hoursPlayed' in input && typeof input.hoursPlayed === 'object';
}

export function detectAnomalies(player: PlayerProfile): AntiCheatVerdict {
  return evaluateAnomalyProtocol(toVerifiedPlayerStats(player));
}

export function calculateBestRole(player: PlayerProfile): RoleRecommendation | null {
  return classifyPlayerRoleFromStats(toVerifiedPlayerStats(player));
}

export function hasTacticalMetrics(player: PlayerProfile): boolean {
  const m = player.metrics;
  if (!m) return false;
  const availableAxes = [
    m.aim,
    m.positioning,
    m.clutchOverallPct,
    m.entrySuccessPct,
    m.utilityDamagePerRound,
  ].filter((v) => v !== null).length;
  return availableAxes >= 3;
}

export function computeTacticalHexagonAxes(player: PlayerProfile): Array<{
  axis: string;
  shortDesc: string;
  value: number;
}> {
  const m = player.metrics;
  if (!m) {
    return [
      { axis: 'Механика', shortDesc: 'Aim / Crosshair', value: 0 },
      { axis: 'Позиционирование', shortDesc: 'Survival / Isolation', value: 0 },
      { axis: 'Клатч-фактор', shortDesc: '1vX Conversion', value: 0 },
      { axis: 'Энтри-импакт', shortDesc: 'Opening Duels', value: 0 },
      { axis: 'Утилити', shortDesc: 'Flash & HE/Molotov', value: 0 },
      { axis: 'Экономика', shortDesc: 'ADR / $ Invested', value: 0 },
    ];
  }

  const mechanics = Math.min(100, Math.max(0, Math.round(m.aim ?? 0)));
  const positioning = Math.min(100, Math.max(0, Math.round(m.positioning ?? 0)));
  const clutch =
    m.clutchOverallPct !== null
      ? Math.min(100, Math.round(m.clutchOverallPct * 1.75))
      : 0;
  const entry =
    m.entrySuccessPct !== null
      ? Math.min(100, Math.round(m.entrySuccessPct * 1.45))
      : 0;
  const utility =
    m.utilityDamagePerRound !== null
      ? Math.min(100, Math.round((m.utilityDamagePerRound / 28) * 100))
      : 0;
  const economy =
    m.economyScore !== undefined && m.economyScore !== null
      ? Math.min(100, Math.max(0, Math.round(m.economyScore)))
      : m.adr !== null && m.kd !== null
      ? Math.min(100, Math.max(35, Math.round(m.adr * 0.68 + m.kd * 22)))
      : 0;

  return [
    { axis: 'Механика', shortDesc: 'Aim / Crosshair', value: mechanics },
    { axis: 'Позиционирование', shortDesc: 'Survival / Isolation', value: positioning },
    { axis: 'Клатч-фактор', shortDesc: '1vX Conversion', value: clutch },
    { axis: 'Энтри-импакт', shortDesc: 'Opening Duels', value: entry },
    { axis: 'Утилити', shortDesc: 'Flash & HE/Molotov', value: utility },
    { axis: 'Экономика', shortDesc: 'ADR / $ Invested', value: economy },
  ];
}

export function generateTelemetryReport(
  playerOrStats: PlayerProfile | VerifiedPlayerStats,
  sourceMode: ReportSourceMode,
  customQuery?: string
): TelemetryReport {
  const stats = isVerifiedPlayerStats(playerOrStats)
    ? playerOrStats
    : toVerifiedPlayerStats(playerOrStats);
  return generateParametricReport(stats, sourceMode, customQuery);
}

export function comparePlayers(playerA: PlayerProfile, playerB: PlayerProfile): ComparisonResult {
  const axesA = computeTacticalHexagonAxes(playerA);
  const axesB = computeTacticalHexagonAxes(playerB);

  const axes: ComparisonAxis[] = axesA.map((item, idx) => ({
    axis: item.axis,
    playerAValue: item.value,
    playerBValue: axesB[idx]?.value ?? 0,
  }));

  const mA = playerA.metrics;
  const mB = playerB.metrics;

  const makeDelta = (
    metric: string,
    a: number | null,
    b: number | null,
    formatter: (v: number) => string,
    deltaFormatter: (d: number) => string
  ): ComparisonDeltaRow => {
    if (a === null || b === null) {
      return {
        metric,
        valueA: a !== null ? formatter(a) : 'Нет данных',
        valueB: b !== null ? formatter(b) : 'Нет данных',
        deltaFormatted: '—',
        winner: 'tie',
      };
    }
    const diff = a - b;
    const winner = Math.abs(diff) < 0.001 ? 'tie' : diff > 0 ? 'A' : 'B';
    return {
      metric,
      valueA: formatter(a),
      valueB: formatter(b),
      deltaFormatted: `${diff > 0 ? '+' : ''}${deltaFormatter(diff)}`,
      winner,
    };
  };

  const deltas: ComparisonDeltaRow[] = [
    makeDelta('K/D', mA?.kd ?? null, mB?.kd ?? null, (v) => v.toFixed(2), (d) => d.toFixed(2)),
    makeDelta('ADR', mA?.adr ?? null, mB?.adr ?? null, (v) => v.toFixed(1), (d) => d.toFixed(1)),
    makeDelta(
      'Время реакции (TTD)',
      mA?.timeToDamageMs ?? null,
      mB?.timeToDamageMs ?? null,
      (v) => `${Math.round(v)} мс`,
      (d) => `${Math.round(d)} мс`
    ),
    makeDelta(
      'Урон гранатами',
      mA?.utilityDamagePerRound ?? null,
      mB?.utilityDamagePerRound ?? null,
      (v) => `${v.toFixed(1)}`,
      (d) => `${d.toFixed(1)}`
    ),
    makeDelta(
      'Винрейт',
      playerA.winrate,
      playerB.winrate,
      (v) => `${v.toFixed(1)}%`,
      (d) => `${d.toFixed(1)}%`
    ),
    makeDelta(
      'FACEIT Elo',
      playerA.faceitElo,
      playerB.faceitElo,
      (v) => Math.round(v).toLocaleString('en-US'),
      (d) => Math.round(d).toLocaleString('en-US')
    ),
    makeDelta(
      'Premier CS2',
      playerA.premierRating,
      playerB.premierRating,
      (v) => Math.round(v).toLocaleString('en-US'),
      (d) => Math.round(d).toLocaleString('en-US')
    ),
  ];

  return { playerA, playerB, axes, deltas };
}

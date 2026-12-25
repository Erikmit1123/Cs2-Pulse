import { MIN_MATCHES_FOR_CONCLUSION, hasEnoughSample } from './metrics';
import type { AnalysisFlag, PlayerProfileReport } from '../types/telemetry';

export interface ModeBenchmarks {
  kd: { p50: number; p90: number; p99: number };
  hsPercent: { p50: number; p90: number; p99: number };
  adr: { p50: number; p90: number; p99: number };
}

export const PRELIMINARY_BENCHMARKS: Record<'mm' | 'faceit', ModeBenchmarks> = {
  mm: {
    kd: { p50: 1.0, p90: 1.4, p99: 1.9 },
    hsPercent: { p50: 45, p90: 60, p99: 70 },
    adr: { p50: 70, p90: 95, p99: 115 },
  },
  faceit: {
    kd: { p50: 1.02, p90: 1.38, p99: 1.9 },
    hsPercent: { p50: 47, p90: 62, p99: 70 },
    adr: { p50: 74, p90: 96, p99: 116 },
  },
};

const NEUTRAL_REVIEW_MESSAGE =
  'Показатели выходят за типичные значения (p99) для данного режима. Возможные причины: роль в команде (снайпер/опорник), разрыв в уровне соперников или выбросы в выборке. Ориентиры предварительные.';

/**
 * Layer 3: Impartial statistical percentile checker.
 * Evaluates MM and FACEIT separately without mixing modes or accusing players of cheating.
 * Enforces MIN_MATCHES_FOR_CONCLUSION = 20 and raises "review" ONLY when two p99 percentiles exceed thresholds simultaneously.
 */
export function checkAnomalies(report: PlayerProfileReport): AnalysisFlag[] {
  const flags: AnalysisFlag[] = [];

  const evaluateMode = (
    mode: 'mm' | 'faceit',
    matches: number | null,
    kd: number | null,
    hsPercent: number | null
  ) => {
    const bench = PRELIMINARY_BENCHMARKS[mode];
    const modeLabel = mode === 'faceit' ? 'FACEIT' : 'Matchmaking';

    if (matches !== null && !hasEnoughSample(matches)) {
      flags.push({
        id: 'small_sample',
        level: 'info',
        mode,
        metric: 'matches',
        value: matches,
        benchmarkP99: MIN_MATCHES_FOR_CONCLUSION,
        text: `${modeLabel}: мало матчей для выводов (${matches} из ${MIN_MATCHES_FOR_CONCLUSION}).`,
        reasons: [
          `В выборке ${modeLabel} зафиксировано менее ${MIN_MATCHES_FOR_CONCLUSION} матчей`,
          'Высокая естественная дисперсия на короткой дистанции',
        ],
      });
      return;
    }

    const kdExceedsP99 = kd !== null && kd > bench.kd.p99;
    const hsExceedsP99 = hsPercent !== null && hsPercent > bench.hsPercent.p99;

    if (kdExceedsP99 && hsExceedsP99 && kd !== null && hsPercent !== null) {
      flags.push({
        id: `p99_dual_percentile_deviation_${mode}`,
        level: 'review',
        mode,
        metric: 'hsPercent+kd',
        value: hsPercent,
        benchmarkP99: bench.hsPercent.p99,
        text: `${modeLabel}: ${NEUTRAL_REVIEW_MESSAGE}`,
        reasons: [
          `K/D ${kd.toFixed(2)} (выше p99 ориентира ${bench.kd.p99.toFixed(2)})`,
          `HS ${hsPercent.toFixed(1)}% (выше p99 ориентира ${bench.hsPercent.p99.toFixed(1)}%)`,
          'Возможная специфика роли, слабый/разноуровневый состав соперников или серия удачных карт',
          'Для объективной проверки рекомендуется просмотр .dem',
        ],
      });
    } else if (kdExceedsP99 && kd !== null) {
      flags.push({
        id: 'p99_kd_outlier',
        level: 'info',
        mode,
        metric: 'kd',
        value: kd,
        benchmarkP99: bench.kd.p99,
        text: `${modeLabel}: соотношение K/D превышает предварительный 99-й перцентиль. Возможные причины: роль снайпера второй волны, экономическое преимущество или разница в рейтинге лобби.`,
        reasons: [`K/D ${kd.toFixed(2)} (> ${bench.kd.p99.toFixed(2)})`],
      });
    } else if (hsExceedsP99 && hsPercent !== null) {
      flags.push({
        id: 'p99_hs_outlier',
        level: 'info',
        mode,
        metric: 'hsPercent',
        value: hsPercent,
        benchmarkP99: bench.hsPercent.p99,
        text: `${modeLabel}: процент хедшотов превышает предварительный 99-й перцентиль. Возможные причины: преимущественная игра с AK-47/Deagle/USP-S и тап-стрельба на дальних дистанциях.`,
        reasons: [`HS ${hsPercent.toFixed(1)}% (> ${bench.hsPercent.p99.toFixed(1)}%)`],
      });
    }
  };

  evaluateMode(
    'faceit',
    report.modes.faceit.matches.value,
    report.modes.faceit.kd.value,
    report.modes.faceit.hsPercent.value
  );

  // Evaluate MM separately only if FACEIT did not already emit a small_sample or mode review
  if (report.modes.mm.matches.value !== null || report.modes.mm.kd.value !== null) {
    evaluateMode(
      'mm',
      report.modes.mm.matches.value,
      report.modes.mm.kd.value,
      report.modes.mm.hsPercent.value
    );
  }

  return flags;
}

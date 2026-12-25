import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Crosshair,
  Info,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PRO_PLAYERS_ROSTER } from '../data/proPlayersRoster';
import { useHoloGlass } from '../lib/useHoloGlass';
import type {
  PlayerProfile,
  ReportScenario,
  ReportSourceMode,
  TelemetryReport,
} from '../types/cs2';

interface DeepReportSectionProps {
  player: PlayerProfile;
}

const SCENARIO_LABELS: Record<ReportScenario, string> = {
  anticheat_smurf: 'Статистические индикаторы для проверки',
  passive_sniper: 'Архетип: Снайперско-сейвовый темп',
  aggressive_spacemaker: 'Архетип: Агрессивный спейсмейкинг',
  low_impact_aim: 'Архетип: Высокий аим при низком импакте',
  balanced_elite: 'Архетип: Сбалансированный тир-1 профиль',
  insufficient_data: 'Ограниченный профиль (нужен .dem / открытый Steam)',
};

export const DeepReportSection: React.FC<DeepReportSectionProps> = ({ player }) => {
  const [sourceMode, setSourceMode] = useState<ReportSourceMode>('today');
  const [customQuery, setCustomQuery] = useState('');
  const [scopedQuery, setScopedQuery] = useState<{ key: string; query: string }>({
    key: '',
    query: '',
  });
  const [reportNonce, setReportNonce] = useState(0);
  const [report, setReport] = useState<TelemetryReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);
  const verdictHolo = useHoloGlass<HTMLDivElement>(2.0);
  const prevPlayerKeyRef = useRef<string>('');

  const playerKey = `${player.id}::${player.steamId64}`;
  const activeCustomQuery = scopedQuery.key === playerKey ? scopedQuery.query : '';
  const latestPlayerRef = useRef<PlayerProfile>(player);
  latestPlayerRef.current = player;

  const playerSignature = [
    player.id,
    player.steamId64,
    player.privacy,
    player.hoursPlayed ?? 'null',
    player.faceitElo ?? 'null',
    player.premierRating ?? 'null',
    player.metrics?.kd ?? player.steamStats?.kd ?? 'null',
    player.metrics?.adr ?? 'null',
  ].join('|');

  // Strictly reset input & stale report when user switches or searches another player
  useEffect(() => {
    if (prevPlayerKeyRef.current !== playerKey) {
      prevPlayerKeyRef.current = playerKey;
      setCustomQuery('');
      setReport(null);
      setReportError(null);
    }
  }, [playerKey]);

  // Fetch fresh report from /api/report with the fresh player JSON
  useEffect(() => {
    const controller = new AbortController();
    const targetPlayer = latestPlayerRef.current;
    setReport(null);
    setIsLoading(true);
    setReportError(null);

    const loadReport = async () => {
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            player: targetPlayer,
            profileReport: targetPlayer.profileReport ?? null,
            playerId:
              targetPlayer.steamId64 && /^7656119\d{10}$/.test(targetPlayer.steamId64)
                ? targetPlayer.steamId64
                : targetPlayer.id,
            sourceMode,
            customQuery: activeCustomQuery || undefined,
          }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as TelemetryReport;
        if (!controller.signal.aborted) {
          setReport(data);
        }
      } catch (err) {
        if (!controller.signal.aborted && (err as Error)?.name !== 'AbortError') {
          setReportError('Не удалось сформировать телеметрический отчёт. Повторите запрос.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadReport();

    return () => {
      controller.abort();
    };
  }, [playerSignature, sourceMode, activeCustomQuery, reportNonce]);

  const runCustomQuery = (queryToRun: string) => {
    setCustomQuery(queryToRun);
    setScopedQuery({ key: playerKey, query: queryToRun.trim() });
    setReportNonce((n) => n + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runCustomQuery(customQuery);
  };

  const isSuspicious = report?.antiCheat.isSuspicious ?? false;

  return (
    <section id="reports" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#C084FC] font-medium mb-1">
            04. CS2 Pulse Insight · Профиль {player.nickname} ·{' '}
            {report ? SCENARIO_LABELS[report.scenario] : 'Сбор свежей телеметрии...'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            AI-анализ игры: 9 этапов разбора
          </h2>
        </div>

        <div
          role="group"
          aria-label="Источник данных для отчёта"
          className="inline-flex flex-wrap p-1 rounded-xl bg-white/[0.04] border border-white/12 gap-1"
        >
          {(
            [
              { id: 'today', label: 'Текущий профиль' },
              { id: 'faceit', label: 'Данные FACEIT' },
              { id: 'demo', label: 'Анализ демки (.dem)' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setSourceMode(mode.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                sourceMode === mode.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5 mb-6">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="report-query-input" className="sr-only">
            Запрос по статистике игрока
          </label>
          <input
            id="report-query-input"
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder={`Задайте точный вопрос по телеметрии игрока ${player.nickname}...`}
            className="flex-1 h-11 px-4 rounded-xl bg-[#080611]/75 border border-white/12 text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#A855F7]"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="h-11 px-5 rounded-xl bg-[#7C3AED] hover:bg-[#A855F7] disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{isLoading ? 'Расчёт...' : 'Рассчитать'}</span>
          </button>
          <button
            type="button"
            data-testid="regenerate-report-btn"
            disabled={isLoading}
            onClick={() => setReportNonce((n) => n + 1)}
            className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 disabled:opacity-60 text-sm font-medium text-white inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#C084FC] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Пересоздать отчёт</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runCustomQuery('Какой у меня аим? На какой уровень тяну?')}
            className="px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
            <span>Какой у меня аим? На какой уровень тяну?</span>
          </button>
          <button
            type="button"
            onClick={() => runCustomQuery('Какая роль мне подходит?')}
            className="px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
            <span>Какая роль мне подходит?</span>
          </button>
          <button
            type="button"
            onClick={() =>
              runCustomQuery(
                `Чем я отличаюсь от ${PRO_PLAYERS_ROSTER[0]?.nickname ?? 'про-игрока'}?`
              )
            }
            className="px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
            <span>Чем я отличаюсь от {PRO_PLAYERS_ROSTER[0]?.nickname ?? 'про-игрока'}?</span>
          </button>
          <button
            type="button"
            onClick={() => runCustomQuery('Что улучшить в первую очередь?')}
            className="px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
            <span>Что улучшить в первую очередь?</span>
          </button>
        </div>
      </div>

      {isLoading || !report ? (
        <div
          data-testid="report-loading-state"
          className="glass-panel rounded-2xl p-6 flex items-center gap-3 text-sm text-[#D4D4D8]"
        >
          {reportError ? (
            <>
              <AlertOctagon className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>{reportError}</span>
            </>
          ) : (
            <>
              <Loader2 className="w-5 h-5 text-[#C084FC] animate-spin shrink-0" aria-hidden="true" />
              <span>Расчёт телеметрического отчёта для профиля {player.nickname}...</span>
            </>
          )}
        </div>
      ) : report.blockedByToxicGuard ? (
        <div
          role="status"
          data-testid="report-toxic-neutral"
          className="glass-panel rounded-2xl p-6 border border-white/15 flex items-start gap-4"
        >
          <Info className="w-6 h-6 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Я помогаю с анализом статистики CS2
            </h3>
            <p className="text-sm text-[#D4D4D8] mt-1">
              Задай вопрос про игрока, матч или сравнение.
            </p>
            <p className="text-xs text-[#A1A1AA] mt-2">
              При повторяющихся некорректных запросах ответ появится снова через 30 секунд.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6" data-testid="report-body" data-report-player={report.nickname}>
          <div
            data-testid="report-ai-disclaimer"
            className="glass-panel rounded-2xl p-4 border border-[#A855F7]/35 flex items-start gap-3 text-xs sm:text-sm text-[#E4E4E7]"
          >
            <Info className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Аналитика создана ИИ на основе публичных данных. Это оценка, а не факт.</span>
          </div>

          {report.insufficientData && (
            <div
              role="status"
              data-testid="report-insufficient-banner"
              className="glass-panel rounded-2xl p-4 border border-amber-400/35 bg-amber-950/20 flex items-start gap-3 text-xs sm:text-sm text-amber-100"
            >
              <Info className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {report.insufficientMessage ||
                  'Недостаточно открытых данных для формирования объективного отчёта. Откройте статистику матчей в Steam'}
              </span>
            </div>
          )}

          {report.geminiError && (
            <div
              role="status"
              data-testid="report-gemini-error"
              className="glass-panel rounded-2xl p-4 border border-amber-400/40 bg-amber-950/20 flex items-start gap-3 text-xs sm:text-sm text-amber-100"
            >
              <AlertOctagon className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{report.geminiError}</span>
            </div>
          )}

          {report.aiNarrative && (
            <div
              data-testid="report-gemini-narrative"
              className="glass-panel rounded-2xl p-5 border border-[#A855F7]/35"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <p className="text-xs text-[#C084FC] font-medium">
                  Аналитика создана ИИ на основе публичных данных ({player.nickname}) ·{' '}
                  {report.reportSource === 'gemini' ? 'оценка языковой модели' : 'сводка по подтверждённым данным'}
                </p>
                {report.angle && (
                  <span
                    data-testid="report-angle-badge"
                    className="text-[11px] text-[#D4D4D8] bg-white/[0.05] border border-white/10 rounded-md px-2 py-0.5"
                  >
                    Ракурс: {report.angle}
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-base text-white leading-relaxed">
                {report.aiNarrative}
              </p>
            </div>
          )}

          <div
            ref={verdictHolo.ref}
            {...verdictHolo.handlers}
            className={`glass-holo-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isSuspicious ? 'border-amber-400/50 bg-amber-950/20' : ''
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isSuspicious
                    ? 'bg-amber-500/15 border-amber-500/40'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                }`}
              >
                {isSuspicious ? (
                  <ShieldAlert className="w-5 h-5 text-amber-300" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    className={`font-display text-base font-bold ${
                      isSuspicious ? 'text-amber-200' : 'text-white'
                    }`}
                  >
                    {report.antiCheat.verdictHeadline}
                  </h3>
                  <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-white/[0.06] border border-white/12 text-[#C084FC]">
                    {SCENARIO_LABELS[report.scenario]}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#D4D4D8] mt-1">
                  {report.antiCheat.verdictSummary}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-left sm:text-right">
              <span className="text-xs text-[#A1A1AA] block">Оценка уровня FACEIT</span>
              <span className="font-mono-tabular text-lg font-bold text-[#C084FC]">
                {isSuspicious
                  ? `Индекс отклонения ${report.antiCheat.suspicionScore}/100`
                  : report.predictedFaceitLevel !== null
                  ? `${report.predictedFaceitLevel} LVL · ${report.predictedEloRange}`
                  : 'Нет данных'}
              </span>
            </div>
          </div>

          {report.antiCheat.flags.length > 0 && (
            <div
              data-testid="report-review-indicators"
              className="glass-panel rounded-2xl p-5 border border-amber-400/35"
            >
              <p className="text-xs text-[#C084FC] font-medium">Статистические индикаторы для проверки</p>
              <p className="text-sm text-[#D4D4D8] mt-1.5 leading-relaxed">
                Показатели выходят за типичные значения для этого ранга. Это не доказательство нарушения
                правил. Для вердикта нужна проверка платформы или VAC.
              </p>
              <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#E4E4E7]">
                {report.antiCheat.flags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono-tabular text-[#C084FC] shrink-0" aria-hidden="true">
                      —
                    </span>
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.queryAnswer && (
            <div className="glass-panel rounded-2xl p-5 border-[#7C3AED]/45">
              <p className="text-xs text-[#C084FC] font-medium">
                Ответ по запросу: {report.queryAnswer.question}
              </p>
              <p className="text-sm sm:text-base text-white mt-1.5 leading-relaxed">
                {report.queryAnswer.answer}
              </p>
            </div>
          )}

          <div
            className={`grid grid-cols-1 ${
              report.stages.length > 1 ? 'md:grid-cols-2' : ''
            } gap-4`}
          >
            {report.stages.map((stage, idx) => (
              <article
                key={stage.stageNumber}
                className={`glass-holo-card rounded-2xl p-6 flex flex-col justify-between gap-4 ${
                  isSuspicious ? 'border-amber-400/30' : ''
                } ${idx === report.stages.length - 1 ? 'md:col-span-2' : ''}`}
              >
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1.5 leading-relaxed">
                    {stage.summary}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 py-3 border-y border-white/10">
                    {stage.metrics.map((metric) => (
                      <div key={metric.label}>
                        <span className="text-[11px] text-[#A1A1AA] block">{metric.label}</span>
                        <span className="font-mono-tabular text-sm font-semibold text-white">
                          {metric.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <ul className="mt-4 space-y-2 text-xs sm:text-sm text-[#E4E4E7]">
                    {stage.bullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono-tabular text-[#C084FC] shrink-0" aria-hidden="true">
                          —
                        </span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          {report.roleRecommendation && (
            <div className="glass-panel rounded-2xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <p className="text-xs text-[#C084FC] font-medium">
                    Профиль ролевой эффективности
                  </p>
                  <h3 className="font-display text-lg font-bold text-white">
                    Рекомендуемая роль: {report.roleRecommendation.recommendedRole} (
                    {report.roleRecommendation.confidencePct}%)
                  </h3>
                </div>
              </div>
              <p className="text-sm text-[#D4D4D8] mb-4">
                {report.roleRecommendation.rationale}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {report.roleRecommendation.weaponBreakdown.map((w) => (
                  <div
                    key={w.weapon}
                    className="p-3 rounded-xl bg-[#080611]/70 border border-white/10"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-white">{w.weapon}</span>
                      <span className="font-mono-tabular text-[#C084FC] font-semibold">
                        {w.sharePct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden mb-1.5">
                      <div
                        className="h-full bg-[#7C3AED] rounded-full"
                        style={{ width: `${Math.min(100, w.sharePct * 2)}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#A1A1AA]">
                      {w.efficiency}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  ExternalLink,
  GitCompareArrows,
  Info,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { computeTacticalHexagonAxes, hasTacticalMetrics } from '../lib/analytics';
import { getPremierTier } from '../lib/ranks';
import { VERIFIED_COLLECTIBLE_CATALOG } from '../lib/collectibles';
import { checkAnomalies } from '../server/anomalies';
import { buildPlayerProfileReport } from '../server/metrics';
import type { PlayerProfile, PlayerSearchResponse } from '../types/cs2';
import { REASON_LABELS } from '../types/telemetry';
import { ProAvatar } from './ProAvatar';
import { FaceitBadge } from './badges/FaceitBadge';
import { MedalShelf } from './badges/MedalShelf';
import { PremierBadge } from './badges/PremierBadge';
import { FieldValue } from './ui/FieldValue';
import { LiquidGlassCard } from './ui/LiquidGlassCard';

interface PlayerTelemetryViewProps {
  player: PlayerProfile;
  searchError: PlayerSearchResponse['error'] | null;
  onDismissError: () => void;
  onCompareWithPro: (player: PlayerProfile) => void;
  onOpenReportForPlayer: (player: PlayerProfile) => void;
}

export const PlayerTelemetryView: React.FC<PlayerTelemetryViewProps> = ({
  player,
  searchError,
  onDismissError,
  onCompareWithPro,
  onOpenReportForPlayer,
}) => {
  const m = player.metrics;

  const premierTier = useMemo(
    () => (player.premierRating !== null ? getPremierTier(player.premierRating) : null),
    [player.premierRating]
  );

  const premierStatus = useMemo(() => {
    if (player.telemetry?.premierRating?.status) {
      return player.telemetry.premierRating.status;
    }
    if (player.premierRating !== null) return 'VERIFIED' as const;
    return player.privacy === 'private' ? ('PRIVATE' as const) : ('UNRANKED' as const);
  }, [player.telemetry, player.premierRating, player.privacy]);

  const profileReport = useMemo(
    () =>
      player.profileReport ??
      buildPlayerProfileReport(
        player,
        player.privacy === 'private' ? 'private' : 'ok',
        checkAnomalies
      ),
    [player]
  );

  const tacticalAxes = useMemo(() => computeTacticalHexagonAxes(player), [player]);

  const hexagonSvg = useMemo(() => {
    const size = 250;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = 76;

    const coords = tacticalAxes.map((item, i) => {
      const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const r = (Math.min(100, Math.max(10, item.value)) / 100) * maxR;
      return {
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        axis: item.axis,
        value: item.value,
      };
    });

    const poly = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    return { size, cx, cy, maxR, poly, coords };
  }, [tacticalAxes]);

  const formSvg = useMemo(() => {
    const pts = m?.formTrend ?? [];
    if (pts.length < 2) return null;
    const w = 380;
    const h = 88;
    const minVal = Math.min(...pts, 0.85) - 0.06;
    const maxVal = Math.max(...pts, 1.35) + 0.06;
    const span = Math.max(0.1, maxVal - minVal);

    const coords = pts.map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - ((v - minVal) / span) * (h - 14) - 7;
      return { x, y, v };
    });

    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${w} ${h} L 0 ${h} Z`;
    return { line, area, coords, w, h };
  }, [m]);

  const inventoryBadgeText =
    player.inventoryStatus === 'private'
      ? 'Инвентарь скрыт'
      : player.inventoryStatus === 'rate_limited'
      ? 'Steam 429 (инвентарь)'
      : 'Steam инвентарь открыт';

  const hoursText =
    player.hoursPlayed !== null
      ? `${player.hoursPlayed.toLocaleString('en-US')} ч. в CS2`
      : 'Скрыто в Steam';

  return (
    <section id="profile" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      {searchError && (
        <div
          role="alert"
          className="mb-6 glass-panel rounded-2xl p-5 border border-red-500/40 bg-red-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              {searchError.code === 'PRIVATE_PROFILE' ? (
                <Lock className="w-5 h-5 text-amber-300" aria-hidden="true" />
              ) : searchError.code === 'BANNED_PROFILE' ? (
                <ShieldAlert className="w-5 h-5 text-red-400" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400" aria-hidden="true" />
              )}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                {searchError.title}
              </h3>
              <p className="text-sm text-[#D4D4D8] mt-1">{searchError.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.14] transition-colors shrink-0 cursor-pointer"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* Main Active Player Card with Premier Reactive Ambient + Liquid Glass */}
      <LiquidGlassCard
        testId="active-player-card"
        premierTierId={premierTier?.id ?? 'none'}
        maxTiltDeg={2.2}
        className="p-6"
        shimmer={Boolean(premierTier?.hasMicroShimmer)}
        accentBorderColor={
          premierTier
            ? premierTier.borderColor
            : player.isChallenger
            ? 'rgba(192, 132, 252, 0.34)'
            : undefined
        }
        accentGlowColor={
          premierTier
            ? premierTier.glowColor
            : player.isChallenger
            ? 'rgba(124, 58, 237, 0.32)'
            : undefined
        }
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <ProAvatar player={player} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {player.hltvRank && (
                  <span className="font-mono-tabular text-sm font-bold text-[#C084FC]">
                    HLTV #{player.hltvRank}
                  </span>
                )}
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                  {player.nickname}
                </h2>
                {player.verified && (
                  <BadgeCheck
                    className="w-5 h-5 text-[#A855F7] shrink-0"
                    aria-label="Верифицированный игрок"
                  />
                )}
                {player.privacy === 'private' && (
                  <span className="text-xs font-medium text-amber-300 bg-amber-950/40 border border-amber-500/30 px-2 py-0.5 rounded-md">
                    Steam скрыт
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#A1A1AA]">
                {player.realName && <span>{player.realName}</span>}
                {player.realName && <span aria-hidden="true">·</span>}
                <span>{player.team ?? 'Игрок CS2'}</span>
                <span aria-hidden="true">·</span>
                <span>{player.country}</span>
                {player.steamLevel !== null && player.steamLevel !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Steam LVL {player.steamLevel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular" data-testid="steam-hours-value">
                  {hoursText}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-[#A1A1AA]">
                <span className="font-mono-tabular whitespace-nowrap">ID: {player.steamId64}</span>
                <span className="text-white/70 whitespace-nowrap">· {inventoryBadgeText}</span>
                {player.steamUrl && (
                  <a
                    href={player.steamUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#C084FC] hover:text-white inline-flex items-center gap-1"
                  >
                    <span>Steam</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
                {player.faceitUrl && (
                  <a
                    href={player.faceitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#C084FC] hover:text-white inline-flex items-center gap-1"
                  >
                    <span>FACEIT ({player.faceitNickname})</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] font-semibold">
                    CS2 Premier
                  </span>
                  <PremierBadge
                    rating={profileReport.modes.premier.rating.value}
                    reason={profileReport.modes.premier.rating.reason}
                    status={premierStatus}
                    size="md"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] font-semibold">
                    FACEIT CS2
                  </span>
                  <FaceitBadge
                    elo={player.faceitElo}
                    isChallenger={player.isChallenger}
                    challengerRank={player.challengerRank}
                    size="md"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onCompareWithPro(player)}
              className="h-10 px-4 rounded-xl text-sm font-medium text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <GitCompareArrows className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Сравнить (VS)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenReportForPlayer(player)}
              className="h-10 px-5 rounded-xl text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#A855F7] transition-colors whitespace-nowrap cursor-pointer"
            >
              Сформировать отчёт
            </button>
          </div>
        </div>

        {/* Layer 4: 3 Independent Source Containers (Steam General Stats | FACEIT Competitive | Premier Protocol) */}
        <div
          data-testid="telemetry-modes-grid"
          className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {/* Container 1: General Steam Stats (no matchmaking split) */}
          <div
            data-testid="mode-card-mm"
            className="rounded-2xl border border-white/12 bg-white/[0.03] backdrop-blur-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C084FC]">
                Общая статистика Steam
              </span>
              <span className="text-[11px] font-mono-tabular text-[#A1A1AA]">
                Steam App 730
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">Часы в CS2</span>
                <FieldValue
                  testId="mm-hours-field"
                  field={profileReport.hoursCS2}
                  format={(v) => v.toLocaleString('en-US')}
                  suffix={<span className="text-xs text-[#A1A1AA] font-normal">ч.</span>}
                  valueClassName="text-xl font-bold text-white"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">Steam K/D</span>
                <FieldValue
                  testId="mm-kd-field"
                  field={profileReport.modes.mm.kd}
                  format={(v) => v.toFixed(2)}
                  valueClassName="text-xl font-bold text-white"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">HS%</span>
                <FieldValue
                  testId="mm-hs-field"
                  field={profileReport.modes.mm.hsPercent}
                  format={(v) => `${v.toFixed(1)}%`}
                  valueClassName="text-base font-bold text-white"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">Винрейт</span>
                <FieldValue
                  testId="mm-winrate-field"
                  field={profileReport.modes.mm.winrate}
                  format={(v) => `${v.toFixed(1)}%`}
                  valueClassName="text-base font-bold text-white"
                  compact
                />
              </div>
            </div>
          </div>

          {/* Container 2: FACEIT Competitive */}
          <div
            data-testid="mode-card-faceit"
            className="rounded-2xl border border-white/12 bg-white/[0.03] backdrop-blur-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
                FACEIT Competitive
              </span>
              <span className="text-[11px] font-mono-tabular text-[#A1A1AA]">
                {player.faceitNickname || 'CS2 Queue'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">FACEIT ELO</span>
                <FieldValue
                  testId="faceit-elo-field"
                  field={profileReport.modes.faceit.elo}
                  format={(v) => v.toLocaleString('en-US')}
                  valueClassName="text-xl font-bold text-white"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">FACEIT K/D</span>
                <FieldValue
                  testId="faceit-kd-field"
                  field={profileReport.modes.faceit.kd}
                  format={(v) => v.toFixed(2)}
                  valueClassName="text-xl font-bold text-[#C084FC]"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">ADR (по матчам)</span>
                <FieldValue
                  testId="faceit-adr-field"
                  field={profileReport.modes.faceit.adr}
                  format={(v) => v.toFixed(1)}
                  valueClassName="text-base font-bold text-white"
                  compact
                />
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">HS% · Винрейт</span>
                {profileReport.modes.faceit.hsPercent.value !== null ? (
                  <span className="font-mono-tabular text-base font-bold text-white">
                    {profileReport.modes.faceit.hsPercent.value.toFixed(1)}%
                    {profileReport.modes.faceit.winrate.value !== null && (
                      <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                        · {profileReport.modes.faceit.winrate.value.toFixed(1)}%
                      </span>
                    )}
                  </span>
                ) : (
                  <FieldValue
                    testId="faceit-hs-field"
                    field={profileReport.modes.faceit.hsPercent}
                    compact
                  />
                )}
              </div>
              <div className="col-span-2 flex items-center justify-between pt-1 border-t border-white/10">
                <span className="text-[11px] text-[#A1A1AA]">Матчи FACEIT</span>
                <FieldValue
                  testId="faceit-matches-field"
                  field={profileReport.modes.faceit.matches}
                  format={(v) => v.toLocaleString('en-US')}
                  valueClassName="text-sm font-bold text-white"
                  compact
                />
              </div>
            </div>
          </div>

          {/* Container 3: Premier Protocol */}
          <div
            data-testid="mode-card-premier"
            className="rounded-2xl border border-white/12 bg-white/[0.03] backdrop-blur-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                Premier Protocol
              </span>
              <span className="text-[11px] font-mono-tabular text-[#A1A1AA]">
                CS Rating
              </span>
            </div>

            <div className="space-y-2.5">
              <div>
                <span className="text-[11px] text-[#A1A1AA] block mb-1">Текущий ранг</span>
                <FieldValue
                  testId="premier-rating-field"
                  field={profileReport.modes.premier.rating}
                  format={(v) => v.toLocaleString('en-US')}
                  valueClassName="text-2xl font-bold text-white"
                />
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                {profileReport.modes.premier.rating.value !== null
                  ? `Верифицировано источником ${profileReport.modes.premier.rating.source}.`
                  : REASON_LABELS[
                      profileReport.modes.premier.rating.reason ?? 'not_calibrated'
                    ]}
              </p>
            </div>
          </div>
        </div>

        {/* Neutral Statistical Flags (Layer 3: zero cheat accusations) */}
        {profileReport.flags.length > 0 && (
          <div
            data-testid="analysis-flags-list"
            className="mt-4 space-y-2"
          >
            {profileReport.flags.map((flag) => (
              <div
                key={flag.id}
                data-flag-level={flag.level}
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  flag.level === 'review'
                    ? 'border-amber-400/35 bg-amber-950/20 text-amber-100'
                    : 'border-white/12 bg-white/[0.03] text-[#D4D4D8]'
                }`}
              >
                <Info
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    flag.level === 'review' ? 'text-amber-300' : 'text-[#C084FC]'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-white">{flag.text}</p>
                  {flag.reasons.length > 0 && (
                    <p className="text-[11px] text-[#A1A1AA]">
                      Факторы: {flag.reasons.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Honest Telemetry Status Notes (Zero manual inputs) */}
        {player.unavailableNotes && player.unavailableNotes.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-start gap-2.5 text-xs text-[#D4D4D8]">
              <Info className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                {player.unavailableNotes.map((note, idx) => (
                  <p key={idx}>{note}</p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Combat Telemetry Strip (6 core KPIs — Honest "Нет данных" when null) */}
        <div className="mt-7 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <span className="text-xs text-[#A1A1AA] block">Позиционирование</span>
            <span className="font-mono-tabular text-2xl font-bold text-white">
              {m?.positioning !== null && m?.positioning !== undefined ? (
                <>
                  {m.positioning}
                  <span className="text-xs text-[#A1A1AA] font-normal">/100</span>
                </>
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#A1A1AA] block">Аим-рейтинг</span>
            <span className="font-mono-tabular text-2xl font-bold text-[#C084FC]">
              {m?.aim !== null && m?.aim !== undefined ? (
                <>
                  {m.aim}
                  <span className="text-xs text-[#A1A1AA] font-normal">/100</span>
                </>
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#A1A1AA] block">K/D · AVG киллы</span>
            <span className="font-mono-tabular text-2xl font-bold text-white">
              {m?.kd !== null && m?.kd !== undefined ? (
                <>
                  {m.kd.toFixed(2)}
                  {m.avgKills !== null && (
                    <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                      ({m.avgKills.toFixed(1)})
                    </span>
                  )}
                </>
              ) : player.steamStats ? (
                <>
                  {player.steamStats.kd.toFixed(2)}
                  <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                    ({player.steamStats.kills.toLocaleString('en-US')} K)
                  </span>
                </>
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#A1A1AA] block">ADR · HS%</span>
            <span className="font-mono-tabular text-2xl font-bold text-white">
              {m?.adr !== null && m?.adr !== undefined ? (
                <>
                  {m.adr.toFixed(1)}
                  {(m.hsPercent ?? player.steamStats?.hsPercent) !== null &&
                    (m.hsPercent ?? player.steamStats?.hsPercent) !== undefined && (
                      <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                        ({(m.hsPercent ?? player.steamStats?.hsPercent)!.toFixed(0)}%)
                      </span>
                    )}
                </>
              ) : player.steamStats?.hsPercent !== null && player.steamStats?.hsPercent !== undefined ? (
                <>
                  —
                  <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                    ({player.steamStats.hsPercent.toFixed(0)}% HS)
                  </span>
                </>
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#A1A1AA] block">Entry · Utility ADR</span>
            <span className="font-mono-tabular text-2xl font-bold text-white">
              {m?.entrySuccessPct !== null && m?.entrySuccessPct !== undefined ? (
                <>
                  {m.entrySuccessPct.toFixed(0)}%
                  {m.utilityDamagePerRound !== null && (
                    <span className="text-xs text-[#A1A1AA] font-normal ml-1.5">
                      ({m.utilityDamagePerRound.toFixed(1)})
                    </span>
                  )}
                </>
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#A1A1AA] block">Клатчи 1v1 / 1v2 / 1v3</span>
            <span className="font-mono-tabular text-lg font-bold text-white leading-8">
              {m?.clutch1v1Pct !== null && m?.clutch1v1Pct !== undefined ? (
                `${m.clutch1v1Pct}% / ${m.clutch1v2Pct ?? '—'}% / ${m.clutch1v3Pct ?? '—'}%`
              ) : (
                <span className="text-sm text-[#A1A1AA] font-normal">Нет данных</span>
              )}
            </span>
          </div>
        </div>

        {/* Tactical Radar Hexagon (6 Axes) + Form Trend + Sources */}
        <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 lg:pr-4 lg:border-r lg:border-white/10 flex flex-col items-center">
            <div className="w-full flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-white">Тактический радар (6 осей)</span>
              <span className="font-mono-tabular text-[11px] text-[#C084FC]">
                {hasTacticalMetrics(player) ? '0–100' : 'Нужен .dem'}
              </span>
            </div>
            {hasTacticalMetrics(player) ? (
              <svg
                width="100%"
                height={210}
                viewBox={`-36 -8 ${hexagonSvg.size + 72} ${hexagonSvg.size + 16}`}
                className="max-w-[295px] overflow-visible"
                aria-label="Тактический радар игрока по 6 осям"
              >
                {[0.33, 0.66, 1].map((scale) => {
                  const ring = tacticalAxes
                    .map((_, i) => {
                      const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                      const r = hexagonSvg.maxR * scale;
                      return `${(hexagonSvg.cx + Math.cos(angle) * r).toFixed(1)},${(
                        hexagonSvg.cy +
                        Math.sin(angle) * r
                      ).toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={scale}
                      points={ring}
                      fill="none"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="1"
                    />
                  );
                })}

                {tacticalAxes.map((item, i) => {
                  const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                  const cosA = Math.cos(angle);
                  const sinA = Math.sin(angle);
                  const xEnd = hexagonSvg.cx + cosA * hexagonSvg.maxR;
                  const yEnd = hexagonSvg.cy + sinA * hexagonSvg.maxR;
                  const xLbl = hexagonSvg.cx + cosA * (hexagonSvg.maxR + 18);
                  const yLbl = hexagonSvg.cy + sinA * (hexagonSvg.maxR + 18);
                  const anchor = cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
                  return (
                    <g key={item.axis}>
                      <line
                        x1={hexagonSvg.cx}
                        y1={hexagonSvg.cy}
                        x2={xEnd}
                        y2={yEnd}
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="1"
                      />
                      <text
                        x={xLbl}
                        y={yLbl}
                        textAnchor={anchor}
                        dominantBaseline="middle"
                        fill="#E4E4E7"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {item.axis} ({item.value})
                      </text>
                    </g>
                  );
                })}

                <polygon
                  points={hexagonSvg.poly}
                  fill={premierTier ? premierTier.glowColor : 'rgba(124, 58, 237, 0.32)'}
                  stroke={premierTier ? premierTier.primaryColor : '#C084FC'}
                  strokeWidth="2.3"
                />
                {hexagonSvg.coords.map((pt) => (
                  <circle
                    key={pt.axis}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill={premierTier ? premierTier.secondaryColor : '#F5F3FF'}
                    stroke={premierTier ? premierTier.primaryColor : '#7C3AED'}
                    strokeWidth="1.4"
                  />
                ))}
              </svg>
            ) : (
              <div className="h-[210px] w-full flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] px-4 text-center">
                <p className="text-xs text-[#A1A1AA]">
                  Нет данных по 6 осям: публичные API Steam и FACEIT не отдают клатчи, энтри и экономику без разбора .dem.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Тренд формы {m?.formTrend.length ? `(${m.formTrend.length} срезов)` : ''}
              </span>
              <span className="font-mono-tabular text-xs text-[#C084FC]">
                Винрейт {player.winrate !== null ? `${player.winrate.toFixed(1)}%` : 'Нет данных'} · TTD{' '}
                {m?.timeToDamageMs !== null && m?.timeToDamageMs !== undefined
                  ? `${m.timeToDamageMs} мс`
                  : 'Нет данных'}
              </span>
            </div>
            <div className="h-32 w-full border-y border-white/10 py-3 overflow-hidden flex items-center justify-center">
              {formSvg ? (
                <svg
                  viewBox={`0 0 ${formSvg.w} ${formSvg.h}`}
                  className="w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                  aria-label="График формы игрока"
                >
                  <defs>
                    <linearGradient id="formGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#A855F7" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {formSvg.area && <path d={formSvg.area} fill="url(#formGrad)" />}
                  {formSvg.line && (
                    <path
                      d={formSvg.line}
                      fill="none"
                      stroke="#E9D5FF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              ) : (
                <span className="text-xs text-[#A1A1AA] text-center">
                  Недостаточно открытой поматчевой телеметрии — загрузите .dem файл в Demo Hub ниже для расчёта динамики.
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 flex items-center gap-3.5 lg:pl-4 lg:border-l lg:border-white/10">
            <img
              src="/src/assets/images/cs2_major_trophy_1798102520888.jpg"
              alt="Трофей CS2"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/15"
            />
            <div className="min-w-0">
              <p className="text-xs text-[#C084FC] font-medium">Источники данных</p>
              <p className="text-xs font-semibold text-white truncate">
                {player.dataSources.join(' · ')}
              </p>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                Получено медалей: {player.medals.length}
              </p>
            </div>
          </div>
        </div>

        {/* Full CS2 Medals Shelf */}
        <div className="mt-6 pt-6 border-t border-white/10">
          <h3 className="text-sm font-semibold text-white mb-3">
            Медали за службу, операции и трофеи Major (Steam CDN)
          </h3>
          <MedalShelf
            medals={player.medals}
            catalog={player.medalCatalog ?? Object.values(VERIFIED_COLLECTIBLE_CATALOG)}
            inventoryStatus={player.inventoryStatus}
          />
        </div>

        {/* Map Pool & Recent Matches */}
        <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Статистика по картам</h3>
            <div className="rounded-xl border border-white/10 overflow-x-auto bg-[#080611]/60">
              {player.maps.length > 0 ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#A1A1AA]">
                      <th className="py-2.5 px-3 font-medium">Карта</th>
                      <th className="py-2.5 px-3 font-medium text-right">Матчи</th>
                      <th className="py-2.5 px-3 font-medium text-right">Win%</th>
                      <th className="py-2.5 px-3 font-medium text-right">K/D</th>
                      <th className="py-2.5 px-3 font-medium text-right">ADR</th>
                      <th className="py-2.5 px-3 font-medium text-right">Рейтинг</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {player.maps.map((mapRow) => (
                      <tr key={mapRow.map} className="hover:bg-white/[0.03]">
                        <td className="py-2 px-3 font-medium text-white">{mapRow.map}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-[#A1A1AA]">
                          {mapRow.matches}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {mapRow.winrate.toFixed(1)}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {mapRow.kd.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {mapRow.adr.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-[#C084FC] font-semibold">
                          {mapRow.rating.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="p-4 text-xs text-[#A1A1AA]">
                  Нет данных по картам: публичные эндпоинты Steam и FACEIT не отдают пул карт без приватного ключа игрока.
                </p>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              История матчей (FACEIT / .dem)
            </h3>
            <div className="rounded-xl border border-white/10 overflow-x-auto bg-[#080611]/60">
              {player.recentMatches.length > 0 ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#A1A1AA]">
                      <th className="py-2.5 px-3 font-medium">Время · Карта</th>
                      <th className="py-2.5 px-3 font-medium">Счёт</th>
                      <th className="py-2.5 px-3 font-medium text-right">K / D</th>
                      <th className="py-2.5 px-3 font-medium text-right">ADR</th>
                      <th className="py-2.5 px-3 font-medium text-right">HS%</th>
                      <th className="py-2.5 px-3 font-medium text-right">Elo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {player.recentMatches.map((match) => (
                      <tr key={match.id} className="hover:bg-white/[0.03]">
                        <td className="py-2 px-3">
                          <span className="font-medium text-white">{match.map}</span>
                          <span className="text-[#A1A1AA] ml-1.5">· {match.date}</span>
                        </td>
                        <td className="py-2 px-3 font-mono-tabular">
                          <span
                            className={
                              match.result === 'W' ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'
                            }
                          >
                            {match.result === 'W' ? 'Победа' : 'Пораж.'} {match.score}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {match.kills}/{match.deaths}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {match.adr.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-white">
                          {match.hsPercent.toFixed(0)}%
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono-tabular font-semibold ${
                            match.eloDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {match.eloDelta >= 0 ? `+${match.eloDelta}` : match.eloDelta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="p-4 text-xs text-[#A1A1AA]">
                  Лента матчей не сфабрикована: детальные поматчевые логи доступны после загрузки .dem файла в Demo Hub ниже.
                </p>
              )}
            </div>
          </div>
        </div>
      </LiquidGlassCard>
    </section>
  );
};

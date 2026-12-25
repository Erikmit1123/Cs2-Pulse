import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, RotateCcw, Search } from 'lucide-react';
import { computeTacticalHexagonAxes } from '../lib/analytics';
import { getPremierTier } from '../lib/ranks';
import { useHoloGlass } from '../lib/useHoloGlass';
import type { PlayerProfile } from '../types/cs2';
import { ProAvatar } from './ProAvatar';
import { FaceitBadge } from './badges/FaceitBadge';
import { PremierBadge } from './badges/PremierBadge';

interface HeroSectionProps {
  activePlayer: PlayerProfile;
  quickPlayers: readonly PlayerProfile[];
  onSelectQuickPlayer: (player: PlayerProfile) => void;
  onSearch: (query: string) => void;
  onJumpToTop20: () => void;
  isSearching: boolean;
  lastSyncedAt: string;
}

const PREMIER_SPECTRUM_SAMPLES = [
  { rating: 3500, label: '0–4.9k', color: '#8A8E94' },
  { rating: 8500, label: '5k+', color: '#4B88A2' },
  { rating: 13500, label: '10k+', color: '#3B5898' },
  { rating: 18500, label: '15k+', color: '#9A4B9E' },
  { rating: 23500, label: '20k+', color: '#D14B82' },
  { rating: 28500, label: '25k+', color: '#D13232' },
  { rating: 31500, label: '30k+', color: '#E5A93C' },
] as const;

export const HeroSection: React.FC<HeroSectionProps> = ({
  activePlayer,
  quickPlayers,
  onSelectQuickPlayer,
  onSearch,
  onJumpToTop20,
  isSearching,
  lastSyncedAt,
}) => {
  const [input, setInput] = useState('');
  const [previewRating, setPreviewRating] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const showcaseHolo = useHoloGlass<HTMLDivElement>(4.0);
  const searchHolo = useHoloGlass<HTMLFormElement>(1.4);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSearch(input);
    }
  };

  const syncedDate = lastSyncedAt ? new Date(lastSyncedAt) : null;
  const formattedSyncTime = syncedDate
    ? syncedDate.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';
  const elapsedSeconds = syncedDate
    ? Math.max(0, Math.floor((now - syncedDate.getTime()) / 1000))
    : null;
  const elapsedLabel =
    elapsedSeconds === null
      ? 'нет данных'
      : elapsedSeconds < 60
      ? `${elapsedSeconds} с назад`
      : `${Math.floor(elapsedSeconds / 60)} мин назад`;

  const effectiveShowcaseRating =
    previewRating !== null ? previewRating : activePlayer.premierRating;
  const ambientTier =
    effectiveShowcaseRating !== null ? getPremierTier(effectiveShowcaseRating) : null;

  const miniRadarPoly = useMemo(() => {
    const axes = computeTacticalHexagonAxes(activePlayer);
    const cx = 56;
    const cy = 56;
    const maxR = 44;
    return axes
      .map((item, i) => {
        const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        const r = (Math.min(100, Math.max(12, item.value)) / 100) * maxR;
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(' ');
  }, [activePlayer]);

  const featuredChips = useMemo(() => quickPlayers.slice(0, 5), [quickPlayers]);
  const m = activePlayer.metrics;

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-white/10"
    >
      {/* Subtle atmospheric texture blended delicately so Liquid Fluid Mesh shines through */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/hero_arena_obsidian_1798102518045.jpg"
          alt="Арена CS2 Pulse"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20 mix-blend-lighten"
          style={{
            maskImage:
              'radial-gradient(ellipse 85% 80% at 55% 40%, black 15%, transparent 82%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 80% at 55% 40%, black 15%, transparent 82%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Headline & Omni-Search */}
          <div className="lg:col-span-7 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#D4D4D8]/80 mb-3.5">
              <span>Киберспортивная телеметрия</span>
              <span aria-hidden="true">·</span>
              <span>Steam Community + FACEIT + .dem</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#C084FC]">
                Обновлено {elapsedLabel} · {formattedSyncTime}
              </span>
            </div>

            <h1
              className="font-display text-3xl sm:text-5xl xl:text-[54px] font-bold tracking-tight text-white leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              CS2 Pulse — аналитика игроков{' '}
              <span className="holo-text-gradient">нового поколения</span>
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[#D4D4D8]/85 max-w-2xl leading-relaxed">
              Живые данные Steam и FACEIT Elo без API-ключей, подлинные медали из инвентаря CS2, матрица сравнения «VS» и 60 FPS плеер для ваших .dem записей.
            </p>

            {/* Liquid Glass Search Form */}
            <form
              ref={searchHolo.ref}
              {...searchHolo.handlers}
              onSubmit={handleSubmit}
              className="mt-7 glass-holo-card rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <label htmlFor="player-search-input" className="sr-only">
                Поиск по Steam ID, ссылке Steam или нику FACEIT
              </label>
              <div className="relative flex-1 flex items-center">
                <Search
                  className="w-4 h-4 text-[#C084FC] absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="player-search-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="SteamID64, /id/... или ник FACEIT"
                  className="w-full h-11 pl-10 pr-4 bg-transparent text-sm sm:text-base text-white placeholder:text-[#A1A1AA]/75 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="h-11 px-5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:from-[#8B5CF6] hover:to-[#A855F7] border border-white/20 shadow-[0_0_24px_-6px_rgba(168,85,247,0.6)] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer flex-1 sm:flex-initial"
                >
                  {isSearching ? 'Поиск...' : 'Найти игрока'}
                </button>

                <button
                  type="button"
                  onClick={onJumpToTop20}
                  className="h-11 px-4 rounded-xl text-sm font-medium text-white bg-white/[0.06] hover:bg-white/[0.13] border border-white/15 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Top 20 HLTV</span>
                  <ArrowDownRight className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Quick Inspect Controls + Formats */}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#A1A1AA]">
              <span>Быстрый выбор:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {featuredChips.map((pro) => {
                  const isCurrent = pro.id === activePlayer.id;
                  return (
                    <button
                      key={pro.id}
                      type="button"
                      onClick={() => {
                        setPreviewRating(null);
                        onSelectQuickPlayer(pro);
                      }}
                      className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer border ${
                        isCurrent
                          ? 'bg-[#7C3AED]/30 border-[#A855F7]/70 text-white'
                          : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-[#D4D4D8]'
                      }`}
                    >
                      #{pro.hltvRank} {pro.nickname}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Aero Holo Showcase Card with 7-Tier Premier Ambient Preview */}
          <div className="lg:col-span-5">
            <div
              ref={showcaseHolo.ref}
              {...showcaseHolo.handlers}
              data-testid="hero-holo-showcase"
              className={`glass-holo-card rounded-2xl p-5 sm:p-6 ${
                ambientTier?.hasMicroShimmer ? 'premier-gold-shimmer' : ''
              }`}
              style={
                ambientTier
                  ? {
                      borderColor: ambientTier.borderColor,
                      boxShadow: `0 0 46px -12px ${ambientTier.glowColor}, inset 0 1px 1px 0 rgba(255,255,255,0.34)`,
                    }
                  : {
                      borderColor: 'rgba(168, 85, 247, 0.36)',
                      boxShadow:
                        '0 0 44px -14px rgba(124, 58, 237, 0.35), inset 0 1px 1px 0 rgba(255,255,255,0.32)',
                    }
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ProAvatar player={activePlayer} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {activePlayer.hltvRank && (
                        <span className="font-mono-tabular text-xs font-bold text-[#C084FC]">
                          HLTV #{activePlayer.hltvRank}
                        </span>
                      )}
                      <h2 className="font-display text-xl font-bold text-white truncate">
                        {activePlayer.nickname}
                      </h2>
                    </div>
                    <p className="text-xs text-[#D4D4D8]/80 truncate">
                      {activePlayer.team ?? 'Игрок CS2'} · {activePlayer.country}
                    </p>
                  </div>
                </div>

                {/* Compact Live 6-Axis Hexagon Silhouette */}
                <svg
                  width="76"
                  height="76"
                  viewBox="0 0 112 112"
                  className="shrink-0 opacity-95"
                  aria-hidden="true"
                >
                  {[0.5, 1].map((s) => {
                    const ring = [0, 1, 2, 3, 4, 5]
                      .map((i) => {
                        const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                        const r = 44 * s;
                        return `${(56 + Math.cos(a) * r).toFixed(1)},${(56 + Math.sin(a) * r).toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <polygon
                        key={s}
                        points={ring}
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="1.2"
                      />
                    );
                  })}
                  <polygon
                    points={miniRadarPoly}
                    fill={ambientTier ? ambientTier.glowColor : 'rgba(168, 85, 247, 0.32)'}
                    stroke={ambientTier ? ambientTier.primaryColor : '#C084FC'}
                    strokeWidth="2"
                  />
                </svg>
              </div>

              {/* Badges Row */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <PremierBadge rating={effectiveShowcaseRating} size="sm" />
                <FaceitBadge
                  elo={activePlayer.faceitElo}
                  isChallenger={activePlayer.isChallenger}
                  challengerRank={activePlayer.challengerRank}
                  size="sm"
                />
              </div>

              {/* Clean Hairline KPI Row */}
              <div className="mt-4 pt-4 border-t border-white/12 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[#A1A1AA] block">K/D Ratio</span>
                  <span className="font-mono-tabular text-lg font-bold text-white">
                    {m?.kd !== null && m?.kd !== undefined ? m.kd.toFixed(2) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#A1A1AA] block">ADR · HS%</span>
                  <span className="font-mono-tabular text-lg font-bold text-white">
                    {m?.adr !== null && m?.adr !== undefined ? m.adr.toFixed(0) : '—'}
                    {m?.hsPercent !== null && m?.hsPercent !== undefined && (
                      <span className="text-xs text-[#C084FC] ml-1">
                        {m.hsPercent.toFixed(0)}%
                      </span>
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-[#A1A1AA] block">TTD · Клатчи</span>
                  <span className="font-mono-tabular text-lg font-bold text-white">
                    {m?.timeToDamageMs ? `${m.timeToDamageMs} мс` : '—'}
                  </span>
                </div>
              </div>

              {/* Interactive 7-Tier Premier Reactive Ambient Inspector */}
              <div className="mt-4 pt-3.5 border-t border-white/12">
                <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] mb-2">
                  <span>
                    Реактивный эмбиент Premier
                    {previewRating !== null && ambientTier ? ` · ${ambientTier.label}` : ''}
                  </span>
                  {previewRating !== null && (
                    <button
                      type="button"
                      onClick={() => setPreviewRating(null)}
                      className="inline-flex items-center gap-1 text-[#C084FC] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Сброс</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Предпросмотр цветов CS2 Premier">
                  {PREMIER_SPECTRUM_SAMPLES.map((sample) => {
                    const isActive = previewRating === sample.rating;
                    return (
                      <button
                        key={sample.rating}
                        type="button"
                        onClick={() =>
                          setPreviewRating((curr) => (curr === sample.rating ? null : sample.rating))
                        }
                        title={`Предпросмотр Premier ${sample.label}`}
                        className={`h-7 rounded-lg font-mono-tabular text-[10px] font-semibold transition-all cursor-pointer border flex items-center justify-center ${
                          isActive
                            ? 'text-white scale-[1.04]'
                            : 'text-white/80 hover:text-white border-white/12 bg-white/[0.04]'
                        }`}
                        style={{
                          borderColor: isActive ? sample.color : undefined,
                          backgroundColor: isActive ? `${sample.color}33` : undefined,
                          boxShadow: isActive ? `0 0 14px -3px ${sample.color}` : undefined,
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full mr-1 shrink-0"
                          style={{ backgroundColor: sample.color }}
                        />
                        <span className="hidden sm:inline">{sample.label.split('–')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { GitCompareArrows, Search } from 'lucide-react';
import { comparePlayers } from '../lib/analytics';
import { useHoloGlass } from '../lib/useHoloGlass';
import type { PlayerProfile, PlayerSearchResponse } from '../types/cs2';
import { ProAvatar } from './ProAvatar';
import { FaceitBadge } from './badges/FaceitBadge';
import { PremierBadge } from './badges/PremierBadge';

interface VsComparisonSectionProps {
  playerA: PlayerProfile;
  playerB: PlayerProfile;
  proPlayers: readonly PlayerProfile[];
  onChangePlayerA: (player: PlayerProfile) => void;
  onChangePlayerB: (player: PlayerProfile) => void;
}

export const VsComparisonSection: React.FC<VsComparisonSectionProps> = ({
  playerA,
  playerB,
  proPlayers,
  onChangePlayerA,
  onChangePlayerB,
}) => {
  const [queryA, setQueryA] = useState(playerA.nickname);
  const [queryB, setQueryB] = useState(playerB.nickname);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const radarHolo = useHoloGlass<HTMLDivElement>(2.4);

  useEffect(() => {
    setQueryA(playerA.nickname);
  }, [playerA.nickname]);

  useEffect(() => {
    setQueryB(playerB.nickname);
  }, [playerB.nickname]);

  const comparison = useMemo(() => comparePlayers(playerA, playerB), [playerA, playerB]);

  const handleSearchSlot = async (slot: 'A' | 'B', rawQuery: string) => {
    setLookupError(null);
    const q = rawQuery.trim();
    if (!q) return;
    try {
      const res = await fetch(`/api/player/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as PlayerSearchResponse;
      if (!data.ok || !data.player) {
        setLookupError(data.error?.message || 'Игрок не найден для сравнения.');
        return;
      }
      if (slot === 'A') onChangePlayerA(data.player);
      else onChangePlayerB(data.player);
    } catch {
      setLookupError('Сбой запроса при поиске игрока для сравнения.');
    }
  };

  const radarSize = 310;
  const cx = radarSize / 2;
  const cy = radarSize / 2;
  const maxR = 108;

  const getPolygonCoords = (values: number[]) => {
    return values.map((val, i) => {
      const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
      const r = (Math.min(100, Math.max(8, val)) / 100) * maxR;
      return {
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
      };
    });
  };

  const coordsA = getPolygonCoords(comparison.axes.map((a) => a.playerAValue));
  const coordsB = getPolygonCoords(comparison.axes.map((a) => a.playerBValue));
  const polyA = coordsA.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const polyB = coordsB.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const eloDelta =
    playerA.faceitElo !== null && playerB.faceitElo !== null
      ? playerA.faceitElo - playerB.faceitElo
      : null;

  return (
    <section id="compare" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
      <div className="mb-6">
        <p className="text-xs text-[#C084FC] font-medium mb-1">
          03. Матрица сравнения «VS» · 6 осей телеметрии
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Сравнение игроков и про-эталонов
        </h2>
      </div>

      <div className="glass-panel rounded-2xl p-5 mb-6 grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <ProAvatar player={playerA} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-white text-base">
                  {playerA.nickname}
                </span>
                {playerA.premierRating !== null && (
                  <PremierBadge rating={playerA.premierRating} size="sm" />
                )}
              </div>
              <div className="mt-1">
                <FaceitBadge
                  elo={playerA.faceitElo}
                  isChallenger={playerA.isChallenger}
                  challengerRank={playerA.challengerRank}
                  size="sm"
                />
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchSlot('A', queryA);
            }}
            className="flex gap-2"
          >
            <label htmlFor="vs-input-a" className="sr-only">
              Игрок A (Steam ID, ссылка или ник FACEIT)
            </label>
            <input
              id="vs-input-a"
              type="text"
              value={queryA}
              onChange={(e) => setQueryA(e.target.value)}
              placeholder="SteamID64 / ссылка Steam / ник FACEIT"
              className="flex-1 h-9 px-3 rounded-lg bg-white/[0.04] border border-white/12 text-xs text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#A855F7]"
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#7C3AED]/30 hover:bg-[#7C3AED]/50 border border-[#7C3AED]/50 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Загрузить</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-1 flex items-center justify-center">
          <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center">
            <GitCompareArrows className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <ProAvatar player={playerB} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-white text-base">
                  {playerB.nickname}
                </span>
                {playerB.premierRating !== null && (
                  <PremierBadge rating={playerB.premierRating} size="sm" />
                )}
              </div>
              <div className="mt-1">
                <FaceitBadge
                  elo={playerB.faceitElo}
                  isChallenger={playerB.isChallenger}
                  challengerRank={playerB.challengerRank}
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="vs-pro-select" className="sr-only">
              Выбрать про-игрока из HLTV Top 20
            </label>
            <select
              id="vs-pro-select"
              value={playerB.hltvRank ? playerB.id : ''}
              onChange={(e) => {
                const found = proPlayers.find((p) => p.id === e.target.value);
                if (found) {
                  setQueryB(found.nickname);
                  onChangePlayerB(found);
                }
              }}
              className="h-9 px-2.5 rounded-lg bg-[#080611] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
            >
              <option value="">Выбрать из Top 20 HLTV...</option>
              {proPlayers.map((pro) => (
                <option key={pro.id} value={pro.id}>
                  #{pro.hltvRank} {pro.nickname} ({pro.team})
                </option>
              ))}
            </select>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearchSlot('B', queryB);
              }}
              className="flex flex-1 gap-2"
            >
              <label htmlFor="vs-input-b" className="sr-only">
                Игрок B (Steam ID, ссылка или ник FACEIT)
              </label>
              <input
                id="vs-input-b"
                type="text"
                value={queryB}
                onChange={(e) => setQueryB(e.target.value)}
                placeholder="Или введите оппонента..."
                className="flex-1 h-9 px-3 rounded-lg bg-white/[0.04] border border-white/12 text-xs text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#A855F7]"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-white cursor-pointer"
              >
                OK
              </button>
            </form>
          </div>
        </div>
      </div>

      {lookupError && (
        <p className="mb-4 text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-xl px-4 py-2.5">
          {lookupError}
        </p>
      )}

      {/* Dual Hexagon (Purple vs Silver-White) + Delta Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div
          ref={radarHolo.ref}
          {...radarHolo.handlers}
          className="lg:col-span-5 glass-holo-card rounded-2xl p-6 flex flex-col items-center justify-between"
        >
          <div className="w-full flex items-center justify-between text-xs mb-2">
            <span className="inline-flex items-center gap-2 text-white font-semibold">
              <span className="w-3 h-3 rounded-sm bg-[#A855F7] inline-block" />
              {playerA.nickname}
            </span>
            <span className="inline-flex items-center gap-2 text-white font-semibold">
              <span className="w-3 h-3 rounded-sm bg-[#F4F4F5] inline-block" />
              {playerB.nickname}
            </span>
          </div>

          <svg
            width="100%"
            height={radarSize}
            viewBox={`-36 -10 ${radarSize + 72} ${radarSize + 20}`}
            className="max-w-[380px] overflow-visible my-2"
            aria-label="Радар-чарт сравнения 6 боевых осей"
          >
            {[0.25, 0.5, 0.75, 1].map((scale) => {
              const ringPts = comparison.axes
                .map((_, i) => {
                  const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                  const r = maxR * scale;
                  return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
                })
                .join(' ');
              return (
                <polygon
                  key={scale}
                  points={ringPts}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="1"
                />
              );
            })}

            {comparison.axes.map((axis, i) => {
              const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
              const cosA = Math.cos(angle);
              const sinA = Math.sin(angle);
              const xEnd = cx + cosA * maxR;
              const yEnd = cy + sinA * maxR;
              const xLbl = cx + cosA * (maxR + 18);
              const yLbl = cy + sinA * (maxR + 18);
              const anchor = cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
              return (
                <g key={axis.axis}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={xEnd}
                    y2={yEnd}
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="1"
                  />
                  <text
                    x={xLbl}
                    y={yLbl}
                    textAnchor={anchor}
                    dominantBaseline="middle"
                    fill="#D4D4D8"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {axis.axis}
                  </text>
                </g>
              );
            })}

            {/* Player B polygon (Silver-White) */}
            <polygon
              points={polyB}
              fill="rgba(244, 244, 245, 0.14)"
              stroke="#F4F4F5"
              strokeWidth="1.9"
            />
            {coordsB.map((p, idx) => (
              <circle key={`b-${idx}`} cx={p.x} cy={p.y} r="2.8" fill="#F4F4F5" />
            ))}

            {/* Player A polygon (Electric Purple) */}
            <polygon
              points={polyA}
              fill="rgba(168, 85, 247, 0.30)"
              stroke="#A855F7"
              strokeWidth="2.4"
            />
            {coordsA.map((p, idx) => (
              <circle
                key={`a-${idx}`}
                cx={p.x}
                cy={p.y}
                r="3.2"
                fill="#E9D5FF"
                stroke="#7C3AED"
                strokeWidth="1.4"
              />
            ))}
          </svg>

          <p className="text-xs text-[#A1A1AA] text-center">
            {playerA.metrics && playerB.metrics
              ? 'Нормированная шкала 0–100 по 6 осям: Механика, Позиционирование, Клатчи, Энтри, Утилити, Экономика'
              : 'Часть осей недоступна без .dem: публичные API Steam и FACEIT не отдают клатчи, энтри и экономику'}
          </p>
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-white mb-4">
              Разница показателей (+/-)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#A1A1AA]">
                    <th className="py-2.5 pr-4 font-medium">Метрика</th>
                    <th className="py-2.5 px-4 font-medium text-right text-[#C084FC]">
                      {playerA.nickname}
                    </th>
                    <th className="py-2.5 px-4 font-medium text-right text-zinc-200">
                      {playerB.nickname}
                    </th>
                    <th className="py-2.5 pl-4 font-medium text-right">Дельта (A − B)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {comparison.deltas.map((row) => (
                    <tr key={row.metric} className="hover:bg-white/[0.025]">
                      <td className="py-3 pr-4 font-medium text-white">{row.metric}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono-tabular ${
                          row.winner === 'A' ? 'text-white font-bold' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {row.valueA}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-tabular ${
                          row.winner === 'B' ? 'text-white font-bold' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {row.valueB}
                      </td>
                      <td
                        className={`py-3 pl-4 text-right font-mono-tabular font-semibold ${
                          row.winner === 'A'
                            ? 'text-emerald-400'
                            : row.winner === 'B'
                            ? 'text-red-400'
                            : 'text-[#A1A1AA]'
                        }`}
                      >
                        {row.deltaFormatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA]">
            <span>
              Сравнение выполнено для профиля <strong className="text-white">{playerA.nickname}</strong> против{' '}
              <strong className="text-white">{playerB.nickname}</strong>
            </span>
            <span className="font-mono-tabular text-[#C084FC]">
              {eloDelta !== null
                ? `Δ Elo: ${eloDelta >= 0 ? '+' : ''}${eloDelta}`
                : 'Δ Elo: Нет данных'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

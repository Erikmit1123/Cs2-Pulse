import React, { useMemo, useState } from 'react';
import { BadgeCheck, GitCompareArrows, LayoutGrid, List } from 'lucide-react';
import { useHoloGlass } from '../lib/useHoloGlass';
import type { PlayerProfile } from '../types/cs2';
import { ProAvatar } from './ProAvatar';
import { FaceitBadge } from './badges/FaceitBadge';
import { MedalShelf } from './badges/MedalShelf';
import { PremierBadge } from './badges/PremierBadge';

interface HltvTop20SectionProps {
  players: readonly PlayerProfile[];
  selectedPlayerId: string;
  onSelectPlayer: (player: PlayerProfile) => void;
  onComparePlayer: (player: PlayerProfile) => void;
}

const ProRosterCard: React.FC<{
  pro: PlayerProfile;
  isSelected: boolean;
  onSelectPlayer: (player: PlayerProfile) => void;
  onComparePlayer: (player: PlayerProfile) => void;
}> = ({ pro, isSelected, onSelectPlayer, onComparePlayer }) => {
  const holo = useHoloGlass<HTMLElement>(3.5);
  const m = pro.metrics;

  return (
    <article
      ref={holo.ref}
      {...holo.handlers}
      className={`glass-holo-card rounded-2xl p-4 flex flex-col justify-between gap-4 ${
        isSelected ? 'border-[#A855F7]/75 bg-white/[0.065]' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ProAvatar player={pro} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tabular text-xs font-semibold text-[#C084FC]">
                  #{pro.hltvRank}
                </span>
                <h3 className="font-display text-base font-bold text-white truncate">
                  {pro.nickname}
                </h3>
                {pro.verified && (
                  <BadgeCheck
                    className="w-4 h-4 text-[#A855F7] shrink-0"
                    aria-label="Верифицированный про-игрок"
                  />
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] truncate">
                {pro.team} · {pro.country}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 flex-wrap">
          <FaceitBadge
            elo={pro.faceitElo}
            isChallenger={pro.isChallenger}
            challengerRank={pro.challengerRank}
            size="sm"
          />
          {pro.premierRating !== null && (
            <PremierBadge rating={pro.premierRating} size="sm" />
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-3 divide-x divide-white/10 text-xs">
          <div className="pr-2">
            <span className="text-[#A1A1AA] block">Аим / Поз</span>
            <span className="font-mono-tabular font-semibold text-white">
              {m?.aim ?? '—'} / {m?.positioning ?? '—'}
            </span>
          </div>
          <div className="px-2">
            <span className="text-[#A1A1AA] block">K/D · ADR</span>
            <span className="font-mono-tabular font-semibold text-white">
              {m?.kd?.toFixed(2) ?? '—'} · {m?.adr?.toFixed(0) ?? '—'}
            </span>
          </div>
          <div className="pl-2">
            <span className="text-[#A1A1AA] block">HS% · Клатчи</span>
            <span className="font-mono-tabular font-semibold text-white">
              {m?.hsPercent?.toFixed(0) ?? '—'}% · {m?.clutchOverallPct?.toFixed(0) ?? '—'}%
            </span>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
          <MedalShelf medals={pro.medals} compact />
          <span className="font-mono-tabular text-[11px] text-[#A1A1AA]">
            Entry {m?.entrySuccessPct?.toFixed(0) ?? '—'}%
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onSelectPlayer(pro)}
          className="flex-1 h-9 px-3 rounded-lg text-xs font-semibold text-white bg-white/[0.08] hover:bg-[#7C3AED] transition-colors whitespace-nowrap cursor-pointer"
        >
          Открыть профиль
        </button>
        <button
          type="button"
          onClick={() => onComparePlayer(pro)}
          aria-label={`Сравнить ${pro.nickname} в режиме VS`}
          className="h-9 px-3 rounded-lg text-xs font-medium text-[#C084FC] bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
          <span>VS</span>
        </button>
      </div>
    </article>
  );
};

export const HltvTop20Section: React.FC<HltvTop20SectionProps> = ({
  players,
  selectedPlayerId,
  onSelectPlayer,
  onComparePlayer,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [filterText, setFilterText] = useState('');
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.nickname.toLowerCase().includes(q) ||
        (p.team ?? '').toLowerCase().includes(q) ||
        (p.realName ?? '').toLowerCase().includes(q)
    );
  }, [players, filterText]);

  const visiblePlayers = showAll || filterText.trim() ? filtered : filtered.slice(0, 8);

  return (
    <section id="top20" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#C084FC] font-medium mb-1">
            02. Мировой рейтинг HLTV · Живой FACEIT Elo про-сцены
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Профессиональные игроки CS2 (Top 20)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="top20-filter" className="sr-only">
            Фильтр про-игроков
          </label>
          <input
            id="top20-filter"
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Фильтр: ник или команда..."
            className="h-9 px-3 rounded-lg bg-white/[0.04] border border-white/12 text-xs sm:text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#A855F7] w-48 sm:w-56"
          />

          <div
            role="group"
            aria-label="Вид списка Top 20"
            className="flex items-center p-1 rounded-lg bg-white/[0.04] border border-white/10"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#7C3AED] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Карточки</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'table' ? 'bg-[#7C3AED] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Таблица</span>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center">
          <p className="text-sm text-[#A1A1AA]">
            Игроки по запросу «{filterText}» не найдены в списке HLTV Top 20.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {visiblePlayers.map((pro) => (
            <ProRosterCard
              key={pro.id}
              pro={pro}
              isSelected={pro.id === selectedPlayerId}
              onSelectPlayer={onSelectPlayer}
              onComparePlayer={onComparePlayer}
            />
          ))}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A1A1AA]">
                <th className="py-3 px-4 font-medium">#</th>
                <th className="py-3 px-4 font-medium">Игрок</th>
                <th className="py-3 px-4 font-medium">FACEIT Elo</th>
                <th className="py-3 px-4 font-medium text-right">K/D</th>
                <th className="py-3 px-4 font-medium text-right">ADR</th>
                <th className="py-3 px-4 font-medium text-right">HS%</th>
                <th className="py-3 px-4 font-medium text-right">Аим / Поз</th>
                <th className="py-3 px-4 font-medium text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {visiblePlayers.map((pro) => {
                const m = pro.metrics;
                return (
                  <tr key={pro.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4 font-mono-tabular text-[#C084FC] font-semibold">
                      #{pro.hltvRank}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        <ProAvatar player={pro} size="sm" />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-white">{pro.nickname}</span>
                            {pro.verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
                            )}
                          </div>
                          <span className="text-xs text-[#A1A1AA]">{pro.team}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <FaceitBadge
                        elo={pro.faceitElo}
                        isChallenger={pro.isChallenger}
                        challengerRank={pro.challengerRank}
                        size="sm"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-white">
                      {m?.kd?.toFixed(2) ?? '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-white">
                      {m?.adr?.toFixed(1) ?? '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-white">
                      {m?.hsPercent?.toFixed(1) ?? '—'}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-[#C084FC]">
                      {m?.aim ?? '—'} / {m?.positioning ?? '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(pro)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-[#7C3AED] text-white transition-colors cursor-pointer"
                        >
                          Профиль
                        </button>
                        <button
                          type="button"
                          onClick={() => onComparePlayer(pro)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-[#C084FC] transition-colors cursor-pointer"
                        >
                          VS
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!filterText.trim() && filtered.length > 8 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 transition-colors cursor-pointer"
          >
            {showAll ? 'Свернуть до Топ-8' : `Показать весь список HLTV Top 20 (${filtered.length})`}
          </button>
        </div>
      )}
    </section>
  );
};

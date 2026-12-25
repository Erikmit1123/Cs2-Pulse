import React, { useState } from 'react';
import type { CS2Medal } from '../../types/cs2';

interface MedalShelfProps {
  medals: CS2Medal[];
  /** Full CS2 collectibles catalog: locked medals are rendered as grey empty slots. */
  catalog?: CS2Medal[];
  compact?: boolean;
  inventoryStatus?: 'public' | 'private' | 'rate_limited';
}

const TIER_PALETTE: Record<CS2Medal['tier'], { fill: string; rim: string; glow: string }> = {
  bronze: { fill: '#B45309', rim: '#F59E0B', glow: 'rgba(180, 83, 9, 0.25)' },
  silver: { fill: '#94A3B8', rim: '#E2E8F0', glow: 'rgba(148, 163, 184, 0.25)' },
  gold: { fill: '#D97706', rim: '#FDE047', glow: 'rgba(234, 179, 8, 0.3)' },
  diamond: { fill: '#38BDF8', rim: '#E0F2FE', glow: 'rgba(56, 189, 248, 0.32)' },
  emerald: { fill: '#10B981', rim: '#A7F3D0', glow: 'rgba(16, 185, 129, 0.32)' },
  ruby: { fill: '#E11D48', rim: '#FDA4AF', glow: 'rgba(225, 29, 72, 0.32)' },
  hltv: { fill: '#8B5CF6', rim: '#DDD6FE', glow: 'rgba(139, 92, 246, 0.38)' },
};

const MedalVisual: React.FC<{ medal: CS2Medal; size: number; locked?: boolean }> = ({
  medal,
  size,
  locked = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = locked
    ? { fill: '#2A2A33', rim: '#52525B', glow: 'transparent' }
    : TIER_PALETTE[medal.tier];

  if (medal.imageUrl && !imgFailed) {
    return (
      <img
        src={medal.imageUrl}
        alt={medal.name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`object-contain select-none ${locked ? 'grayscale opacity-35' : ''}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" opacity={locked ? 0.55 : 1}>
      <polygon
        points="18,3 30,10 30,26 18,33 6,26 6,10"
        fill="rgba(12,10,20,0.85)"
        stroke={palette.rim}
        strokeWidth="1.5"
      />
      <polygon points="18,7 26,12 26,24 18,29 10,24 10,12" fill={palette.fill} opacity="0.85" />
      <circle cx="18" cy="18" r="4" fill={palette.rim} />
    </svg>
  );
};

const normalizeMedalKey = (value: string): string => value.trim().toLowerCase();

export const MedalShelf: React.FC<MedalShelfProps> = ({
  medals,
  catalog,
  compact = false,
  inventoryStatus,
}) => {
  const earnedKeys = new Set<string>();
  for (const medal of medals) {
    earnedKeys.add(normalizeMedalKey(medal.id));
    earnedKeys.add(normalizeMedalKey(medal.name));
  }

  const shelves: Array<{ medal: CS2Medal; owned: boolean }> = [];
  if (catalog && catalog.length > 0) {
    for (const item of catalog) {
      const owned = medals.find(
        (m) =>
          m.id === item.id ||
          normalizeMedalKey(m.id) === normalizeMedalKey(item.id) ||
          normalizeMedalKey(m.name) === normalizeMedalKey(item.name)
      );
      shelves.push({ medal: owned ?? item, owned: Boolean(owned) });
    }
    // Earned trophies that are not part of the base catalog still need to be visible.
    for (const medal of medals) {
      const inCatalog = catalog.some(
        (item) =>
          item.id === medal.id || normalizeMedalKey(item.name) === normalizeMedalKey(medal.name)
      );
      if (!inCatalog && !earnedKeys.has(`__shown__${normalizeMedalKey(medal.id)}`)) {
        earnedKeys.add(`__shown__${normalizeMedalKey(medal.id)}`);
        shelves.push({ medal, owned: true });
      }
    }
  } else {
    for (const medal of medals) shelves.push({ medal, owned: true });
  }

  const ownedCount = shelves.filter((item) => item.owned).length;
  if (!shelves.length) {
    const emptyText =
      inventoryStatus === 'private'
        ? 'Инвентарь скрыт настройками приватности Steam'
        : inventoryStatus === 'rate_limited'
        ? 'Steam временно ограничил чтение инвентаря CS2'
        : 'Нет доступных медалей CS2';
    return <span className="text-xs text-[#A1A1AA]">{emptyText}</span>;
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1.5" aria-label="Медали и трофеи CS2">
        {shelves
          .filter((item) => item.owned)
          .slice(0, 4)
          .map(({ medal }) => (
            <div
              key={medal.id}
              title={`${medal.name} (${medal.year}) — ${medal.detail}`}
              className="w-7 h-7 rounded-md bg-white/[0.04] border border-white/10 flex items-center justify-center shrink-0 hover:border-purple-400/50 transition-colors p-0.5"
            >
              <MedalVisual medal={medal} size={22} />
            </div>
          ))}
      </div>
    );
  }

  const privacyNote =
    inventoryStatus === 'private'
      ? 'Инвентарь скрыт настройками приватности Steam — статус медалей недоступен.'
      : inventoryStatus === 'rate_limited'
      ? 'Steam временно ограничил чтение инвентаря CS2 — часть статусов может быть устаревшей.'
      : null;

  return (
    <div data-testid="medal-shelf">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3 text-[11px] text-[#A1A1AA]">
        <span className="font-mono-tabular" data-testid="medal-count">
          Получено {ownedCount} из {shelves.length}
        </span>
        {privacyNote && <span>{privacyNote}</span>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {shelves.map(({ medal, owned }) => {
          const palette = TIER_PALETTE[medal.tier];
          return (
            <div
              key={medal.id}
              data-medal-owned={owned ? 'true' : 'false'}
              title={owned ? `${medal.name} (${medal.year}) — ${medal.detail}` : `${medal.name} — не получена`}
              className={`flex items-center gap-3 p-3 rounded-xl border ${
                owned
                  ? 'bg-white/[0.03] border-white/10'
                  : 'bg-white/[0.015] border-white/[0.06] opacity-60'
              }`}
              style={
                owned
                  ? { boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 8px 24px -16px ${palette.glow}` }
                  : undefined
              }
            >
              <div className="w-11 h-11 rounded-lg bg-[#0C0A14] border border-white/10 flex items-center justify-center shrink-0 p-1">
                <MedalVisual medal={medal} size={34} locked={!owned} />
              </div>
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${owned ? 'text-white' : 'text-[#A1A1AA]'}`}>
                  {medal.name}
                </p>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  {owned ? `${medal.year} · ${medal.detail}` : 'Не получена'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

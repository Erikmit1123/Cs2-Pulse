import React, { useState } from 'react';
import type { CS2Medal } from '../../types/cs2';

interface MedalShelfProps {
  medals: CS2Medal[];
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

const MedalVisual: React.FC<{ medal: CS2Medal; size: number }> = ({ medal, size }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = TIER_PALETTE[medal.tier];

  if (medal.imageUrl && !imgFailed) {
    return (
      <img
        src={medal.imageUrl}
        alt={medal.name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="object-contain select-none"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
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

export const MedalShelf: React.FC<MedalShelfProps> = ({
  medals,
  compact = false,
  inventoryStatus,
}) => {
  if (!medals.length) {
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
        {medals.slice(0, 4).map((medal) => (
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

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {medals.map((medal) => {
        const palette = TIER_PALETTE[medal.tier];
        return (
          <div
            key={medal.id}
            className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10"
            style={{
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 8px 24px -16px ${palette.glow}`,
            }}
          >
            <div className="w-11 h-11 rounded-lg bg-[#0C0A14] border border-white/10 flex items-center justify-center shrink-0 p-1">
              <MedalVisual medal={medal} size={34} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{medal.name}</p>
              <p className="text-[11px] text-[#A1A1AA] truncate">
                {medal.year} · {medal.detail}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

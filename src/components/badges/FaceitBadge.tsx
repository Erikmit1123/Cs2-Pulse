import React, { useEffect, useState } from 'react';
import { getFaceitLevel } from '../../lib/ranks';

interface FaceitBadgeProps {
  elo: number | null;
  isChallenger?: boolean;
  challengerRank?: number;
  size?: 'sm' | 'md' | 'lg';
  showElo?: boolean;
}

export const FaceitBadge: React.FC<FaceitBadgeProps> = ({
  elo,
  isChallenger = false,
  challengerRank,
  size = 'md',
  showElo = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const info =
    elo !== null && !Number.isNaN(elo)
      ? getFaceitLevel(elo, isChallenger, challengerRank)
      : null;

  useEffect(() => {
    setImgFailed(false);
  }, [info?.badgeAssetPath]);

  if (!info) {
    return (
      <div
        className="inline-flex items-center gap-2 shrink-0 text-[#A1A1AA]"
        title="Аккаунт FACEIT CS2 не привязан к данному SteamID64"
      >
        <div
          className={`${
            size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8'
          } rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center font-mono-tabular text-[11px] font-bold`}
        >
          —
        </div>
        {showElo && <span className="text-xs whitespace-nowrap">FACEIT не привязан</span>}
      </div>
    );
  }

  const arcPercent = (info.level / 10) * 100;
  const radius = 12.5;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (arcPercent / 100) * circumference;

  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';

  const challengerLabelColor =
    info.challengerTier === 'gold'
      ? 'text-[#FDE047]'
      : info.challengerTier === 'silver'
      ? 'text-[#E2E8F0]'
      : info.challengerTier === 'bronze'
      ? 'text-[#E69A6B]'
      : 'text-[#FF5C77]';

  return (
    <div
      className="inline-flex items-center gap-2 shrink-0"
      title={
        info.isChallenger
          ? `FACEIT Challenger #${info.challengerRank ?? 'Top 1000'} · ${info.elo} Elo`
          : `FACEIT Level ${info.level} · ${info.elo} Elo`
      }
    >
      <div className={`relative flex items-center justify-center ${iconSize}`}>
        {!imgFailed ? (
          <img
            key={info.badgeAssetPath}
            src={info.badgeAssetPath}
            alt={
              info.isChallenger
                ? `FACEIT Challenger #${info.challengerRank ?? 'Top 1000'}`
                : `FACEIT Level ${info.level}`
            }
            className="w-full h-full rounded-full object-contain shadow-sm"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <>
            <svg viewBox="0 0 34 34" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="17"
                cy="17"
                r={radius}
                fill="#110E1B"
                stroke="rgba(255, 255, 255, 0.16)"
                strokeWidth="3.2"
              />
              <circle
                cx="17"
                cy="17"
                r={radius}
                fill="none"
                stroke={info.color}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <span
              className={`absolute font-mono-tabular font-extrabold leading-none ${
                size === 'lg' ? 'text-sm' : 'text-[10.5px]'
              }`}
              style={{ color: info.color }}
            >
              {info.isChallenger ? 'C' : info.level}
            </span>
          </>
        )}
      </div>

      {showElo && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-mono-tabular font-semibold text-white ${
              size === 'lg' ? 'text-base' : 'text-xs'
            }`}
          >
            {info.elo.toLocaleString('en-US')} Elo
          </span>
          {info.isChallenger ? (
            <span className={`text-[11px] font-medium whitespace-nowrap ${challengerLabelColor}`}>
              Challenger{info.challengerRank ? ` #${info.challengerRank}` : ''}
            </span>
          ) : (
            <span className="text-[11px] text-[#A1A1AA] whitespace-nowrap">
              LVL {info.level}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

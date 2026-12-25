import React, { useEffect, useState } from 'react';
import type { PlayerProfile } from '../types/cs2';

interface ProAvatarProps {
  player: Pick<PlayerProfile, 'nickname' | 'avatarUrl' | 'team' | 'hltvRank'>;
  size?: 'sm' | 'md' | 'lg';
}

function getAccentColor(key: string): string {
  const lower = key.toLowerCase();
  if (lower.includes('spirit')) return '#38BDF8';
  if (lower.includes('vitality')) return '#FACC15';
  if (lower.includes('navi')) return '#F59E0B';
  if (lower.includes('faze') || lower.includes('mouz') || lower.includes('astralis')) return '#EF4444';
  if (lower.includes('falcons')) return '#10B981';
  return '#A855F7';
}

export const ProAvatar: React.FC<ProAvatarProps> = ({ player, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [player.avatarUrl]);

  const dims =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
      ? 'w-24 h-24 rounded-2xl'
      : 'w-16 h-16 rounded-xl';

  const showLiveImg = Boolean(player.avatarUrl && !imgFailed);
  const initials = player.nickname.slice(0, 2).toUpperCase();
  const accent = getAccentColor(player.team || player.nickname);

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-white/15 flex items-center justify-center select-none ${dims}`}
      style={{
        background: `radial-gradient(circle at 50% 24%, ${accent}30, #0C0A14 78%)`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)',
      }}
    >
      {showLiveImg ? (
        <img
          src={player.avatarUrl ?? ''}
          alt={`Аватар игрока ${player.nickname}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className={`font-display font-bold tracking-tight text-white/90 ${
            size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-lg' : 'text-xs'
          }`}
        >
          {initials}
        </span>
      )}
    </div>
  );
};

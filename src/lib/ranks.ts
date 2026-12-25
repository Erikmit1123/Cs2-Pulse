import type { FaceitLevelInfo, PremierTierInfo } from '../types/cs2';

/**
 * Local verified FACEIT Level 1-10 PNG assets uploaded by the user.
 */
export const FACEIT_LEVEL_ASSETS: Record<number, string> = {
  1: '/assets/aistudio/Screenshot_549_058241220b_1__4d9150ab.png',
  2: '/assets/aistudio/Screenshot_549_058241220b_9231b660.png',
  3: '/assets/aistudio/Screenshot_549_058241220b_2__23f5f5a0.png',
  4: '/assets/aistudio/Screenshot_549_058241220b_3__e422e272.png',
  5: '/assets/aistudio/Screenshot_549_058241220b_4__3461177e.png',
  6: '/assets/aistudio/Screenshot_549_058241220b_5__8396bea0.png',
  7: '/assets/aistudio/Screenshot_549_058241220b_6__85f27958.png',
  8: '/assets/aistudio/Screenshot_549_058241220b_7__35491d31.png',
  9: '/assets/aistudio/Screenshot_549_058241220b_8__d382fc43.png',
  10: '/assets/aistudio/Screenshot_549_058241220b_9__6a97bcfb.png',
};

/**
 * Official FACEIT Challenger Top-1000 rank icons (#1 Gold, #2 Silver, #3 Bronze, #4-1000 Crimson).
 */
export const FACEIT_CHALLENGER_ASSETS = {
  gold: '/assets/faceit/challenger-gold.svg',
  silver: '/assets/faceit/challenger-silver.svg',
  bronze: '/assets/faceit/challenger-bronze.svg',
  top1000: '/assets/faceit/challenger-top1000.svg',
} as const;

/**
 * Exact CS2 Premier reactive ambient palette:
 * 00,000 - 04,999: #8A8E94 (Steel Ash)
 * 05,000 - 09,999: #4B88A2 (Sky Blue)
 * 10,000 - 14,999: #3B5898 (Cobalt Blue)
 * 15,000 - 19,999: #9A4B9E (Royal Purple)
 * 20,000 - 24,999: #D14B82 (Neon Magenta/Pink)
 * 25,000 - 29,999: #D13232 (Infernal Crimson)
 * 30,000+:          #E5A93C (Legendary Gold + Micro-Shimmer)
 */
export function getPremierTier(rating: number): PremierTierInfo {
  const safeRating = Math.max(0, Math.round(rating));
  const formattedRating = safeRating.toLocaleString('en-US');

  if (safeRating >= 30000) {
    return {
      id: 'gold',
      label: '30,000+ Золотой чемпионский',
      primaryColor: '#E5A93C',
      secondaryColor: '#FDE68A',
      glowColor: 'rgba(229, 169, 60, 0.6)',
      borderColor: 'rgba(229, 169, 60, 0.72)',
      formattedRating,
      hasMicroShimmer: true,
    };
  }
  if (safeRating >= 25000) {
    return {
      id: 'red',
      label: '25,000–29,999 Инфернальный красный',
      primaryColor: '#D13232',
      secondaryColor: '#FCA5A5',
      glowColor: 'rgba(209, 50, 50, 0.5)',
      borderColor: 'rgba(209, 50, 50, 0.65)',
      formattedRating,
      hasMicroShimmer: false,
    };
  }
  if (safeRating >= 20000) {
    return {
      id: 'pink',
      label: '20,000–24,999 Кибер-розовый',
      primaryColor: '#D14B82',
      secondaryColor: '#F9A8D4',
      glowColor: 'rgba(209, 75, 130, 0.45)',
      borderColor: 'rgba(209, 75, 130, 0.62)',
      formattedRating,
      hasMicroShimmer: false,
    };
  }
  if (safeRating >= 15000) {
    return {
      id: 'purple',
      label: '15,000–19,999 Королевский фиолетовый',
      primaryColor: '#9A4B9E',
      secondaryColor: '#D8B4FE',
      glowColor: 'rgba(154, 75, 158, 0.4)',
      borderColor: 'rgba(154, 75, 158, 0.62)',
      formattedRating,
      hasMicroShimmer: false,
    };
  }
  if (safeRating >= 10000) {
    return {
      id: 'blue',
      label: '10,000–14,999 Кобальтово-синий',
      primaryColor: '#3B5898',
      secondaryColor: '#93C5FD',
      glowColor: 'rgba(59, 88, 152, 0.35)',
      borderColor: 'rgba(59, 88, 152, 0.60)',
      formattedRating,
      hasMicroShimmer: false,
    };
  }
  if (safeRating >= 5000) {
    return {
      id: 'lightblue',
      label: '5,000–9,999 Небесно-голубой',
      primaryColor: '#4B88A2',
      secondaryColor: '#BAE6FD',
      glowColor: 'rgba(75, 136, 162, 0.3)',
      borderColor: 'rgba(75, 136, 162, 0.56)',
      formattedRating,
      hasMicroShimmer: false,
    };
  }
  return {
    id: 'gray',
    label: '0–4,999 Стальной серый',
    primaryColor: '#8A8E94',
    secondaryColor: '#E5E7EB',
    glowColor: 'rgba(138, 142, 148, 0.25)',
    borderColor: 'rgba(138, 142, 148, 0.5)',
    formattedRating,
    hasMicroShimmer: false,
  };
}

/**
 * Computes official CS2 FACEIT Level 1-10 from Elo, plus Challenger Top-1000 badge.
 */
export function getFaceitLevel(
  elo: number,
  isChallenger = false,
  challengerRank?: number
): FaceitLevelInfo {
  const safeElo = Math.max(100, Math.round(elo));
  let level = 1;
  if (safeElo >= 2001) level = 10;
  else if (safeElo >= 1751) level = 9;
  else if (safeElo >= 1531) level = 8;
  else if (safeElo >= 1351) level = 7;
  else if (safeElo >= 1201) level = 6;
  else if (safeElo >= 1051) level = 5;
  else if (safeElo >= 901) level = 4;
  else if (safeElo >= 751) level = 3;
  else if (safeElo >= 501) level = 2;

  const challengerActive = Boolean(
    isChallenger && level === 10 && (!challengerRank || challengerRank <= 1000)
  );

  let color = '#E4E4E7';
  let ringColor = '#A1A1AA';
  let challengerTier: FaceitLevelInfo['challengerTier'];
  let badgeAssetPath = FACEIT_LEVEL_ASSETS[level] ?? FACEIT_LEVEL_ASSETS[1];

  if (challengerActive) {
    if (challengerRank === 1) {
      challengerTier = 'gold';
      color = '#D9A441';
      ringColor = '#FDE047';
      badgeAssetPath = FACEIT_CHALLENGER_ASSETS.gold;
    } else if (challengerRank === 2) {
      challengerTier = 'silver';
      color = '#C7D0D5';
      ringColor = '#E2E8F0';
      badgeAssetPath = FACEIT_CHALLENGER_ASSETS.silver;
    } else if (challengerRank === 3) {
      challengerTier = 'bronze';
      color = '#BF7145';
      ringColor = '#E69A6B';
      badgeAssetPath = FACEIT_CHALLENGER_ASSETS.bronze;
    } else {
      challengerTier = 'top1000';
      color = '#E80128';
      ringColor = '#FF3B5C';
      badgeAssetPath = FACEIT_CHALLENGER_ASSETS.top1000;
    }
  } else if (level === 10) {
    color = '#EF4444';
    ringColor = '#F87171';
  } else if (level >= 8) {
    color = '#F97316';
    ringColor = '#FB923C';
  } else if (level >= 4) {
    color = '#FACC15';
    ringColor = '#FDE047';
  } else if (level >= 2) {
    color = '#22C55E';
    ringColor = '#4ADE80';
  }

  return {
    level,
    elo: safeElo,
    isChallenger: challengerActive,
    challengerRank,
    challengerTier,
    color,
    ringColor,
    badgeAssetPath,
  };
}

export interface ParsedIdentifier {
  valid: boolean;
  type: 'steamid64' | 'vanity' | 'faceit' | 'invalid';
  value: string;
  reason?: string;
}

export function parsePlayerIdentifier(rawInput: string): ParsedIdentifier {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length < 2) {
    return {
      valid: false,
      type: 'invalid',
      value: '',
      reason: 'Введите SteamID64, ссылку на профиль Steam или ник FACEIT.',
    };
  }

  if (/[\s<>"{}|\\^`]/.test(trimmed) || trimmed.includes('@@')) {
    return {
      valid: false,
      type: 'invalid',
      value: trimmed,
      reason: 'Некорректный формат ссылки или идентификатора игрока.',
    };
  }

  if (/^7656119\d{10}$/.test(trimmed)) {
    return { valid: true, type: 'steamid64', value: trimmed };
  }

  if (trimmed.includes('steamcommunity.com') || /^https?:\/\//i.test(trimmed)) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const url = new URL(normalizedUrl);
      if (!url.hostname.endsWith('steamcommunity.com') && !url.hostname.endsWith('faceit.com')) {
        return {
          valid: false,
          type: 'invalid',
          value: trimmed,
          reason: 'Поддерживаются только ссылки Steam (steamcommunity.com) и FACEIT.',
        };
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (url.hostname.endsWith('steamcommunity.com')) {
        if (parts[0] === 'profiles' && parts[1] && /^7656119\d{10}$/.test(parts[1])) {
          return { valid: true, type: 'steamid64', value: parts[1] };
        }
        if (parts[0] === 'id' && parts[1] && /^[a-zA-Z0-9_-]{2,64}$/.test(parts[1])) {
          return { valid: true, type: 'vanity', value: parts[1] };
        }
        return {
          valid: false,
          type: 'invalid',
          value: trimmed,
          reason: 'Ссылка Steam должна вести на /id/<ник> или /profiles/<SteamID64>.',
        };
      }
      if (url.hostname.endsWith('faceit.com')) {
        const playersIdx = parts.indexOf('players');
        const nick = playersIdx >= 0 ? parts[playersIdx + 1] : parts[parts.length - 1];
        if (nick && /^[a-zA-Z0-9_-]{2,40}$/.test(nick)) {
          return { valid: true, type: 'faceit', value: nick };
        }
      }
    } catch {
      return {
        valid: false,
        type: 'invalid',
        value: trimmed,
        reason: 'Не удалось распознать URL профиля.',
      };
    }
  }

  if (/^[a-zA-Z0-9_.-]{2,36}$/.test(trimmed)) {
    return { valid: true, type: 'faceit', value: trimmed };
  }

  return {
    valid: false,
    type: 'invalid',
    value: trimmed,
    reason: 'Недопустимые символы в никнейме или идентификаторе.',
  };
}

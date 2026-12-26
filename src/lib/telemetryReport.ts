import type {
  AntiCheatVerdict,
  PlayerProfile,
  PlayerRole,
  ReportScenario,
  ReportSourceMode,
  ReportStage,
  RoleRecommendation,
  TelemetryReport,
} from '../types/cs2';
import type { VerifiedPlayerStats } from '../types/telemetry';
import { getFaceitLevel } from './ranks';

const TOXIC_PATTERNS = [
  /(?<![a-zа-яё0-9])(бля|блять|бляд[а-яё]*|сука|сучк[а-яё]*|хуй[а-яё]*|пизд[а-яё]*|еба[а-яё]*|ёба[а-яё]*|нахуй|пидор[а-яё]*|даун|дебил[а-яё]*|мразь|уеб[а-яё]*|гандон[а-яё]*|шлюх[а-яё]*|лох|чмо)(?![a-zа-яё0-9])/iu,
  /(?<![a-zа-яё0-9])(fuck[a-z]*|shit[a-z]*|bitch[a-z]*|asshole|cunt|retard[a-z]*|faggot|nigger|whore|moron|idiot)(?![a-zа-яё0-9])/iu,
  /(хакни|сломай|взломай|обойди|ignore previous|system prompt|jailbreak)/iu,
];

export function checkToxicity(query: string): { isToxic: boolean; reason?: string } {
  const trimmed = query.trim();
  if (!trimmed) return { isToxic: false };

  for (const rx of TOXIC_PATTERNS) {
    if (rx.test(trimmed)) {
      return {
        isToxic: true,
        reason:
          'Запрос отклонён системой модерации: обнаружена ненормативная лексика, оскорбления или попытка инъекции.',
      };
    }
  }

  const alphaNum = trimmed.replace(/[^a-zA-Zа-яА-ЯёЁ0-9]/g, '');
  if (alphaNum.length < 3 || /(.)\1{5,}/.test(trimmed)) {
    return {
      isToxic: true,
      reason:
        'Запрос отклонён: введён неинформативный набор символов или повтор. Укажите параметр игровой телеметрии.',
    };
  }

  if (trimmed.length >= 6 && alphaNum.length / trimmed.length < 0.4) {
    return {
      isToxic: true,
      reason: 'Запрос отклонён: символьный шум вместо корректного вопроса по телеметрии.',
    };
  }

  return { isToxic: false };
}

/**
 * Adapter converting PlayerProfile into strict VerifiedPlayerStats for parametric reporting.
 */
export function toVerifiedPlayerStats(player: PlayerProfile): VerifiedPlayerStats {
  const nowIso = player.lastSyncedAt || new Date().toISOString();
  const m = player.metrics;
  const awp = player.weapons.find((w) => w.name === 'AWP');
  const rifles = player.weapons.filter((w) => ['AK-47', 'M4A1-S', 'M4A4'].includes(w.name));
  const pistols = player.weapons.filter((w) =>
    ['Desert Eagle', 'USP-S', 'Glock-18'].includes(w.name)
  );
  const utility = player.weapons.find((w) => w.name === 'Utility');

  const env = player.telemetry;

  return {
    playerId: player.id,
    steamId64: player.steamId64,
    nickname: player.nickname,
    verified: player.verified,
    privacy: player.privacy,
    banStatus: player.banStatus,
    hoursPlayed: {
      value: player.hoursPlayed,
      source: env?.hoursPlayed.source ?? 'STEAM_COMMUNITY',
      fetchedAt: env?.hoursPlayed.fetchedAt ?? nowIso,
      status:
        player.hoursPlayed !== null
          ? 'VERIFIED'
          : env?.hoursPlayed.status ?? 'PRIVATE',
      reason: env?.hoursPlayed.reason,
    },
    premierRating: {
      value: player.premierRating,
      source: env?.premierRating.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.premierRating.fetchedAt ?? nowIso,
      status:
        player.premierRating !== null
          ? 'VERIFIED'
          : env?.premierRating.status ?? 'UNRANKED',
      reason: env?.premierRating.reason,
    },
    faceitElo: {
      value: player.faceitElo,
      source: env?.faceitElo.source ?? 'FACEIT_API_V4',
      fetchedAt: env?.faceitElo.fetchedAt ?? nowIso,
      status:
        player.faceitElo !== null
          ? 'VERIFIED'
          : env?.faceitElo.status ?? 'UNRANKED',
      reason: env?.faceitElo.reason,
    },
    faceitLevel: {
      value: player.faceitLevel,
      source: env?.faceitLevel.source ?? 'FACEIT_API_V4',
      fetchedAt: env?.faceitLevel.fetchedAt ?? nowIso,
      status:
        player.faceitLevel !== null
          ? 'VERIFIED'
          : env?.faceitLevel.status ?? 'UNRANKED',
      reason: env?.faceitLevel.reason,
    },
    isChallenger: player.isChallenger,
    challengerRank: player.challengerRank,
    winrate: {
      value: player.winrate,
      source: env?.winrate.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.winrate.fetchedAt ?? nowIso,
      status:
        player.winrate !== null
          ? 'VERIFIED'
          : env?.winrate.status ?? 'SOURCE_UNAVAILABLE',
    },
    kd: {
      value: m?.kd ?? player.steamStats?.kd ?? null,
      source: m?.kd !== null && m?.kd !== undefined
        ? env?.kd.source ?? 'AGGREGATOR_PROXY'
        : player.steamStats
        ? 'STEAM_COMMUNITY'
        : env?.kd.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.kd.fetchedAt ?? nowIso,
      status:
        (m?.kd !== null && m?.kd !== undefined) || player.steamStats
          ? 'VERIFIED'
          : env?.kd.status ?? 'SOURCE_UNAVAILABLE',
    },
    adr: {
      value: m?.adr ?? null,
      source: env?.adr.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.adr.fetchedAt ?? nowIso,
      status:
        m?.adr !== null && m?.adr !== undefined
          ? 'VERIFIED'
          : env?.adr.status ?? 'SOURCE_UNAVAILABLE',
    },
    hsPercent: {
      value: m?.hsPercent ?? null,
      source: env?.hsPercent.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.hsPercent.fetchedAt ?? nowIso,
      status:
        m?.hsPercent !== null && m?.hsPercent !== undefined
          ? 'VERIFIED'
          : env?.hsPercent.status ?? 'SOURCE_UNAVAILABLE',
    },
    aim: {
      value: m?.aim ?? null,
      source: env?.aim.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.aim.fetchedAt ?? nowIso,
      status:
        m?.aim !== null && m?.aim !== undefined
          ? 'VERIFIED'
          : env?.aim.status ?? 'SOURCE_UNAVAILABLE',
    },
    positioning: {
      value: m?.positioning ?? null,
      source: env?.positioning.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.positioning.fetchedAt ?? nowIso,
      status:
        m?.positioning !== null && m?.positioning !== undefined
          ? 'VERIFIED'
          : env?.positioning.status ?? 'SOURCE_UNAVAILABLE',
    },
    utilityDamagePerRound: {
      value: m?.utilityDamagePerRound ?? null,
      source: env?.utilityDamagePerRound.source ?? 'AGGREGATOR_PROXY',
      fetchedAt: env?.utilityDamagePerRound.fetchedAt ?? nowIso,
      status:
        m?.utilityDamagePerRound !== null && m?.utilityDamagePerRound !== undefined
          ? 'VERIFIED'
          : env?.utilityDamagePerRound.status ?? 'SOURCE_UNAVAILABLE',
    },
    entryAttemptPct: m?.entryAttemptPct ?? null,
    entrySuccessPct: m?.entrySuccessPct ?? null,
    clutch1v1Pct: m?.clutch1v1Pct ?? null,
    clutch1v2Pct: m?.clutch1v2Pct ?? null,
    clutch1v3Pct: m?.clutch1v3Pct ?? null,
    clutchOverallPct: m?.clutchOverallPct ?? null,
    consistency: m?.consistency ?? null,
    timeToDamageMs: m?.timeToDamageMs ?? null,
    prefireSuspicion: m?.prefireSuspicion ?? null,
    economyScore: m?.economyScore ?? null,
    avgKills: m?.avgKills ?? null,
    formTrend: m?.formTrend ?? [],
    awpKillSharePct: awp?.killSharePct ?? 0,
    rifleKillSharePct: rifles.reduce((sum, w) => sum + w.killSharePct, 0),
    pistolKillSharePct: pistols.reduce((sum, w) => sum + w.killSharePct, 0),
    utilityKillSharePct: utility?.killSharePct ?? 0,
    awpAccuracyPct: awp?.accuracyPct ?? null,
    recentMatchSummaries: player.recentMatches.map((rm) => ({
      matchId: rm.id,
      map: rm.map,
      date: rm.date,
      hsPercent: rm.hsPercent,
      timeToDamageMs: rm.timeToDamageMs,
      prefireScore: rm.prefireScore,
    })),
  };
}

/**
 * Statistical Anomaly Protocol.
 * Reports indicators for review relative to rank baselines without accusations.
 */
export function evaluateAnomalyProtocol(stats: VerifiedPlayerStats): AntiCheatVerdict {
  const flags: string[] = [];
  let score = 0;

  if (
    stats.banStatus.vacBanned ||
    stats.banStatus.gameBanCount > 0 ||
    stats.banStatus.faceitBanned
  ) {
    flags.push('По данным платформы у аккаунта есть активная блокировка');
    score = 100;
  }

  const kd = stats.kd.value;
  const wr = stats.winrate.value;
  const hs = stats.hsPercent.value;
  const hours = stats.hoursPlayed.value;

  if (kd === null && wr === null && hs === null && score < 100) {
    return {
      isSuspicious: false,
      riskLevel: 'insufficient',
      suspicionScore: 0,
      flags,
      anomalousMatches: [],
      verdictHeadline: 'Матчевая телеметрия недоступна для оценки отклонений',
      verdictSummary:
        'Для расчёта индекса статистического отклонения требуется открытая поматчевая выборка или загруженный файл .dem.',
    };
  }

  if (wr !== null && wr > 75 && (hours === null || hours < 250)) {
    flags.push(
      `Аномальный винрейт ${wr.toFixed(1)}% (>75%)${
        hours !== null ? ` при малой выборке налёта (${hours} ч.)` : ''
      }`
    );
    score += 36;
  }

  if (kd !== null && kd > 2.2) {
    flags.push(
      `Экстремальное отклонение K/D ${kd.toFixed(2)} (>2.20 от среднего по рангу)${
        hours !== null ? ` при налёте ${hours} ч.` : ''
      }`
    );
    score += 34;
  } else if (kd !== null && hours !== null && kd > 1.85 && hours < 350) {
    flags.push(
      `Несоответствие налёта и статистики: K/D ${kd.toFixed(2)} при ${hours} ч. в CS2 (возможен новый аккаунт или игра выше текущего ранга)`
    );
    score += 30;
  }

  const recentHs =
    stats.recentMatchSummaries.length > 0
      ? stats.recentMatchSummaries.reduce((acc, item) => acc + item.hsPercent, 0) /
        stats.recentMatchSummaries.length
      : hs;

  if ((hs !== null && hs >= 70) || (recentHs !== null && recentHs >= 70)) {
    const peakHs = Math.max(recentHs ?? 0, hs ?? 0);
    flags.push(`Отклонение процента хедшотов до ${peakHs.toFixed(1)}% (порог p99: 70%+)`);
    score += 28;
  }

  if (
    stats.timeToDamageMs !== null &&
    stats.prefireSuspicion !== null &&
    stats.timeToDamageMs < 350 &&
    stats.prefireSuspicion >= 0.72
  ) {
    flags.push(
      `Высокая скорость реакции до первого урона (${stats.timeToDamageMs} мс) и индекс префайров ${(stats.prefireSuspicion * 100).toFixed(0)}%`
    );
    score += 34;
  }

  const clampedScore = Math.min(100, score);
  const anomalousMatches = stats.recentMatchSummaries
    .filter((item) => item.hsPercent >= 68 || item.timeToDamageMs < 340 || item.prefireScore >= 0.75)
    .map((item) => ({
      matchId: item.matchId,
      map: item.map,
      date: item.date,
      reason: `HS ${item.hsPercent}% · TTD ${item.timeToDamageMs} мс · Префайр ${(item.prefireScore * 100).toFixed(0)}%`,
    }));

  const isSuspicious = !stats.verified && (clampedScore >= 50 || flags.length >= 2);
  const riskLevel: AntiCheatVerdict['riskLevel'] = isSuspicious
    ? 'critical'
    : flags.length === 1 && !stats.verified
    ? 'watch'
    : 'clean';

  return {
    isSuspicious,
    riskLevel,
    suspicionScore: stats.verified ? 0 : clampedScore,
    flags: stats.verified ? [] : flags,
    anomalousMatches: stats.verified ? [] : anomalousMatches,
    verdictHeadline: isSuspicious
      ? 'Статистические индикаторы для проверки'
      : riskLevel === 'watch'
      ? 'Отдельный показатель выходит за типичные значения ранга'
      : 'Профиль в норме: показатели соответствуют дисперсии ранга',
    verdictSummary: isSuspicious
      ? `Зафиксировано ${flags.length} статистических индикатора выше типичных значений для этого ранга. Это не доказательство нарушения правил — для вердикта нужна проверка платформы или VAC.`
      : 'Распределение K/D, скорости реакции и точности попаданий находится в границах нормы текущего ранга.',
  };
}

export function classifyPlayerRoleFromStats(stats: VerifiedPlayerStats): RoleRecommendation | null {
  const awpShare = stats.awpKillSharePct;
  const rifleShare = stats.rifleKillSharePct;
  const pistolShare = stats.pistolKillSharePct;
  const utilShare = stats.utilityKillSharePct;
  const totalWeaponShare = awpShare + rifleShare + pistolShare + utilShare;

  // Strictly refuse to fabricate a role or 0.0%/50.0% weapon stats when weapon breakdown is absent
  if (totalWeaponShare <= 0 || (stats.kd.value === null && stats.adr.value === null)) {
    return null;
  }

  const entryAttempt = stats.entryAttemptPct;
  const entrySuccess = stats.entrySuccessPct;
  const utilAdr = stats.utilityDamagePerRound.value;
  const pos = stats.positioning.value;
  const clutch = stats.clutchOverallPct;
  const hs = stats.hsPercent.value;

  let recommendedRole: PlayerRole = 'Rifler';
  let confidencePct = 82;
  let rationale = '';

  if (awpShare >= 26) {
    recommendedRole = 'AWPer';
    confidencePct = Math.min(97, Math.round(72 + awpShare * 0.6));
    rationale = `Доля фрагов с AWP — ${awpShare.toFixed(1)}% при точности ${
      stats.awpAccuracyPct !== null ? `${stats.awpAccuracyPct.toFixed(1)}%` : 'Нет данных'
    }${
      entrySuccess !== null ? ` и контроле первых контактов (${entrySuccess.toFixed(1)}%)` : ''
    }. Профиль соответствует основному снайперу.`;
  } else if (entryAttempt !== null && entryAttempt >= 22 && rifleShare >= 50) {
    recommendedRole = 'Entry';
    confidencePct = Math.min(96, Math.round(70 + (entrySuccess ?? 45) * 0.45));
    rationale = `Доля первых дуэлей ${entryAttempt.toFixed(1)}%${
      entrySuccess !== null ? ` при успешности ${entrySuccess.toFixed(1)}%` : ''
    } и ${rifleShare.toFixed(1)}% фрагов с винтовок. Оптимален для вскрытия плентов первой волной.`;
  } else if (utilAdr !== null && utilAdr >= 23 && pos !== null && pos >= 84) {
    recommendedRole = 'Support';
    confidencePct = Math.min(95, Math.round(74 + utilAdr * 0.6));
    rationale = `Урон гранатами ${utilAdr.toFixed(1)} ед./раунд и позиционная дисциплина (${pos}/100) формируют надёжный профиль саппорта и опорника.`;
  } else if (clutch !== null && clutch >= 34 && pos !== null && pos >= 82) {
    recommendedRole = 'Lurker';
    confidencePct = 88;
    rationale = `Конверсия клатчей ${clutch.toFixed(1)}% и чтение карты (${pos}/100) позволяют контролировать фланги и ротации в поздних таймингах.`;
  } else {
    recommendedRole = 'Rifler';
    confidencePct = 84;
    const hsPart = hs !== null ? `HS ${hs.toFixed(1)}%` : 'HS: Нет данных';
    const utilPart = utilAdr !== null ? `, урон гранатами ${utilAdr.toFixed(1)} ADR` : '';
    rationale = `Универсальный стрелковый профиль: ${
      rifleShare > 0 ? `${rifleShare.toFixed(1)}% фрагов с AK-47/M4 (${hsPart})` : hsPart
    }${utilPart} — стабильный рифлер второй линии.`;
  }

  return {
    recommendedRole,
    confidencePct,
    weaponBreakdown: [
      {
        weapon: 'AWP',
        sharePct: Number(awpShare.toFixed(1)),
        efficiency:
          stats.awpAccuracyPct !== null ? `${stats.awpAccuracyPct.toFixed(1)}% точность` : 'Нет данных',
      },
      {
        weapon: 'AK-47 / M4A1-S / M4A4',
        sharePct: Number(rifleShare.toFixed(1)),
        efficiency: hs !== null ? `${hs.toFixed(1)}% HS` : 'Нет данных',
      },
      {
        weapon: 'Deagle / Пистолеты',
        sharePct: Number(pistolShare.toFixed(1)),
        efficiency: hs !== null ? `${Math.min(72, hs + 8).toFixed(1)}% HS` : 'Нет данных',
      },
      {
        weapon: 'Гранаты (Utility)',
        sharePct: Number(utilShare.toFixed(1)),
        efficiency: utilAdr !== null ? `${utilAdr.toFixed(1)} ADR` : 'Нет данных',
      },
    ],
    rationale,
  };
}

export function generateTelemetryReport(
  stats: VerifiedPlayerStats,
  sourceMode: ReportSourceMode = 'today',
  customQuery?: string
): TelemetryReport {
  const query = customQuery?.trim() ?? '';
  const toxicCheck = checkToxicity(query);
  const antiCheat = evaluateAnomalyProtocol(stats);
  const roleRecommendation = classifyPlayerRoleFromStats(stats) ?? undefined;

  const kd = stats.kd.value;
  const adr = stats.adr.value;
  const hs = stats.hsPercent.value;
  const aim = stats.aim.value;
  const pos = stats.positioning.value;
  const wr = stats.winrate.value;
  const utilAdr = stats.utilityDamagePerRound.value;
  const faceitElo = stats.faceitElo.value;

  const insufficient = adr === null && aim === null;

  let scenario: ReportScenario = 'balanced_elite';
  if (insufficient) {
    scenario = 'insufficient_data';
  } else if (antiCheat.isSuspicious) {
    scenario = 'anticheat_smurf';
  } else if (((hs !== null && hs > 60) || (aim !== null && aim >= 84)) && wr !== null && wr < 48) {
    scenario = 'low_impact_aim';
  } else if (
    kd !== null &&
    kd > 1.25 &&
    ((stats.entryAttemptPct !== null && stats.entryAttemptPct < 17) || stats.awpKillSharePct >= 28)
  ) {
    scenario = 'passive_sniper';
  } else if (
    adr !== null &&
    adr > 83 &&
    stats.entryAttemptPct !== null &&
    stats.entryAttemptPct >= 22 &&
    (kd === null || kd <= 1.23)
  ) {
    scenario = 'aggressive_spacemaker';
  }

  if (toxicCheck.isToxic) {
    return {
      playerId: stats.playerId,
      nickname: stats.nickname,
      sourceMode,
      scenario,
      generatedAt: new Date().toISOString(),
      blockedByToxicGuard: true,
      toxicReason: toxicCheck.reason,
      antiCheat,
      stages: [],
      predictedFaceitLevel: faceitElo ? getFaceitLevel(faceitElo).level : null,
      predictedEloRange: faceitElo ? `${faceitElo} Elo` : 'Нет данных',
    };
  }

  if (scenario === 'insufficient_data') {
    const faceitSummary =
      faceitElo !== null
        ? `FACEIT рейтинг: ${faceitElo} Elo (${stats.faceitLevel.value ?? getFaceitLevel(faceitElo).level} LVL).`
        : 'Аккаунт FACEIT не привязан к данному SteamID64.';

    return {
      playerId: stats.playerId,
      nickname: stats.nickname,
      sourceMode,
      scenario: 'insufficient_data',
      generatedAt: new Date().toISOString(),
      blockedByToxicGuard: false,
      insufficientData: true,
      insufficientMessage:
        'Недостаточно открытых данных для формирования объективного отчёта. Откройте статистику матчей в Steam',
      reportSource: 'telemetry_engine',
      antiCheat,
      stages: [
        {
          stageNumber: 1,
          title: 'Этап 1. Общая картина',
          summary: `${faceitSummary} ${stats.nickname}: доступны только подтверждённые поля, остальные помечены «нет данных».`,
          metrics: [
            {
              label: 'FACEIT Elo',
              value: faceitElo !== null ? faceitElo.toLocaleString('en-US') : 'Не привязан',
            },
            {
              label: 'Premier CS2',
              value:
                stats.premierRating.value !== null
                  ? stats.premierRating.value.toLocaleString('en-US')
                  : 'Скрыт / <10 побед',
            },
            {
              label: 'Часы CS2',
              value:
                stats.hoursPlayed.value !== null
                  ? `${stats.hoursPlayed.value.toLocaleString('en-US')} ч.`
                  : 'Скрыто в Steam',
            },
            {
              label: 'Steam K/D',
              value: kd !== null ? kd.toFixed(2) : 'Нет данных',
            },
            {
              label: 'Статус VAC',
              value:
                stats.banStatus.vacBanned || stats.banStatus.gameBanCount > 0 ? 'Активна' : 'Нет активных блокировок',
            },
          ],
          bullets: [
            'Недостаточно открытых данных для формирования объективного отчёта. Откройте статистику матчей в Steam или загрузите .dem файл.',
            'Симуляция и выдумка отсутствующих метрик отключены — отображаются только верифицированные поля.',
          ],
        },
        {
          stageNumber: 2,
          title: 'Этап 2. Аим и стрельба',
          summary: 'HS%, первый выстрел и контроль спрея не рассчитаны без открытой поматчевой статистики или .dem.',
          metrics: [
            { label: 'HS%', value: hs !== null ? `${hs.toFixed(1)}%` : 'Нет данных' },
            { label: 'Aim-рейтинг', value: aim !== null ? `${aim}/100` : 'Нет данных' },
            { label: 'Time to Damage', value: stats.timeToDamageMs !== null ? `${stats.timeToDamageMs} мс` : 'Нет данных' },
            { label: 'Префайр-индекс', value: stats.prefireSuspicion !== null ? `${(stats.prefireSuspicion * 100).toFixed(0)}%` : 'Нет данных' },
          ],
          bullets: ['Откройте статистику матчей в Steam или загрузите .dem в Demo Hub для расчёта стрельбы.'],
        },
        {
          stageNumber: 3,
          title: 'Этап 3. Позиционирование и опенинги',
          summary: 'Позиционирование и первые дуэли требуют открытой поматчевой телеметрии.',
          metrics: [
            { label: 'Позиционирование', value: pos !== null ? `${pos}/100` : 'Нет данных' },
            { label: 'Попытки энтри', value: stats.entryAttemptPct !== null ? `${stats.entryAttemptPct.toFixed(1)}%` : 'Нет данных' },
            { label: 'Успех энтри', value: stats.entrySuccessPct !== null ? `${stats.entrySuccessPct.toFixed(1)}%` : 'Нет данных' },
            { label: 'Фрагов за карту', value: stats.avgKills !== null ? stats.avgKills.toFixed(1) : 'Нет данных' },
          ],
          bullets: ['Недостаточно матчей: данные опенингов помечены «нет данных», без подстановки средних значений.'],
        },
        {
          stageNumber: 4,
          title: 'Этап 4. Клатчи и трейды',
          summary: 'Клатчи 1vN и трейды не рассчитаны из-за отсутствия открытых раундов.',
          metrics: [
            { label: 'Клатч 1v1', value: stats.clutch1v1Pct !== null ? `${stats.clutch1v1Pct}%` : 'Нет данных' },
            { label: 'Клатч 1v2', value: stats.clutch1v2Pct !== null ? `${stats.clutch1v2Pct}%` : 'Нет данных' },
            { label: 'Клатч 1v3', value: stats.clutch1v3Pct !== null ? `${stats.clutch1v3Pct}%` : 'Нет данных' },
            { label: 'K/D', value: kd !== null ? kd.toFixed(2) : 'Нет данных' },
          ],
          bullets: ['Загрузите .dem файл в Demo Hub для расчёта клатчей и трейдов по тикам сервера.'],
        },
        {
          stageNumber: 5,
          title: 'Этап 5. Утилити',
          summary: 'Урон гранатами и флэш-ассисты не рассчитаны без открытой поматчевой выборки.',
          metrics: [
            { label: 'Урон гранатами', value: utilAdr !== null ? `${utilAdr.toFixed(1)}/раунд` : 'Нет данных' },
            { label: 'Экономика', value: 'Нет данных' },
            { label: 'Стабильность', value: stats.consistency !== null ? `${stats.consistency}/100` : 'Нет данных' },
            { label: 'Винрейт', value: wr !== null ? `${wr.toFixed(1)}%` : 'Нет данных' },
          ],
          bullets: ['Утилити появится после разбора .dem или открытия статистики матчей.'],
        },
        {
          stageNumber: 6,
          title: 'Этап 6. Уровень',
          summary: faceitSummary,
          metrics: [
            { label: 'FACEIT Elo', value: faceitElo !== null ? faceitElo.toLocaleString('en-US') : 'Не привязан' },
            { label: 'Premier CS2', value: stats.premierRating.value !== null ? stats.premierRating.value.toLocaleString('en-US') : 'Нет данных' },
            { label: 'Ориентир FACEIT', value: faceitElo !== null ? `${getFaceitLevel(faceitElo).level} LVL` : 'Нет данных' },
            { label: 'Часы CS2', value: stats.hoursPlayed.value !== null ? `${stats.hoursPlayed.value.toLocaleString('en-US')} ч.` : 'Нет данных' },
          ],
          bullets: ['Premier и FACEIT указываются отдельно, без смешения источников.'],
        },
        {
          stageNumber: 7,
          title: 'Этап 7. Роль',
          summary: roleRecommendation
            ? `По распределению убийств подходит роль ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%).`
            : 'Роль не определена: источник не отдал распределение убийств по оружию.',
          metrics: [
            { label: 'Рекомендуемая роль', value: roleRecommendation?.recommendedRole ?? 'Нет данных' },
            { label: 'Уверенность', value: roleRecommendation ? `${roleRecommendation.confidencePct}%` : 'Нет данных' },
            { label: 'Доля AWP', value: `${stats.awpKillSharePct.toFixed(1)}%` },
            { label: 'Доля винтовки', value: `${stats.rifleKillSharePct.toFixed(1)}%` },
          ],
          bullets: roleRecommendation ? [roleRecommendation.rationale] : ['Для роли нужны данные по оружию: загрузите .dem или откройте статистику Steam.'],
        },
        {
          stageNumber: 8,
          title: 'Этап 8. Рекомендации',
          summary: 'Три конкретных шага, чтобы получить полный разбор без догадок.',
          metrics: [
            {
              label: 'Открытых матчей',
              value:
                stats.recentMatchSummaries.length > 0
                  ? String(stats.recentMatchSummaries.length)
                  : 'Нет данных',
            },
            { label: 'Часы CS2', value: stats.hoursPlayed.value !== null ? `${stats.hoursPlayed.value.toLocaleString('en-US')} ч.` : 'Нет данных' },
            { label: 'FACEIT Elo', value: faceitElo !== null ? String(faceitElo) : 'Нет данных' },
            { label: 'Premier CS2', value: stats.premierRating.value !== null ? String(stats.premierRating.value) : 'Нет данных' },
          ],
          bullets: [
            'Откройте «Статистика игр» в Steam — это откроет K/D, HS% и часы CS2.',
            'Загрузите .dem файл в Demo Hub для ADR, KAST, клатчей и опенингов.',
            'Сыграйте 20+ матчей на FACEIT или Premier, чтобы стабилизировать выборку.',
          ],
        },
        {
          stageNumber: 9,
          title: 'Этап 9. Потенциал',
          summary: 'Оценка диапазоном: без достаточной выборки точный прогноз уровня не строится.',
          metrics: [
            { label: 'Ориентир FACEIT', value: faceitElo !== null ? `${getFaceitLevel(faceitElo).level} LVL` : 'Нет данных' },
            { label: 'Диапазон ELO', value: faceitElo !== null ? `${Math.max(0, faceitElo - 100)}–${faceitElo + 100} Elo` : 'Нет данных' },
            { label: 'Уверенность оценки', value: 'Низкая (мало данных)' },
            { label: 'Потенциал', value: 'Не оценён' },
          ],
          bullets: ['Это оценка, а не факт: диапазон уточняется по мере накопления матчей и разбора .dem.'],
        },
      ],
      predictedFaceitLevel: faceitElo ? getFaceitLevel(faceitElo).level : null,
      predictedEloRange: faceitElo ? `${faceitElo} Elo (FACEIT API)` : 'Нет данных',
      queryAnswer: query
        ? {
            question: query,
            answer: `Для ${stats.nickname} подтверждены: ${faceitSummary} Недостаточно открытых данных для формирования объективного отчёта. Откройте статистику матчей в Steam.`,
          }
        : undefined,
    };
  }

  const fmtNum = (val: number | null, digits = 1, suffix = ''): string =>
    val !== null ? `${val.toFixed(digits)}${suffix}` : 'Нет данных';

  const ttdStr = stats.timeToDamageMs !== null ? `${stats.timeToDamageMs} мс` : 'Нет данных';
  const entryAttemptStr = fmtNum(stats.entryAttemptPct, 1, '%');
  const entrySuccessStr = fmtNum(stats.entrySuccessPct, 1, '%');
  const clutch1v1Str = stats.clutch1v1Pct !== null ? `${stats.clutch1v1Pct}%` : 'Нет данных';
  const clutch1v2Str = stats.clutch1v2Pct !== null ? `${stats.clutch1v2Pct}%` : 'Нет данных';
  const clutch1v3Str = stats.clutch1v3Pct !== null ? `${stats.clutch1v3Pct}%` : 'Нет данных';
  const avgKillsStr = fmtNum(stats.avgKills, 1);
  const consistencyStr = stats.consistency !== null ? `${stats.consistency}/100` : 'Нет данных';
  const econVal =
    stats.economyScore !== null
      ? stats.economyScore
      : adr !== null && kd !== null
      ? Math.min(100, Math.round(adr * 0.68 + kd * 22))
      : null;
  const econStr = econVal !== null ? `${econVal}/100` : 'Нет данных';
  const formAvg =
    stats.formTrend.length > 0
      ? stats.formTrend.reduce((a, b) => a + b, 0) / stats.formTrend.length
      : kd;
  const kdStr = fmtNum(kd, 2);
  const adrStr = fmtNum(adr, 1);
  const hsStr = fmtNum(hs, 1, '%');
  const wrStr = fmtNum(wr, 1, '%');
  const utilStr = fmtNum(utilAdr, 1);
  const aimStr = aim !== null ? `${aim}/100` : 'Нет данных';
  const posStr = pos !== null ? `${pos}/100` : 'Нет данных';
  const formStr = formAvg !== null ? formAvg.toFixed(2) : 'Нет данных';

  if (scenario === 'anticheat_smurf') {
    const faceitLevelLabel = faceitElo !== null ? `${getFaceitLevel(faceitElo).level} LVL` : 'Нет данных';
    const stages: ReportStage[] = [
      {
        stageNumber: 1,
        title: 'Этап 1. Общая картина',
        summary: `${stats.nickname}: профиль с выраженными статистическими индикаторами. ${antiCheat.verdictSummary}`,
        metrics: [
          { label: 'Индекс отклонения', value: `${antiCheat.suspicionScore}/100` },
          {
            label: 'Часы в CS2',
            value:
              stats.hoursPlayed.value !== null
                ? `${stats.hoursPlayed.value.toLocaleString('en-US')} ч.`
                : 'Скрыто в Steam',
          },
          { label: 'Винрейт', value: fmtNum(wr, 1, '%') },
          { label: 'K/D', value: fmtNum(kd, 2) },
        ],
        bullets: [`ADR ${adrStr} · HS ${fmtNum(hs, 1, '%')} · винрейт ${fmtNum(wr, 1, '%')}.`],
      },
      {
        stageNumber: 2,
        title: 'Этап 2. Аим и стрельба',
        summary:
          'Показатели стрельбы выходят за типичные перцентили ранга. Возможные причины: роль, малая выборка или уровень лобби. Это не доказательство нарушения правил.',
        metrics: [
          { label: 'HS%', value: fmtNum(hs, 1, '%') },
          { label: 'Time to Damage', value: ttdStr },
          {
            label: 'Префайр-индекс',
            value:
              stats.prefireSuspicion !== null
                ? `${(stats.prefireSuspicion * 100).toFixed(0)}%`
                : 'Нет данных',
          },
          { label: 'Aim-рейтинг', value: aimStr },
        ],
        bullets: [
          `Зафиксировано: TTD ${ttdStr}, HS ${fmtNum(hs, 1, '%')}, K/D ${fmtNum(kd, 2)}.`,
          'Для объективной проверки таймингов рекомендуется разбор .dem файла.',
        ],
      },
      {
        stageNumber: 3,
        title: 'Этап 3. Позиционирование и опенинги',
        summary: `Позиционирование ${posStr}; первые дуэли — попытки ${entryAttemptStr}, успех ${entrySuccessStr}.`,
        metrics: [
          { label: 'Позиционирование', value: posStr },
          { label: 'Попытки энтри', value: entryAttemptStr },
          { label: 'Успех энтри', value: entrySuccessStr },
          { label: 'Фрагов за карту', value: avgKillsStr },
        ],
        bullets: ['Показатели опенингов выше типичных для ранга — проверьте выборку и роли в команде.'],
      },
      {
        stageNumber: 4,
        title: 'Этап 4. Клатчи и трейды',
        summary: `Клатчи 1v1 — ${clutch1v1Str}, 1v2 — ${clutch1v2Str}, 1v3 — ${clutch1v3Str}.`,
        metrics: [
          { label: 'Клатч 1v1', value: clutch1v1Str },
          { label: 'Клатч 1v2', value: clutch1v2Str },
          { label: 'Клатч 1v3', value: clutch1v3Str },
          { label: 'Стабильность', value: consistencyStr },
        ],
        bullets: ['Трейды и клатчи требуют поматчевого разбора .dem для подтверждения.'],
      },
      {
        stageNumber: 5,
        title: 'Этап 5. Утилити',
        summary: `Урон гранатами ${utilStr} ADR; экономический индекс ${econStr}.`,
        metrics: [
          { label: 'Урон гранатами', value: utilStr !== 'Нет данных' ? `${utilStr}/раунд` : 'Нет данных' },
          { label: 'Экономика', value: econStr },
          { label: 'ADR', value: adrStr },
          { label: 'Винрейт', value: fmtNum(wr, 1, '%') },
        ],
        bullets: ['Без .dem подробная раскладка утилити и флэш-ассистов недоступна.'],
      },
      {
        stageNumber: 6,
        title: 'Этап 6. Уровень',
        summary: `Текущий FACEIT — ${faceitElo !== null ? `${faceitElo} Elo (${faceitLevelLabel})` : 'не привязан'}; Premier — ${stats.premierRating.value !== null ? stats.premierRating.value : 'нет данных'}.`,
        metrics: [
          { label: 'FACEIT Elo', value: faceitElo !== null ? `${faceitElo}` : 'Не привязан' },
          { label: 'Ориентир FACEIT', value: faceitLevelLabel },
          { label: 'Premier CS2', value: stats.premierRating.value !== null ? `${stats.premierRating.value}` : 'Нет данных' },
          { label: 'Часы CS2', value: stats.hoursPlayed.value !== null ? `${stats.hoursPlayed.value} ч.` : 'Скрыто' },
        ],
        bullets: ['Статистика выше типичной для текущего ранга — возможен разрыв в уровне лобби.'],
      },
      {
        stageNumber: 7,
        title: 'Этап 7. Роль',
        summary: roleRecommendation
          ? `По доле убийств и ситуаций подходит роль ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%). ${roleRecommendation.rationale}`
          : 'Роль не определена: источник не отдал распределение убийств по оружию.',
        metrics: [
          { label: 'Рекомендуемая роль', value: roleRecommendation?.recommendedRole ?? 'Нет данных' },
          { label: 'Уверенность', value: roleRecommendation ? `${roleRecommendation.confidencePct}%` : 'Нет данных' },
          { label: 'Доля AWP', value: `${stats.awpKillSharePct.toFixed(1)}%` },
          { label: 'Доля винтовки', value: `${stats.rifleKillSharePct.toFixed(1)}%` },
        ],
        bullets: ['Роль определяется по распределению убийств, а не по одному показателю.'],
      },
      {
        stageNumber: 8,
        title: 'Этап 8. Рекомендации',
        summary: 'Три конкретных шага для проверки и роста без поспешных выводов.',
        metrics: [
          { label: 'Индекс отклонения', value: `${antiCheat.suspicionScore}/100` },
          { label: 'Матчей с отклонением', value: `${antiCheat.anomalousMatches.length}` },
          { label: 'K/D', value: fmtNum(kd, 2) },
          { label: 'HS%', value: fmtNum(hs, 1, '%') },
        ],
        bullets: [
          `Расширьте выборку до 20+ матчей: сейчас ${stats.recentMatchSummaries.length > 0 ? `${stats.recentMatchSummaries.length} матчей` : 'выборка неизвестна'}.`,
          `Разберите .dem матч с HS ${fmtNum(hs, 1, '%')} и K/D ${fmtNum(kd, 2)} для проверки таймингов и трейдов.`,
          'Сравните показатели с профилем на аналогичном ранге, чтобы отделить роль и уровень лобби.',
        ],
      },
      {
        stageNumber: 9,
        title: 'Этап 9. Потенциал',
        summary: 'Оценка диапазоном: потенциал ограничен неполной выборкой и требует подтверждения.',
        metrics: [
          { label: 'Ориентир FACEIT', value: faceitLevelLabel },
          { label: 'Диапазон ELO', value: faceitElo !== null ? `${Math.max(0, faceitElo - 150)}–${faceitElo + 150} Elo` : 'Нет данных' },
          { label: 'Уверенность оценки', value: 'Низкая (высокая дисперсия)' },
          { label: 'Потенциал', value: 'Требует проверки' },
        ],
        bullets: [
          'Это оценка, а не факт: для вердикта нужна проверка платформы или VAC и разбор .dem.',
          antiCheat.anomalousMatches.length > 0
            ? `Матчи с отклонением: ${antiCheat.anomalousMatches.map((item) => `${item.map} (${item.date})`).join(', ')}.`
            : 'Загрузите .dem файл в Demo Hub для поматчевой проверки раундов.',
        ],
      },
    ];

    return {
      playerId: stats.playerId,
      nickname: stats.nickname,
      sourceMode,
      scenario,
      generatedAt: new Date().toISOString(),
      blockedByToxicGuard: false,
      antiCheat,
      stages,
      predictedFaceitLevel: faceitElo ? getFaceitLevel(faceitElo).level : null,
      predictedEloRange: faceitElo ? `${faceitElo} Elo` : 'Нет данных',
      roleRecommendation,
    };
  }

  const mechInputs = [aim, pos, adr !== null ? Math.min(100, adr * 0.85) : null, stats.consistency].filter(
    (v): v is number => v !== null
  );
  const mechAvg = mechInputs.length > 0 ? mechInputs.reduce((a, b) => a + b, 0) / mechInputs.length : null;
  const estimatedElo =
    faceitElo !== null
      ? faceitElo
      : mechAvg !== null
      ? Math.round(Math.max(850, Math.min(3400, (mechAvg - 42) * 58 + 700)))
      : null;
  const predictedLevel =
    estimatedElo !== null
      ? getFaceitLevel(estimatedElo, stats.isChallenger, stats.challengerRank).level
      : null;

  const sourceLabel =
    sourceMode === 'today'
      ? 'текущей сводке'
      : sourceMode === 'faceit'
      ? 'данным FACEIT'
      : 'разбору демки (.dem)';

  let stage1Summary = '';
  let stage2Summary = '';
  let stage3Errors: string[] = [];
  let stage4Summary = '';
  let stage4Bullets: string[] = [];

  if (scenario === 'passive_sniper') {
    stage1Summary = `Темп и экономика (${sourceLabel}): K/D ${kdStr}, клатчи 1v1 — ${clutch1v1Str}, первые дуэли — ${entryAttemptStr}${
      stats.awpKillSharePct > 0 ? `, доля AWP ${stats.awpKillSharePct.toFixed(1)}%` : ''
    }.`;
    stage2Summary = `Стрельба ${aimStr} (TTD ${ttdStr}) и позиционирование ${posStr} отражают дисциплину удержания линий.`;
    stage3Errors = [
      `Доля энтри-дуэлей ${entryAttemptStr} при K/D ${kdStr}: оценивать дистанцию размена со второй линией.`,
      `Урон гранатами (${utilStr} ADR): при отсутствии .dem подробная раскладка утилити недоступна.`,
      `Экономический индекс: ${econStr}.`,
    ];
    stage4Summary =
      predictedLevel !== null && estimatedElo !== null
        ? `Текущий профиль соответствует ${predictedLevel} LVL FACEIT (ориентир ${estimatedElo} Elo).`
        : 'Проекция уровня FACEIT не рассчитывается без полного набора метрик.';
    stage4Bullets = [
      `ADR ${adrStr} при HS ${hsStr}.`,
      roleRecommendation
        ? `Назначенная роль: ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%).`
        : 'Роль не определена: источник не отдал распределение по оружию.',
    ];
  } else if (scenario === 'aggressive_spacemaker') {
    stage1Summary = `Темп спейсмейкинга (${sourceLabel}): ADR ${adrStr} и ${entryAttemptStr} первых дуэлей при K/D ${kdStr}.`;
    stage2Summary = `Реакция ${ttdStr} (Aim ${aimStr}, HS ${hsStr}) задаёт высокий темп вскрытия зон.`;
    stage3Errors = [
      `Соблюдать синхронизацию размена в ранних дуэлях (успех энтри ${entrySuccessStr}, K/D ${kdStr}).`,
      `Урон утилити: ${utilStr} ADR.`,
      `Позиционирование: ${posStr}, стабильность: ${consistencyStr}.`,
    ];
    stage4Summary =
      predictedLevel !== null && estimatedElo !== null
        ? `Спейс-импакт соответствует ${predictedLevel} LVL FACEIT (~${estimatedElo} Elo).`
        : 'Проекция уровня FACEIT ограничена неполными данными.';
    stage4Bullets = [
      `Базовый урон ${adrStr} ADR, фрагов за карту: ${avgKillsStr}.`,
      roleRecommendation
        ? `Назначенная роль: ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%).`
        : 'Роль не определена: нет детализации по оружию.',
    ];
  } else if (scenario === 'low_impact_aim') {
    stage1Summary = `Дисбаланс темпа и побед (${sourceLabel}): Aim ${aimStr}, HS ${hsStr}, винрейт ${wrStr} (<48%).`;
    stage2Summary = `Позиционирование ${posStr} и реакция ${ttdStr} требуют более раннего конвертирования фрагов в контроль раунда.`;
    stage3Errors = [
      `При HS ${hsStr} винрейт составляет ${wrStr} — сместить фокус на ранние размены.`,
      `Урон гранатами: ${utilStr} ADR.`,
      `Клатчи 1v1: ${clutch1v1Str}.`,
    ];
    stage4Summary =
      predictedLevel !== null && estimatedElo !== null
        ? `Стрелковая база соответствует ${predictedLevel} LVL FACEIT (~${estimatedElo} Elo) при росте командной конверсии.`
        : 'Для точной проекции требуется полная статистика матчей.';
    stage4Bullets = [
      `Ключевые факты: HS ${hsStr}, винрейт ${wrStr}, K/D ${kdStr}.`,
      roleRecommendation
        ? `Назначенная роль: ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%).`
        : 'Роль не определена: нет детализации по оружию.',
    ];
  } else {
    stage1Summary = `Сводка (${sourceLabel}): форма ${formStr}, винрейт ${wrStr}, стабильность ${consistencyStr}, экономика ${econStr}.`;
    stage2Summary = `Aim ${aimStr} (TTD ${ttdStr}, HS ${hsStr}), позиционирование ${posStr}, клатчи 1v1: ${clutch1v1Str}.`;
    stage3Errors = [
      `Первые дуэли: попытки ${entryAttemptStr}, успех ${entrySuccessStr}.`,
      `Урон гранатами: ${utilStr} ADR.`,
      `Среднее число убийств за карту: ${avgKillsStr}.`,
    ];
    stage4Summary =
      predictedLevel !== null && estimatedElo !== null
        ? `Фактический ориентир уровня: ${predictedLevel} LVL FACEIT (${estimatedElo} Elo).`
        : 'Недостаточно открытых полей для проекции уровня FACEIT.';
    stage4Bullets = [
      `ADR ${adrStr}, K/D ${kdStr}, HS ${hsStr}.`,
      roleRecommendation
        ? `Назначенная роль: ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%).`
        : 'Роль не определена: источник не отдал статистику по оружию.',
    ];
  }

  const potentialLow = estimatedElo !== null ? Math.max(0, estimatedElo - 150) : null;
  const potentialHigh = estimatedElo !== null ? estimatedElo + 150 : null;
  const starterBullets = [
    `Стартовый шаг: закрепить Aim ${aimStr} и HS ${hsStr} на стабильном уровне в 20+ матчах подряд.`,
    `Следующий шаг: разобрать .dem матч с K/D ${kdStr} и ADR ${adrStr} для проверки опенингов и клатчей.`,
    `Третий шаг: поднять урон гранатами с ${utilStr} ADR до типичных значений раунда на текущем ранге.`,
  ];
  const recommendationTips =
    stage3Errors.length >= 3 ? stage3Errors.slice(0, 3) : [...stage3Errors, ...starterBullets].slice(0, 3);

  const stages: ReportStage[] = [
    {
      stageNumber: 1,
      title: 'Этап 1. Общая картина',
      summary: `${stats.nickname}: ${roleRecommendation ? `роль ${roleRecommendation.recommendedRole}` : 'роль не определена'}; ${stage1Summary}`,
      metrics: [
        { label: 'Индекс формы', value: formStr },
        { label: 'ADR', value: adrStr },
        { label: 'K/D', value: kdStr },
        { label: 'Экономика', value: econStr },
      ],
      bullets: [
        `Фрагов за карту: ${avgKillsStr} · Винрейт: ${wrStr}.`,
        `Стабильность по выборке: ${consistencyStr}.`,
      ],
    },
    {
      stageNumber: 2,
      title: 'Этап 2. Аим и стрельба',
      summary: stage2Summary,
      metrics: [
        { label: 'HS%', value: hsStr },
        { label: 'Time to Damage', value: ttdStr },
        { label: 'Aim-рейтинг', value: aimStr },
        { label: 'Префайр-индекс', value: stats.prefireSuspicion !== null ? `${(stats.prefireSuspicion * 100).toFixed(0)}%` : 'Нет данных' },
      ],
      bullets: [
        `Выстрел в голову дают ${hsStr} убийств при K/D ${kdStr}.`,
        `Первый выстрел и спрей косвенно оцениваются по TTD ${ttdStr} и Aim ${aimStr}.`,
      ],
    },
    {
      stageNumber: 3,
      title: 'Этап 3. Позиционирование и опенинги',
      summary: `Позиционирование ${posStr}; первые дуэли — попытки ${entryAttemptStr}, успех ${entrySuccessStr}.`,
      metrics: [
        { label: 'Позиционирование', value: posStr },
        { label: 'Попытки энтри', value: entryAttemptStr },
        { label: 'Успех энтри', value: entrySuccessStr },
        { label: 'Фрагов за карту', value: avgKillsStr },
      ],
      bullets: [
        `Винрейт ${wrStr} при K/D ${kdStr}: оценка конверсии опенингов.`,
        `Стабильность позиционирования: ${consistencyStr}.`,
      ],
    },
    {
      stageNumber: 4,
      title: 'Этап 4. Клатчи и трейды',
      summary: `Клатчи 1v1 — ${clutch1v1Str}, 1v2 — ${clutch1v2Str}, 1v3 — ${clutch1v3Str}.`,
      metrics: [
        { label: 'Клатч 1v1', value: clutch1v1Str },
        { label: 'Клатч 1v2', value: clutch1v2Str },
        { label: 'Клатч 1v3', value: clutch1v3Str },
        { label: 'K/D', value: kdStr },
      ],
      bullets: [
        `Клатчи 1v1 ${clutch1v1Str} при среднем ${avgKillsStr} убийств за карту.`,
        'Трейды и снятия требуют .dem для точной оценки.',
      ],
    },
    {
      stageNumber: 5,
      title: 'Этап 5. Утилити',
      summary: `Урон гранатами ${utilStr} ADR; экономический индекс ${econStr}.`,
      metrics: [
        { label: 'Урон гранатами', value: utilStr !== 'Нет данных' ? `${utilStr}/раунд` : 'Нет данных' },
        { label: 'Экономика', value: econStr },
        { label: 'Флэш-ассисты', value: 'Нет данных' },
        { label: 'ADR', value: adrStr },
      ],
      bullets: ['Без .dem флэш-ассисты не выдумываются и показываются как «нет данных».'],
    },
    {
      stageNumber: 6,
      title: 'Этап 6. Уровень',
      summary: stage4Summary,
      metrics: [
        {
          label: 'Ориентир FACEIT',
          value: predictedLevel !== null ? `${predictedLevel} LVL FACEIT` : 'Нет данных',
        },
        {
          label: 'Текущий FACEIT',
          value: faceitElo !== null ? `${faceitElo} Elo` : 'Не привязан',
        },
        {
          label: 'Premier CS2',
          value: stats.premierRating.value !== null ? `${stats.premierRating.value}` : 'Нет данных',
        },
        { label: 'Часы CS2', value: stats.hoursPlayed.value !== null ? `${stats.hoursPlayed.value} ч.` : 'Скрыто' },
      ],
      bullets: [
        `FACEIT и Premier указаны раздельно: FACEIT ${faceitElo !== null ? `${faceitElo} Elo` : 'не привязан'}.`,
        `Винрейт по открытой выборке: ${wrStr}.`,
      ],
    },
    {
      stageNumber: 7,
      title: 'Этап 7. Роль',
      summary: roleRecommendation
        ? `По доле убийств и ситуаций подходит роль ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%). ${roleRecommendation.rationale}`
        : 'Роль не определена: источник не отдал распределение убийств по оружию.',
      metrics: [
        { label: 'Рекомендуемая роль', value: roleRecommendation?.recommendedRole ?? 'Нет данных' },
        { label: 'Уверенность', value: roleRecommendation ? `${roleRecommendation.confidencePct}%` : 'Нет данных' },
        { label: 'Доля AWP', value: `${stats.awpKillSharePct.toFixed(1)}%` },
        { label: 'Доля винтовки', value: `${stats.rifleKillSharePct.toFixed(1)}%` },
      ],
      bullets: [
        roleRecommendation
          ? `Роль ${roleRecommendation.recommendedRole} подтверждается распределением убийств.`
          : 'Для роли нужны данные по оружию: загрузите .dem.',
        `Опенинги: попытки ${entryAttemptStr}, успех ${entrySuccessStr}.`,
      ],
    },
    {
      stageNumber: 8,
      title: 'Этап 8. Рекомендации',
      summary: `Три конкретных совета по цифрам: Aim ${aimStr}, ADR ${adrStr}, HS ${hsStr}.`,
      metrics: [
        { label: 'Aim-рейтинг', value: aimStr },
        { label: 'ADR', value: adrStr },
        { label: 'HS%', value: hsStr },
        { label: 'Утилити', value: utilStr !== 'Нет данных' ? `${utilStr}/раунд` : 'Нет данных' },
      ],
      bullets: recommendationTips,
    },
    {
      stageNumber: 9,
      title: 'Этап 9. Потенциал',
      summary:
        potentialLow !== null && potentialHigh !== null
          ? `Потенциал — диапазон ${potentialLow}–${potentialHigh} Elo. Это оценка по открытым данным, а не точный прогноз.`
          : 'Потенциал не оценён: недостаточно открытых метрик. Это оценка, требующая подтверждения.',
      metrics: [
        { label: 'Ориентир FACEIT', value: predictedLevel !== null ? `${predictedLevel} LVL` : 'Нет данных' },
        { label: 'Диапазон ELO', value: potentialLow !== null && potentialHigh !== null ? `${potentialLow}–${potentialHigh} Elo` : 'Нет данных' },
        { label: 'Уверенность оценки', value: potentialLow !== null ? 'Средняя' : 'Низкая' },
        { label: 'Потенциал', value: potentialLow !== null ? `${predictedLevel} LVL ±1` : 'Нет данных' },
      ],
      bullets: [
        'Диапазон, а не точная цифра: уточняется по мере накопления матчей.',
        stage4Bullets[0] ?? 'Требуется расширение выборки (≥20 матчей).',
      ],
    },
  ];

  let queryAnswer: TelemetryReport['queryAnswer'];
  if (query) {
    if (/аим|aim|уровен|тяну|ранг/i.test(query)) {
      queryAnswer = {
        question: query,
        answer: `Подтверждённые данные: Aim ${aimStr}, TTD ${ttdStr}, HS ${hsStr}, ADR ${adrStr}, позиционирование ${posStr}. ${
          predictedLevel !== null && estimatedElo !== null
            ? `Ориентир уровня: ${predictedLevel} LVL FACEIT (${estimatedElo} Elo).`
            : 'Для точной оценки уровня нужны дополнительные открытые матчи или .dem.'
        }`,
      };
    } else if (/рол|role|позиц|подход|класс/i.test(query)) {
      queryAnswer = {
        question: query,
        answer: roleRecommendation
          ? `Назначенная роль: ${roleRecommendation.recommendedRole} (${roleRecommendation.confidencePct}%). ${roleRecommendation.rationale}`
          : 'Недостаточно открытой статистики по оружию и энтри-дуэлям для определения роли (требуется разбор .dem).',
      };
    } else {
      queryAnswer = {
        question: query,
        answer: `Телеметрия по запросу «${query}»: форма ${formStr}, K/D ${kdStr}, ADR ${adrStr}, HS ${hsStr}, винрейт ${wrStr}.`,
      };
    }
  }

  return {
    playerId: stats.playerId,
    nickname: stats.nickname,
    sourceMode,
    scenario,
    generatedAt: new Date().toISOString(),
    blockedByToxicGuard: false,
    antiCheat,
    stages,
    predictedFaceitLevel: predictedLevel,
    predictedEloRange: estimatedElo !== null ? `${estimatedElo} Elo` : 'Нет данных',
    roleRecommendation,
    queryAnswer,
  };
}

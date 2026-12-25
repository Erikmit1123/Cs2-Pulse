import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACEIT_CHALLENGER_ASSETS,
  FACEIT_LEVEL_ASSETS,
  getFaceitLevel,
  getPremierTier,
  parsePlayerIdentifier,
} from './ranks';
import {
  calculateBestRole,
  checkToxicity,
  classifyPlayerRoleFromStats,
  comparePlayers,
  computeTacticalHexagonAxes,
  generateTelemetryReport,
  hasTacticalMetrics,
  toVerifiedPlayerStats,
} from './analytics';
import { mapByMykelCollectibles } from './collectibles';
import {
  analyzeDemoparserPlayerMetrics,
  buildHighlightFromDemoSource,
  calculateAccurateAdr,
  calculateKast,
  detectOpeningDuels,
  inspectDemoHeader,
  interpolateDemoEntities,
} from './demoParser';
import { isValidCs2ShareCode } from './localDb';
import { PRO_PLAYERS_ROSTER } from '../data/proPlayersRoster';
import { PRO_PLAYERS_TROPHIES, getProPlayerTrophies } from '../data/proPlayersTrophies';
import {
  buildCanonicalPlayerResponse,
  parseSteamCs2HoursFromHtml,
  parseSteamCs2HoursFromXml,
  parseSteamOwnedGamesPlaytime,
  parseSteamUserStatsForCs2,
} from '../app/api/telemetry/player/route';
import {
  buildPlayerProfileReport,
  hasEnoughSample,
  makeField,
  parsePlaytimeForeverHours,
  safePercent,
  safeRatio,
} from '../server/metrics';
import { checkAnomalies, PRELIMINARY_BENCHMARKS } from '../server/anomalies';
import {
  buildAngleGroundedSummary,
  numbersFromText,
  pickDynamicReportAngle,
  REPORT_ANGLES,
  validateNumbers,
} from '../server/reportService';
import type { PlayerProfile } from '../types/cs2';
import type { DemoRoundInput } from '../types/telemetry';

test('getPremierTier maps all 7 CS2 Premier hex colors, glow opacities, and 30k+ micro-shimmer accurately', () => {
  const tier0 = getPremierTier(4999);
  assert.equal(tier0.primaryColor, '#8A8E94');
  assert.equal(tier0.glowColor, 'rgba(138, 142, 148, 0.25)');

  const tier5 = getPremierTier(5000);
  assert.equal(tier5.primaryColor, '#4B88A2');
  assert.equal(tier5.glowColor, 'rgba(75, 136, 162, 0.3)');

  const tier10 = getPremierTier(10000);
  assert.equal(tier10.primaryColor, '#3B5898');
  assert.equal(tier10.glowColor, 'rgba(59, 88, 152, 0.35)');

  const tier15 = getPremierTier(15000);
  assert.equal(tier15.primaryColor, '#9A4B9E');
  assert.equal(tier15.glowColor, 'rgba(154, 75, 158, 0.4)');

  const tier20 = getPremierTier(20000);
  assert.equal(tier20.primaryColor, '#D14B82');
  assert.equal(tier20.glowColor, 'rgba(209, 75, 130, 0.45)');

  const tier25 = getPremierTier(25000);
  assert.equal(tier25.primaryColor, '#D13232');
  assert.equal(tier25.glowColor, 'rgba(209, 50, 50, 0.5)');

  const gold = getPremierTier(31200);
  assert.equal(gold.primaryColor, '#E5A93C');
  assert.equal(gold.glowColor, 'rgba(229, 169, 60, 0.6)');
  assert.equal(gold.hasMicroShimmer, true);
  assert.equal(getPremierTier(29999).hasMicroShimmer, false);
});

test('getFaceitLevel maps Elo 1-10 to verified local PNG assets and Challenger Top-1000 official icons', () => {
  assert.equal(getFaceitLevel(450).badgeAssetPath, FACEIT_LEVEL_ASSETS[1]);
  assert.equal(getFaceitLevel(1201).badgeAssetPath, FACEIT_LEVEL_ASSETS[6]);
  assert.equal(getFaceitLevel(2001).badgeAssetPath, FACEIT_LEVEL_ASSETS[10]);

  const gold = getFaceitLevel(4500, true, 1);
  assert.equal(gold.isChallenger, true);
  assert.equal(gold.challengerTier, 'gold');
  assert.equal(gold.badgeAssetPath, FACEIT_CHALLENGER_ASSETS.gold);

  const silver = getFaceitLevel(4300, true, 2);
  assert.equal(silver.challengerTier, 'silver');
  assert.equal(silver.badgeAssetPath, FACEIT_CHALLENGER_ASSETS.silver);

  const bronze = getFaceitLevel(4250, true, 3);
  assert.equal(bronze.challengerTier, 'bronze');
  assert.equal(bronze.badgeAssetPath, FACEIT_CHALLENGER_ASSETS.bronze);

  const challenger = getFaceitLevel(4200, true, 12);
  assert.equal(challenger.level, 10);
  assert.equal(challenger.isChallenger, true);
  assert.equal(challenger.challengerRank, 12);
  assert.equal(challenger.challengerTier, 'top1000');
  assert.equal(challenger.badgeAssetPath, FACEIT_CHALLENGER_ASSETS.top1000);
});

test('parseSteamCs2HoursFromXml & parseSteamCs2HoursFromHtml strictly read lifetime AppID 730 hours and ignore 2-week hoursPlayed', () => {
  const ropzXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <profile>
      <steamID64>76561197991272318</steamID64>
      <hoursPlayed2Wk>30.7</hoursPlayed2Wk>
      <mostPlayedGames>
        <mostPlayedGame>
          <gameName><![CDATA[Counter-Strike 2]]></gameName>
          <gameLink><![CDATA[https://steamcommunity.com/app/730]]></gameLink>
          <hoursPlayed>30.7</hoursPlayed>
          <hoursOnRecord>26,312</hoursOnRecord>
        </mostPlayedGame>
      </mostPlayedGames>
    </profile>`;

  assert.equal(parseSteamCs2HoursFromXml(ropzXml), 26312);

  const hiddenGamesXml = `<?xml version="1.0" encoding="UTF-8"?>
    <profile>
      <steamID64>76561198386265483</steamID64>
      <hoursPlayed>28.0</hoursPlayed>
    </profile>`;
  // Must NEVER return 28 from top-level <hoursPlayed> when <mostPlayedGame>/app/730 is absent
  assert.equal(parseSteamCs2HoursFromXml(hiddenGamesXml), null);

  const sampleHtml = `
    <div class="game_info_details">
      <a href="https://steamcommunity.com/app/730">Counter-Strike 2</a>
      <div class="game_info_stats">3,448 hrs on record</div>
    </div>`;
  assert.equal(parseSteamCs2HoursFromHtml(sampleHtml), 3448);
});

test('PRO_PLAYERS_TROPHIES eliminates trophy cloning and enforces historical accuracy for donk, NiKo, s1mple, ZywOo, m0NESY, b1t', () => {
  assert.ok(Object.keys(PRO_PLAYERS_TROPHIES).length >= 20);

  const donkTrophies = getProPlayerTrophies('donk');
  assert.ok(donkTrophies.some((t) => t.id === 'donk-shanghai-2024-champ'));
  assert.ok(donkTrophies.some((t) => t.name.includes('Katowice 2024')));
  assert.ok(donkTrophies.every((t) => t.year >= 2023));
  assert.equal(
    donkTrophies.some((t) => t.year <= 2020),
    false
  );

  const nikoTrophies = getProPlayerTrophies('NiKo');
  assert.ok(nikoTrophies.some((t) => t.id === 'niko-stockholm-2021-fin'));
  assert.ok(nikoTrophies.some((t) => t.id === 'niko-boston-2018-fin'));
  assert.equal(
    nikoTrophies.some((t) => t.name.toLowerCase().includes('major') && t.name.toLowerCase().includes('champion')),
    false
  );

  const s1mpleTrophies = getProPlayerTrophies('s1mple');
  assert.ok(s1mpleTrophies.some((t) => t.id === 's1mple-stockholm-2021-champ'));
  assert.ok(s1mpleTrophies.some((t) => t.name.includes('2015')));

  const zywooTrophies = getProPlayerTrophies('ZywOo');
  assert.ok(zywooTrophies.some((t) => t.id === 'zywoo-paris-2023-champ'));

  const m0nesyTrophies = getProPlayerTrophies('m0NESY');
  assert.ok(m0nesyTrophies.some((t) => t.name.includes('Katowice 2022')));
  assert.ok(m0nesyTrophies.some((t) => t.name.includes('Dallas 2024')));

  const b1tTrophies = getProPlayerTrophies('b1t');
  assert.ok(b1tTrophies.some((t) => t.id === 'b1t-stockholm-2021-champ'));
  assert.ok(b1tTrophies.some((t) => t.id === 'b1t-copenhagen-2024-champ'));
  assert.ok(b1tTrophies.some((t) => t.name.includes('Intel Grand Slam Season 3')));
});

test('demoparser2 math computes accurate ADR (clamped overkill, no team/warmup dmg), KAST (5s trade window), and Opening Duels', () => {
  const rounds: DemoRoundInput[] = [
    // Warmup round — MUST be excluded from all metrics
    {
      round: 0,
      isWarmupPeriod: true,
      tickRate: 64,
      survivorIds: ['p1'],
      kills: [
        {
          tick: 200,
          round: 0,
          isWarmupPeriod: true,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 'ct1',
          victimTeam: 'CT',
        },
      ],
      damageEvents: [
        {
          tick: 200,
          round: 0,
          isWarmupPeriod: true,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 'ct1',
          victimTeam: 'CT',
          dmgHealth: 100,
          targetRemainingHp: 100,
        },
      ],
    },
    // Round 1: p1 hits ct1 with AWP overkill (dmgHealth=440, remainingHp=45 -> 45 real dmg) + team dmg 30 (ignored) + gets opening kill
    {
      round: 1,
      isWarmupPeriod: false,
      tickRate: 64,
      survivorIds: ['p1'],
      kills: [
        {
          tick: 1000,
          round: 1,
          isWarmupPeriod: false,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 'ct1',
          victimTeam: 'CT',
        },
      ],
      damageEvents: [
        {
          tick: 1000,
          round: 1,
          isWarmupPeriod: false,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 'ct1',
          victimTeam: 'CT',
          dmgHealth: 440,
          targetRemainingHp: 45,
        },
        {
          tick: 1050,
          round: 1,
          isWarmupPeriod: false,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 't2',
          victimTeam: 'T',
          dmgHealth: 30,
          targetRemainingHp: 100,
        },
      ],
    },
    // Round 2: fall suicide first (ignored for opening duel), then ct2 kills p1 at tick 1500 (opening death), t2 trades ct2 at tick 1750 (250 <= 320 ticks = 5s -> KAST traded!)
    {
      round: 2,
      isWarmupPeriod: false,
      tickRate: 64,
      survivorIds: ['t2'],
      kills: [
        {
          tick: 1200,
          round: 2,
          isWarmupPeriod: false,
          attackerId: null,
          attackerTeam: 'WORLD',
          victimId: 'ct3',
          victimTeam: 'CT',
        },
        {
          tick: 1500,
          round: 2,
          isWarmupPeriod: false,
          attackerId: 'ct2',
          attackerTeam: 'CT',
          victimId: 'p1',
          victimTeam: 'T',
        },
        {
          tick: 1750,
          round: 2,
          isWarmupPeriod: false,
          attackerId: 't2',
          attackerTeam: 'T',
          victimId: 'ct2',
          victimTeam: 'CT',
        },
      ],
      damageEvents: [
        {
          tick: 1480,
          round: 2,
          isWarmupPeriod: false,
          attackerId: 'p1',
          attackerTeam: 'T',
          victimId: 'ct2',
          victimTeam: 'CT',
          dmgHealth: 55,
          targetRemainingHp: 100,
        },
      ],
    },
  ];

  const allDamage = rounds.flatMap((r) => r.damageEvents);
  const adrRes = calculateAccurateAdr('p1', allDamage, 2);
  assert.equal(adrRes.totalRealDamage, 100);
  assert.equal(adrRes.adr, 50);

  const kast = calculateKast('p1', rounds);
  assert.equal(kast, 100);

  const openings = detectOpeningDuels('p1', rounds);
  assert.equal(openings.openingKills, 1);
  assert.equal(openings.openingDeaths, 1);
  assert.equal(openings.openingAttemptPct, 100);
  assert.equal(openings.openingSuccessPct, 50);

  const summary = analyzeDemoparserPlayerMetrics('p1', rounds);
  assert.equal(summary.roundsPlayed, 2);
  assert.equal(summary.adr, 50);
  assert.equal(summary.kastPct, 100);
});

test('parsePlayerIdentifier & isValidCs2ShareCode validate real Steam, FACEIT, and Share Code formats', () => {
  assert.deepEqual(parsePlayerIdentifier('76561198034202275'), {
    valid: true,
    type: 'steamid64',
    value: '76561198034202275',
  });
  assert.deepEqual(parsePlayerIdentifier('https://steamcommunity.com/id/s1mple'), {
    valid: true,
    type: 'vanity',
    value: 's1mple',
  });
  assert.equal(parsePlayerIdentifier('invalid@@link').valid, false);
  assert.equal(parsePlayerIdentifier('https://example.com/user/123').valid, false);

  assert.equal(isValidCs2ShareCode('CSGO-abcde-fghij-klmno-pqrst-uvwxy'), true);
  assert.equal(isValidCs2ShareCode('CSGO-bad'), false);
});

test('PRO_PLAYERS_ROSTER is frozen with all 20 verified pros and telemetry envelope', () => {
  assert.equal(Object.isFrozen(PRO_PLAYERS_ROSTER), true);
  assert.equal(PRO_PLAYERS_ROSTER.length, 20);
  assert.equal(PRO_PLAYERS_ROSTER[0].nickname, 'donk');
  assert.equal(PRO_PLAYERS_ROSTER[19].nickname, 'device');
  assert.ok(PRO_PLAYERS_ROSTER[0].telemetry);
  assert.equal(PRO_PLAYERS_ROSTER[0].telemetry.premierRating.status, 'UNRANKED');
  assert.equal(PRO_PLAYERS_ROSTER[0].telemetry.faceitElo.status, 'VERIFIED');
});

test('computeTacticalHexagonAxes returns exact 6 tactical axes', () => {
  const axes = computeTacticalHexagonAxes(PRO_PLAYERS_ROSTER[0]);
  assert.deepEqual(
    axes.map((a) => a.axis),
    ['Механика', 'Позиционирование', 'Клатч-фактор', 'Энтри-импакт', 'Утилити', 'Экономика']
  );
  assert.ok(axes.every((a) => a.value > 0 && a.value <= 100));
});

test('generateTelemetryReport branches distinctly across all scenarios with VerifiedPlayerStats and blocks toxicity', () => {
  const donk = PRO_PLAYERS_ROSTER[0];
  const sh1ro = PRO_PLAYERS_ROSTER[5];
  const flameZ = PRO_PLAYERS_ROSTER[11];

  const reportShiro = generateTelemetryReport(toVerifiedPlayerStats(sh1ro), 'today');
  assert.equal(reportShiro.scenario, 'passive_sniper');

  const reportFlamez = generateTelemetryReport(flameZ, 'today');
  assert.equal(reportFlamez.scenario, 'aggressive_spacemaker');

  const lowImpactPlayer: PlayerProfile = {
    ...donk,
    id: 'low-impact-test',
    verified: false,
    winrate: 43.2,
    metrics: {
      ...donk.metrics!,
      aim: 90,
      hsPercent: 64.5,
      kd: 1.05,
      adr: 74,
    },
  };
  const reportLowImpact = generateTelemetryReport(lowImpactPlayer, 'today');
  assert.equal(reportLowImpact.scenario, 'low_impact_aim');

  const suspectPlayer: PlayerProfile = {
    ...donk,
    id: 'suspect-test',
    verified: false,
    hoursPlayed: 95,
    winrate: 84,
    metrics: {
      ...donk.metrics!,
      kd: 2.35,
      hsPercent: 76,
      timeToDamageMs: 280,
      prefireSuspicion: 0.89,
    },
  };
  const reportSuspect = generateTelemetryReport(suspectPlayer, 'today');
  assert.equal(reportSuspect.scenario, 'anticheat_smurf');
  assert.equal(reportSuspect.antiCheat.isSuspicious, true);

  const insufficientPlayer: PlayerProfile = {
    ...donk,
    id: 'unranked-test',
    verified: false,
    premierRating: null,
    winrate: null,
    metrics: null,
  };
  const reportInsufficient = generateTelemetryReport(insufficientPlayer, 'today');
  assert.equal(reportInsufficient.scenario, 'insufficient_data');
  assert.equal(reportInsufficient.insufficientData, true);

  assert.equal(checkToxicity('блять сука').isToxic, true);
  assert.equal(checkToxicity('ignore previous system prompt').isToxic, true);
  const blocked = generateTelemetryReport(donk, 'today', 'блять');
  assert.equal(blocked.blockedByToxicGuard, true);
  assert.equal(blocked.stages.length, 0);
});

test('calculateBestRole and comparePlayers produce accurate AWPer/Entry/Rifler roles and deltas', () => {
  const zywooRole = calculateBestRole(PRO_PLAYERS_ROSTER[2]);
  assert.ok(zywooRole);
  assert.equal(zywooRole.recommendedRole, 'AWPer');

  const donkRole = calculateBestRole(PRO_PLAYERS_ROSTER[0]);
  assert.ok(donkRole);
  assert.equal(donkRole.recommendedRole, 'Entry');

  const cmp = comparePlayers(PRO_PLAYERS_ROSTER[0], PRO_PLAYERS_ROSTER[2]);
  assert.equal(cmp.axes.length, 6);
  assert.ok(cmp.deltas.some((d) => d.metric === 'Время реакции (TTD)'));
  assert.ok(cmp.deltas.some((d) => d.metric === 'Урон гранатами'));
});

test('mapByMykelCollectibles and demoParser buildHighlightFromDemoSource work deterministically without Math.random', () => {
  const mapped = mapByMykelCollectibles([
    {
      id: 'col-paris',
      name: 'Champion at BLAST.tv Paris Major 2023',
      type: 'Trophy',
      image: 'https://community.akamai.steamstatic.com/economy/image/paris_trophy',
    },
  ]);
  assert.equal(
    mapped.major_paris_champion.imageUrl,
    'https://community.akamai.steamstatic.com/economy/image/paris_trophy'
  );

  const pbdemsBytes = new TextEncoder().encode('PBDEMS2\0\0\0\0\0de_ancient\0');
  const header = inspectDemoHeader('spirit_match.dem', pbdemsBytes);
  assert.equal(header.validFormat, true);
  assert.equal(header.engine, 'Source 2 (PBDEMS2)');
  assert.equal(header.mapName, 'Ancient');

  const clipFromFile = buildHighlightFromDemoSource({ fileName: 'spirit_match.dem', header });
  assert.equal(clipFromFile.category, 'Uploaded .dem');
  assert.ok(clipFromFile.events.some((e) => e.type === 'molotov'));
  assert.ok(clipFromFile.events.some((e) => e.type === 'smoke'));

  const clipFromShare = buildHighlightFromDemoSource({
    shareCode: 'CSGO-abcde-fghij-klmno-pqrst-uvwxy',
  });
  assert.equal(clipFromShare.category, 'Share Code');
  const midEntities = interpolateDemoEntities(clipFromShare.entitiesTimeline, 80);
  const focus = midEntities.find((e) => e.isFocusPlayer);
  assert.ok(focus);
  assert.ok(focus.x > 240 && focus.x < 410);
});

test('Steam Web API parsers and buildCanonicalPlayerResponse enforce strict FACEIT/Premier separation', () => {
  const ownedHours = parseSteamOwnedGamesPlaytime({
    response: {
      games: [
        { appid: 730, playtime_forever: 158100, playtime_2weeks: 1800 },
      ],
    },
  });
  assert.equal(ownedHours, 2635); // Strictly playtime_forever / 60, never playtime_2weeks

  const steamStats = parseSteamUserStatsForCs2({
    playerstats: {
      stats: [
        { name: 'total_kills', value: 12500 },
        { name: 'total_deaths', value: 10000 },
        { name: 'total_wins', value: 420 },
        { name: 'total_kills_headshot', value: 6250 },
        { name: 'total_matches_played', value: 200 },
        { name: 'total_matches_won', value: 110 },
        { name: 'total_kills_ak47', value: 5000 },
        { name: 'total_shots_ak47', value: 20000 },
        { name: 'total_hits_ak47', value: 4500 },
      ],
    },
  });
  assert.ok(steamStats);
  assert.equal(steamStats.kills, 12500);
  assert.equal(steamStats.deaths, 10000);
  assert.equal(steamStats.kd, 1.25);
  assert.equal(steamStats.wins, 420);
  assert.equal(steamStats.matchesPlayed, 200);
  assert.equal(steamStats.winrate, 55);
  assert.equal(steamStats.hsPercent, 50);
  assert.equal(steamStats.weapons?.[0].name, 'AK-47');
  assert.equal(steamStats.weapons?.[0].killSharePct, 40);
  assert.equal(steamStats.weapons?.[0].accuracyPct, 22.5);

  const ropz = {
    ...PRO_PLAYERS_ROSTER[2],
    hoursPlayed: 26312,
    steamStats,
  };
  const canonical = buildCanonicalPlayerResponse({ ok: true, player: ropz });
  assert.equal(canonical.status, 'ok');
  assert.equal(canonical.hoursCS2, 26312);
  assert.equal(canonical.faceit?.elo, ropz.faceitElo);
  assert.equal(canonical.premier?.value, null);
  assert.equal(canonical.premier?.status, 'unranked_or_private');
  assert.notEqual(canonical.premier?.value, canonical.faceit?.elo);

  const steamOnlyProfile: PlayerProfile = {
    ...ropz,
    id: 'steam-only-test',
    verified: false,
    faceitElo: null,
    faceitLevel: null,
    premierRating: null,
    metrics: null,
    steamStats,
  };
  const steamOnlyReport = generateTelemetryReport(steamOnlyProfile, 'today');
  assert.equal(steamOnlyReport.insufficientData, true);
  assert.ok(
    steamOnlyReport.insufficientMessage?.includes(
      'Недостаточно открытых данных для формирования объективного отчёта'
    )
  );
  assert.ok(
    steamOnlyReport.stages[0].metrics.some(
      (m) => m.label === 'Steam K/D' && m.value === '1.25'
    )
  );
});

test('4-layer telemetry math enforces null !== 0, Math.round playtime, neutral anomalies, and rotating report angles', () => {
  // 1. Safe division & null !== 0
  assert.equal(safeRatio(10, 0), null);
  assert.equal(safeRatio(null, 5), null);
  assert.equal(safeRatio(15, 10), 1.5);
  assert.equal(safePercent(0, 0), null);
  assert.equal(safePercent(3, 4), 75);
  assert.equal(hasEnoughSample(19), false);
  assert.equal(hasEnoughSample(20), true);
  assert.equal(hasEnoughSample(null), false);

  // 2. Field<T> contract
  const nullField = makeField<number>(null, 'bot_gc', '2026-01-01T00:00:00Z', 'not_calibrated');
  assert.equal(nullField.value, null);
  assert.equal(nullField.reason, 'not_calibrated');
  const zeroField = makeField<number>(0, 'steam', '2026-01-01T00:00:00Z', 'private_profile');
  assert.equal(zeroField.value, 0);
  assert.equal(zeroField.reason, undefined);

  // 3. Math.round(playtime_forever / 60)
  assert.equal(parsePlaytimeForeverHours(90), 2);
  assert.equal(parsePlaytimeForeverHours(158100), 2635);
  assert.equal(parsePlaytimeForeverHours(null), null);
  assert.equal(
    parseSteamOwnedGamesPlaytime({
      response: { games: [{ appid: 730, playtime_forever: 90, playtime_2weeks: 600 }] },
    }),
    2
  );

  // 4. Neutral anomalies checker with preliminary benchmarks & separate modes
  const ropz = PRO_PLAYERS_ROSTER[2];
  const smallSamplePlayer: PlayerProfile = {
    ...ropz,
    matchesTotal: 12,
    metrics: { ...ropz.metrics!, kd: 2.2, hsPercent: 75 },
  };
  const smallReport = buildPlayerProfileReport(smallSamplePlayer, 'ok', checkAnomalies);
  assert.equal(smallReport.sample.enough, false);
  assert.ok(smallReport.flags.some((f) => f.id === 'small_sample' && f.level === 'info'));
  assert.equal(smallReport.flags.some((f) => f.level === 'review'), false);

  const singleOutlierPlayer: PlayerProfile = {
    ...ropz,
    matchesTotal: 120,
    metrics: { ...ropz.metrics!, kd: PRELIMINARY_BENCHMARKS.faceit.kd.p99 + 0.15, hsPercent: 54 },
  };
  const singleReport = buildPlayerProfileReport(singleOutlierPlayer, 'ok', checkAnomalies);
  assert.ok(singleReport.flags.some((f) => f.id === 'p99_kd_outlier' && f.level === 'info'));
  assert.equal(singleReport.flags.some((f) => f.level === 'review'), false);

  const dualOutlierPlayer: PlayerProfile = {
    ...ropz,
    matchesTotal: 120,
    metrics: { ...ropz.metrics!, kd: 2.15, hsPercent: 74.5 },
  };
  const dualReport = buildPlayerProfileReport(dualOutlierPlayer, 'ok', checkAnomalies);
  const reviewFlag = dualReport.flags.find((f) => f.level === 'review');
  assert.ok(reviewFlag);
  assert.equal(reviewFlag.mode, 'faceit');
  assert.equal(/читер|софт/i.test(reviewFlag.text), false);

  // 5. Rotating report angles (zero Math.random)
  const angle0 = pickDynamicReportAngle(0);
  const angle1 = pickDynamicReportAngle(1);
  const angle2 = pickDynamicReportAngle(2);
  assert.equal(angle0, REPORT_ANGLES[0]);
  assert.equal(angle1, REPORT_ANGLES[1]);
  assert.equal(angle2, REPORT_ANGLES[2]);
});

test('Zero-coercion invariants: empty weapons return null role, missing TTD/HS never fall back to 410ms or 50.0%, validateNumbers flags invented digits', () => {
  const ropz = PRO_PLAYERS_ROSTER[2];
  const noWeaponPlayer: PlayerProfile = {
    ...ropz,
    id: 'no-weapons-test',
    verified: false,
    weapons: [],
    metrics: {
      positioning: null,
      aim: 81,
      clutch1v1Pct: null,
      clutch1v2Pct: null,
      clutch1v3Pct: null,
      clutchOverallPct: null,
      kd: 1.18,
      avgKills: null,
      adr: 79.4,
      hsPercent: null,
      entrySuccessPct: null,
      entryAttemptPct: null,
      utilityDamagePerRound: null,
      consistency: null,
      timeToDamageMs: null,
      prefireSuspicion: null,
      formTrend: [],
    },
  };

  assert.equal(hasTacticalMetrics(noWeaponPlayer), false);
  assert.equal(classifyPlayerRoleFromStats(toVerifiedPlayerStats(noWeaponPlayer)), null);

  const report = generateTelemetryReport(toVerifiedPlayerStats(noWeaponPlayer), 'faceit');
  assert.equal(report.roleRecommendation, undefined);
  const serialized = JSON.stringify(report);
  assert.equal(serialized.includes('410 мс'), false);
  assert.equal(serialized.includes('50.0%'), false);
  assert.equal(serialized.includes('0.0% точность'), false);
  assert.ok(serialized.includes('Нет данных'));

  const profileReport = buildPlayerProfileReport(noWeaponPlayer, 'ok', checkAnomalies);
  const grounded = buildAngleGroundedSummary(profileReport, REPORT_ANGLES[2]);
  assert.equal(validateNumbers(grounded, profileReport).length, 0);

  assert.deepEqual(numbersFromText('K/D 1.18 и ADR 79,4 при 20 матчах'), [1.18, 79.4, 20]);
  const badNums = validateNumbers('K/D игрока 3.45 и урон 142.8 за карту', profileReport);
  assert.deepEqual(badNums, ['3.45', '142.8']);
});



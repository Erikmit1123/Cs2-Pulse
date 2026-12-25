import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildCanonicalPlayerResponse,
  getCollectiblesCatalog,
  getLiveHltvTop20,
  handleTelemetryPlayerRequest,
  resolvePlayerTelemetry,
} from './src/app/api/telemetry/player/route.ts';
import { HLTV_TOP_20 } from './src/data/proPlayers.ts';
import {
  buildHighlightFromDemoSource,
  inspectDemoHeader,
} from './src/lib/demoParser.ts';
import { generateDynamicPlayerReport } from './src/server/reportService.ts';
import type { PlayerProfile, ReportSourceMode } from './src/types/cs2.ts';
import type { PlayerProfileReport } from './src/types/telemetry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      sources: ['Steam Community Public', 'FACEIT Public API', 'ByMykel Steam CDN'],
      syncIntervalSec: 60,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/collectibles', async (_req, res) => {
    const catalog = await getCollectiblesCatalog();
    res.json({ collectibles: Object.values(catalog) });
  });

  app.get('/api/pro-players', async (_req, res) => {
    const players = await getLiveHltvTop20();
    res.json({
      players,
      syncedAt: new Date().toISOString(),
      source: 'live',
    });
  });

  app.get('/api/telemetry/player', async (req, res) => {
    await handleTelemetryPlayerRequest(req, res);
  });

  app.get('/api/player/search', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
    const result = await resolvePlayerTelemetry(rawQuery);
    res.json(buildCanonicalPlayerResponse(result));
  });

  app.get('/api/player/:query', async (req, res) => {
    const rawQuery = typeof req.params.query === 'string' ? req.params.query : '';
    const result = await resolvePlayerTelemetry(rawQuery);
    res.json(buildCanonicalPlayerResponse(result));
  });

  app.post('/api/report', async (req, res) => {
    const body = req.body as {
      player?: PlayerProfile | null;
      profileReport?: PlayerProfileReport | null;
      playerId?: string;
      sourceMode?: ReportSourceMode;
      customQuery?: string;
    };

    const mode: ReportSourceMode =
      body.sourceMode === 'faceit' || body.sourceMode === 'demo' ? body.sourceMode : 'today';

    let targetPlayer: PlayerProfile | null =
      body.player && typeof body.player === 'object' && typeof body.player.nickname === 'string'
        ? body.player
        : null;

    let resolvedReport: PlayerProfileReport | null | undefined =
      body.profileReport ?? targetPlayer?.profileReport ?? null;

    if (!targetPlayer) {
      const query = body.playerId?.trim() || 'donk';
      const lookup = await resolvePlayerTelemetry(query);
      if (lookup.ok && lookup.player) {
        targetPlayer = lookup.player;
        resolvedReport = lookup.profileReport ?? lookup.player.profileReport ?? null;
      } else if (!body.playerId) {
        targetPlayer = HLTV_TOP_20[0];
      } else {
        targetPlayer = {
          ...HLTV_TOP_20[0],
          id: query.toLowerCase(),
          steamId64: /^\d{17}$/.test(query) ? query : 'Нет данных',
          vanityUrl: query,
          nickname: query,
          realName: undefined,
          team: undefined,
          hltvRank: undefined,
          verified: false,
          hoursPlayed: null,
          premierRating: null,
          faceitElo: null,
          faceitLevel: null,
          isChallenger: false,
          challengerRank: undefined,
          winrate: null,
          matchesTotal: null,
          privacy: lookup.status === 'private' ? 'private' : 'public',
          steamStats: null,
          metrics: null,
          medals: [],
          maps: [],
          weapons: [],
          recentMatches: [],
          telemetry: undefined,
        };
      }
    }

    const report = await generateDynamicPlayerReport({
      player: targetPlayer,
      profileReport: resolvedReport,
      sourceMode: mode,
      customQuery: body.customQuery,
    });
    res.json(report);
  });

  app.post('/api/demo/parse', (req, res) => {
    const body = req.body as {
      fileName?: string;
      headerBase64?: string;
      sizeBytes?: number;
      matchId?: string;
      shareCode?: string;
    };

    const matchId = typeof body.matchId === 'string' ? body.matchId.trim() : '';
    const shareCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';

    if (shareCode && !/^CSGO(-[A-Za-z0-9]{5}){5}$/.test(shareCode)) {
      res.status(400).json({
        ok: false,
        error: 'Некорректный формат CS2 Share Code. Ожидается CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx.',
      });
      return;
    }

    if (matchId && !/^[a-zA-Z0-9_-]{3,80}$/.test(matchId)) {
      res.status(400).json({
        ok: false,
        error: 'Некорректный Match ID. Допустимы латинские буквы, цифры, "-" и "_".',
      });
      return;
    }

    if (!body.fileName && !body.headerBase64 && !matchId && !shareCode) {
      res.status(400).json({
        ok: false,
        error: 'Загрузите файл .dem или введите Match ID / Share Code матча.',
      });
      return;
    }

    if (matchId || shareCode) {
      const highlight = buildHighlightFromDemoSource({
        matchId: matchId || undefined,
        shareCode: shareCode || undefined,
      });
      res.json({ ok: true, highlight });
      return;
    }

    const fileName = body.fileName || 'match_replay.dem';
    let headerBytes = new Uint8Array(64);
    if (body.headerBase64) {
      const buf = Buffer.from(body.headerBase64, 'base64');
      headerBytes = new Uint8Array(buf.subarray(0, 4096));
    }

    const header = inspectDemoHeader(fileName, headerBytes);
    if (body.sizeBytes) {
      header.sizeBytes = body.sizeBytes;
    }
    const highlight = buildHighlightFromDemoSource({ fileName, header });

    res.json({
      ok: true,
      header,
      highlight,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CS2 Pulse server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { generateTelemetryReport } from '../lib/analytics';
import { checkAnomalies } from './anomalies';
import { buildPlayerProfileReport } from './metrics';
import type { PlayerProfile, ReportSourceMode, TelemetryReport } from '../types/cs2';
import { REASON_LABELS, type Field, type PlayerProfileReport } from '../types/telemetry';

export const REPORT_ANGLES = [
  'Начни с роли игрока и покажи, как это подтверждается цифрами из JSON',
  'Начни с самого слабого или отсутствующего участка и объясни, как его закрыть',
  'Начни с общей статистики Steam без разбивки по матчмейкингу, затем FACEIT и Premier',
  'Начни с аудита полноты данных и укажи, какие поля требуют разбора .dem',
] as const;

let angleSequence = 0;
let lastAngleIdx = -1;

export function pickDynamicReportAngle(seedHint?: number): string {
  if (seedHint !== undefined) {
    return REPORT_ANGLES[Math.abs(seedHint) % REPORT_ANGLES.length];
  }
  angleSequence = (angleSequence + 1) % 1_000_000;
  let idx = (crypto.randomInt(0, REPORT_ANGLES.length) + angleSequence) % REPORT_ANGLES.length;
  if (idx === lastAngleIdx) {
    idx = (idx + 1) % REPORT_ANGLES.length;
  }
  lastAngleIdx = idx;
  return REPORT_ANGLES[idx];
}

export function numbersFromText(text: string): number[] {
  return (text.match(/\d+(?:[.,]\d+)?/g) ?? [])
    .map((s) => parseFloat(s.replace(',', '.')))
    .filter((n) => Number.isFinite(n));
}

export function validateNumbers(text: string, facts: unknown): string[] {
  const json = JSON.stringify(facts);
  const known = new Set((json.match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
  // Common structural counts ("1", "2", "3", "10", "20", "100") appear in Russian bullet numbering or calibration thresholds (<10 wins, 20 matches)
  for (const structural of [1, 2, 3, 4, 10, 20, 100]) {
    known.add(structural);
  }
  return numbersFromText(text)
    .filter((n) => !known.has(n))
    .map((n) => String(n));
}

function getConfiguredGeminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return undefined;
  const trimmed = key.trim();
  if (!trimmed || trimmed === 'MY_GEMINI_API_KEY') return undefined;
  return trimmed;
}

function sanitizeTelemetryCopy(text: string): string {
  return text
    .replace(/(?:как\s+искусственный\s+интеллект|я\s+языковая\s+модель|как\s+ии)[^.!?]*[.!?]?/giu, '')
    .replace(/\b(читер|читерство|софт|аимбот|валлхак)\b/giu, 'статистическое отклонение')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatFieldForSummary(label: string, field: Field<number>, unit = ''): string {
  if (field.value !== null) {
    return `${label}: ${field.value}${unit}`;
  }
  const reasonText = REASON_LABELS[field.reason ?? 'source_no_field'];
  return `${label}: нет данных (${reasonText})`;
}

/**
 * Generates an angle-aware, 100%-factual summary strictly from PlayerProfileReport JSON
 * when Gemini is unconfigured or unavailable (zero invented digits, explicit null reasons).
 */
export function buildAngleGroundedSummary(
  report: PlayerProfileReport,
  angle: string,
  customQuery?: string
): string {
  const name = report.profile.name;
  const hoursStr = formatFieldForSummary('Налёт CS2', report.hoursCS2, ' ч.');
  const mmKdStr = formatFieldForSummary('Steam K/D', report.modes.mm.kd);
  const faceitEloStr = formatFieldForSummary('FACEIT Elo', report.modes.faceit.elo);
  const faceitKdStr = formatFieldForSummary('FACEIT K/D', report.modes.faceit.kd);
  const premierStr = formatFieldForSummary('Premier CS2', report.modes.premier.rating);
  const sampleNote =
    report.sample.matches !== null && !report.sample.enough
      ? `Выборка ограничена (${report.sample.matches} из ${report.sample.required} матчей).`
      : '';

  const limitations = [
    report.modes.mm.hsPercent.value === null
      ? `Steam HS% (${REASON_LABELS[report.modes.mm.hsPercent.reason ?? 'source_no_field']})`
      : null,
    report.modes.faceit.adr.value === null
      ? `FACEIT ADR (${REASON_LABELS[report.modes.faceit.adr.reason ?? 'source_no_field']})`
      : null,
    report.modes.premier.rating.value === null
      ? `Premier (${REASON_LABELS[report.modes.premier.rating.reason ?? 'not_calibrated']})`
      : null,
  ]
    .filter(Boolean)
    .join('; ');

  const queryPrefix = customQuery?.trim() ? `Ответ на запрос «${customQuery.trim()}»: ` : '';

  if (angle === REPORT_ANGLES[0]) {
    return `${queryPrefix}Профиль ${name} оценивается по подтверждённым данным без усреднения режимов. ${faceitEloStr}, ${faceitKdStr}; по Steam — ${hoursStr}, ${mmKdStr}. ${sampleNote} Ограничения данных: ${limitations || 'критичных пробелов не выявлено'}.`.replace(
      /\s{2,}/g,
      ' '
    );
  }
  if (angle === REPORT_ANGLES[1]) {
    return `${queryPrefix}Узкое место профиля ${name} связано с неполнотой открытых метрик и отсутствием поматчевых данных без .dem. ${limitations ? `Недоступные поля: ${limitations}.` : ''} Открытые ориентиры: ${faceitEloStr}, ${mmKdStr}, ${hoursStr}. ${sampleNote}`.replace(
      /\s{2,}/g,
      ' '
    );
  }
  if (angle === REPORT_ANGLES[2]) {
    return `${queryPrefix}Общая статистика Steam для ${name}: ${hoursStr}, ${mmKdStr}; FACEIT (${faceitEloStr}, ${faceitKdStr}); ${premierStr}. Источники указаны раздельно, смешение статистик отключено. ${sampleNote}`.replace(
      /\s{2,}/g,
      ' '
    );
  }
  return `${queryPrefix}Аудит качества телеметрии ${name}: подтверждённые источники — ${
    report.dataQuality.sourcesOk.join(', ') || 'базовый поиск'
  }. ${limitations ? `Требуют .dem или открытых настроек: ${limitations}.` : 'Основные метрики подтверждены.'} ${faceitEloStr}, ${hoursStr}.`.replace(
    /\s{2,}/g,
    ' '
  );
}

const SYSTEM_INSTRUCTION = `Ты аналитик CS2. Пишешь отчёт по игроку на русском языке.
ПРАВИЛА:
1. Используй только данные из JSON. Если поле null, напиши "нет данных" и причину из поля reason.
2. Не придумывай цифры, матчи, карты, достижения и медали.
3. Показывай общую статистику (Steam K/D, HS%, ADR, KAST, Rating, винрейт, матчи) без разбивки по матчмейкингу. FACEIT (ELO, уровень) и Premier указывай отдельно, не смешивай источники.
4. Если поле sample.enough равно false, не делай выводов по стабильности, напиши "мало матчей".
5. Никогда не называй игрока читером, не используй слова про бан, смурф, наказание или вину. Если в flags есть запись level "review", опиши её как статистические индикаторы для проверки с оговоркой "Это не доказательство нарушения правил. Для вердикта нужна проверка платформы или VAC".
6. Структура отчёта по 9 этапам, каждый с заголовком: 1) общая картина; 2) аим и стрельба; 3) позиционирование и опенинги; 4) клатчи и трейды; 5) утилити; 6) уровень (FACEIT или зона Premier); 7) роль; 8) рекомендации — 3 конкретных совета с цифрами; 9) потенциал — диапазон, а не точная цифра, с оговоркой. Каждый пункт 2–3 предложения, живой язык, без общих фраз, каждое утверждение опирается на число из данных или "нет данных".
7. Начни ответ строкой "Аналитика создана ИИ на основе публичных данных. Это оценка, а не факт."`; 

export async function generateDynamicPlayerReport(params: {
  player: PlayerProfile;
  profileReport?: PlayerProfileReport | null;
  sourceMode: ReportSourceMode;
  customQuery?: string;
}): Promise<TelemetryReport> {
  const { player, sourceMode, customQuery } = params;
  const normalizedReport: PlayerProfileReport =
    params.profileReport ??
    buildPlayerProfileReport(
      player,
      player.privacy === 'private' ? 'private' : 'ok',
      checkAnomalies
    );

  const angle = pickDynamicReportAngle();
  const baseReport = generateTelemetryReport(player, sourceMode, customQuery);

  if (baseReport.blockedByToxicGuard || baseReport.insufficientData) {
    return {
      ...baseReport,
      angle,
      aiNarrative: buildAngleGroundedSummary(normalizedReport, angle, customQuery),
    };
  }

  const apiKey = getConfiguredGeminiKey();
  if (!apiKey) {
    const groundedSummary = buildAngleGroundedSummary(normalizedReport, angle, customQuery);
    return {
      ...baseReport,
      angle,
      reportSource: 'telemetry_engine',
      aiNarrative: groundedSummary,
      unverifiedNumbers: validateNumbers(groundedSummary, normalizedReport),
    };
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';
  const supportsTemperature =
    !/^(gemini-helium|gemini-4-hydrogen|gemini-4-neon|gemini-4-argon|gemini-4-carbon)$/i.test(
      model
    );

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const promptBody = customQuery?.trim()
      ? `Ракурс подачи: ${angle}.\nВопрос по игроку ${normalizedReport.profile.name}: "${customQuery.trim()}".\n\nФАКТЫ JSON:\n${JSON.stringify(
          normalizedReport,
          null,
          2
        )}`
      : `Ракурс подачи: ${angle}.\n\nФАКТЫ JSON:\n${JSON.stringify(
          normalizedReport,
          null,
          2
        )}`;

    const interactionPromise = ai.interactions.create({
      model,
      system_instruction: SYSTEM_INSTRUCTION,
      input: promptBody,
      ...(supportsTemperature ? { generation_config: { temperature: 0.8 } } : {}),
      store: false,
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 6500)
    );
    const interaction = await Promise.race([interactionPromise, timeoutPromise]);

    const rawText = interaction?.output_text?.trim();
    if (rawText) {
      const cleaned = sanitizeTelemetryCopy(rawText);
      if (cleaned.length >= 24) {
        const unverifiedNumbers = validateNumbers(cleaned, normalizedReport);
        return {
          ...baseReport,
          angle,
          reportSource: 'gemini',
          aiNarrative: cleaned,
          unverifiedNumbers,
          queryAnswer: customQuery?.trim()
            ? {
                question: customQuery.trim(),
                answer: cleaned,
              }
            : baseReport.queryAnswer,
        };
      }
    }

    const fallbackSummary = buildAngleGroundedSummary(normalizedReport, angle, customQuery);
    return {
      ...baseReport,
      angle,
      reportSource: 'telemetry_engine',
      aiNarrative: fallbackSummary,
      geminiError: 'Не удалось сформировать расширенный ИИ-разбор, показана проверенная сводка по данным. Нажмите «Пересоздать отчёт».',
    };
  } catch {
    const fallbackSummary = buildAngleGroundedSummary(normalizedReport, angle, customQuery);
    return {
      ...baseReport,
      angle,
      reportSource: 'telemetry_engine',
      aiNarrative: fallbackSummary,
      geminiError: 'Расширенный ИИ-разбор временно недоступен, показана проверенная сводка по данным. Попробуйте ещё раз.',
    };
  }
}

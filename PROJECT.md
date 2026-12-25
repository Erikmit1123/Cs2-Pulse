# CS2 Pulse — 4-Layer Telemetry Architecture Contract

## 4-Layer Separation of Responsibilities

1. **Layer 1 — Raw Collection (`src/app/api/telemetry/player/route.ts`)**
   - Strictly server-side fetches (`Steam Web API / Community`, `FACEIT API`, `Steam Inventory 730/2`, `Leetify`).
   - Protected by In-Flight Mutex (request deduplication) and `Promise.allSettled` fault isolation (if FACEIT fails, Steam data still succeeds).
   - CS2 hours come **strictly** from `playtime_forever` (`Math.round(playtime_forever / 60)`), never `playtime_2weeks`.

2. **Layer 2 — Caching & Normalization (`src/types/telemetry.ts`, `src/server/metrics.ts`)**
   - Every metric implements `Field<T>`:
     ```ts
     export interface Field<T> {
       value: T | null;
       reason?: Reason;
       source: StrictTelemetrySource;
       updatedAt: string | null;
     }
     ```
   - **Fundamental Rule (`null !== 0`)**: Missing data MUST stay `null` with an explicit `Reason`. Never use `?? 0`, `|| 1`, or synthetic averages to mask missing API fields.

3. **Layer 3 — Deterministic Math & Neutral Anomalies (`src/server/metrics.ts`, `src/server/anomalies.ts`)**
   - Pure TypeScript math only (`safeRatio`, `safePercent`, `MIN_MATCHES_FOR_CONCLUSION = 20`). AI never calculates numbers.
   - `checkAnomalies(report)` emits neutral percentile flags (`info` / `review` only when two p99 thresholds trigger simultaneously on sufficient sample), never cheat accusations.

4. **Layer 4 — Presentation & Narrative Synthesis (`src/server/reportService.ts`, `src/components/ui/FieldValue.tsx`, `src/components/ui/PremierFrame.tsx`)**
   - Gemini receives only the normalized `PlayerProfileReport` JSON and a rotating analytical Angle. It cites `reason` whenever `value === null` and never invents numbers.
   - UI renders `<FieldValue />` plaques (`"Нет данных · [Причина]"` when `null`), three independent mode containers (`Matchmaking Overview`, `FACEIT Competitive`, `Premier Protocol`), and preserves FACEIT Challenger icons untouched.

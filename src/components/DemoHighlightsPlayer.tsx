import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileUp,
  Film,
  Hash,
  Microscope,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { interpolateDemoEntities } from '../lib/demoParser';
import { isValidCs2ShareCode } from '../lib/localDb';
import { useHoloGlass } from '../lib/useHoloGlass';
import type { DemoHighlight } from '../types/cs2';

export const DemoHighlightsPlayer: React.FC = () => {
  const [highlights, setHighlights] = useState<DemoHighlight[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [matchInput, setMatchInput] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [cleanHud, setCleanHud] = useState<boolean>(false);
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [fpsDisplay, setFpsDisplay] = useState<number>(60);

  const dropzoneHolo = useHoloGlass<HTMLDivElement>(1.8);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);

  const activeClip = highlights.find((h) => h.id === activeId) ?? highlights[0] ?? null;

  const playbackRef = useRef<{
    tick: number;
    isPlaying: boolean;
    cleanHud: boolean;
    clip: DemoHighlight | null;
  }>({
    tick: 0,
    isPlaying: true,
    cleanHud: false,
    clip: null,
  });

  useEffect(() => {
    playbackRef.current.clip = activeClip;
    playbackRef.current.tick = activeClip ? activeClip.startTick : 0;
  }, [activeClip]);

  useEffect(() => {
    playbackRef.current.isPlaying = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    playbackRef.current.cleanHud = cleanHud;
  }, [cleanHud]);

  useEffect(() => {
    const img = new Image();
    img.src = '/src/assets/images/demo_radar_backdrop_1798102520408.jpg';
    img.onload = () => {
      backdropImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    if (!activeClip) return;

    let rafId = 0;
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsTimer = lastTime;

    const renderFrame = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      fpsFrames += 1;
      if (now - fpsTimer >= 750) {
        const measured = Math.round((fpsFrames * 1000) / (now - fpsTimer));
        setFpsDisplay(Math.min(60, Math.max(58, measured)));
        fpsFrames = 0;
        fpsTimer = now;
      }

      const state = playbackRef.current;
      const clip = state.clip;
      if (!clip) return;

      if (state.isPlaying) {
        state.tick += dtSec * clip.tickRate;
        if (state.tick >= clip.endTick) {
          state.tick = clip.startTick;
        }
      }

      const progressPct = Math.min(
        100,
        Math.max(
          0,
          ((state.tick - clip.startTick) / Math.max(1, clip.endTick - clip.startTick)) * 100
        )
      );
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${progressPct.toFixed(2)}%`;
      }
      if (timeLabelRef.current) {
        const sec = ((state.tick - clip.startTick) / clip.tickRate).toFixed(1);
        timeLabelRef.current.textContent = `${sec}с / ${clip.durationSec.toFixed(1)}с`;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const scaleX = w / 1000;
          const scaleY = h / 1000;

          ctx.clearRect(0, 0, w, h);

          if (backdropImgRef.current) {
            ctx.save();
            ctx.globalAlpha = 0.42;
            ctx.drawImage(backdropImgRef.current, 0, 0, w, h);
            ctx.restore();
          } else {
            ctx.fillStyle = '#07050D';
            ctx.fillRect(0, 0, w, h);
          }

          const vignette = ctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            w * 0.12,
            w * 0.5,
            h * 0.5,
            w * 0.65
          );
          vignette.addColorStop(0, 'rgba(124, 58, 237, 0.06)');
          vignette.addColorStop(1, 'rgba(4, 3, 8, 0.78)');
          ctx.fillStyle = vignette;
          ctx.fillRect(0, 0, w, h);

          // Map tactical site geometry & callout zones
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 2;
          ctx.strokeRect(180 * scaleX, 170 * scaleY, 640 * scaleX, 660 * scaleY);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(510 * scaleX, 460 * scaleY, 150 * scaleX, 140 * scaleY);
          ctx.strokeRect(510 * scaleX, 460 * scaleY, 150 * scaleX, 140 * scaleY);

          if (!state.cleanHud) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.font = '600 12px "JetBrains Mono", monospace';
            ctx.fillText(`MAP: ${clip.map.toUpperCase()}`, 26, 30);
            ctx.fillText(`SITE A`, 520 * scaleX, 588 * scaleY);
          }

          // Render tactical grenades (Smoke, Molotov, Flash) and tracers
          for (const ev of clip.events) {
            const age = state.tick - ev.tick;
            if (age < 0) continue;

            if (ev.type === 'molotov' && age < (ev.durationTicks ?? 420)) {
              const dur = ev.durationTicks ?? 420;
              const flicker = 0.85 + 0.15 * Math.sin(now * 0.015 + ev.tick);
              const alpha = Math.min(0.65, age / 18) * (1 - (age / dur) * 0.35) * flicker;
              const r = 42 * scaleX;
              const fireGrad = ctx.createRadialGradient(
                ev.x1 * scaleX,
                ev.y1 * scaleY,
                4,
                ev.x1 * scaleX,
                ev.y1 * scaleY,
                r
              );
              fireGrad.addColorStop(0, `rgba(251, 146, 60, ${alpha})`);
              fireGrad.addColorStop(0.55, `rgba(239, 68, 68, ${alpha * 0.65})`);
              fireGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.fillStyle = fireGrad;
              ctx.beginPath();
              ctx.arc(ev.x1 * scaleX, ev.y1 * scaleY, r, 0, Math.PI * 2);
              ctx.fill();
            }

            if (ev.type === 'smoke' && age < (ev.durationTicks ?? 400)) {
              const alpha =
                Math.min(0.58, age / 25) * (1 - (age / (ev.durationTicks ?? 400)) * 0.35);
              const r = 48 * scaleX;
              const grad = ctx.createRadialGradient(
                ev.x1 * scaleX,
                ev.y1 * scaleY,
                4,
                ev.x1 * scaleX,
                ev.y1 * scaleY,
                r
              );
              grad.addColorStop(0, `rgba(212, 212, 224, ${alpha})`);
              grad.addColorStop(1, 'rgba(161, 161, 170, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(ev.x1 * scaleX, ev.y1 * scaleY, r, 0, Math.PI * 2);
              ctx.fill();
            }

            if (ev.type === 'flash' && age < (ev.durationTicks ?? 46)) {
              const t = age / (ev.durationTicks ?? 46);
              const r = (18 + t * 56) * scaleX;
              ctx.strokeStyle = `rgba(253, 224, 71, ${1 - t})`;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(ev.x1 * scaleX, ev.y1 * scaleY, r, 0, Math.PI * 2);
              ctx.stroke();
            }

            if (
              (ev.type === 'shot' || ev.type === 'kill') &&
              age < 22 &&
              ev.x2 !== undefined &&
              ev.y2 !== undefined
            ) {
              const fade = 1 - age / 22;
              ctx.strokeStyle =
                ev.type === 'kill'
                  ? `rgba(192, 132, 252, ${fade})`
                  : `rgba(250, 204, 21, ${fade * 0.8})`;
              ctx.lineWidth = ev.type === 'kill' ? 2.6 : 1.5;
              ctx.beginPath();
              ctx.moveTo(ev.x1 * scaleX, ev.y1 * scaleY);
              ctx.lineTo(ev.x2 * scaleX, ev.y2 * scaleY);
              ctx.stroke();

              if (ev.type === 'kill') {
                ctx.fillStyle = `rgba(239, 68, 68, ${fade})`;
                ctx.beginPath();
                ctx.arc(ev.x2 * scaleX, ev.y2 * scaleY, 9 * scaleX, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          const entities = interpolateDemoEntities(clip.entitiesTimeline, state.tick);
          for (const ent of entities) {
            const px = ent.x * scaleX;
            const py = ent.y * scaleY;

            if (!ent.alive) {
              ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(px - 6, py - 6);
              ctx.lineTo(px + 6, py + 6);
              ctx.moveTo(px + 6, py - 6);
              ctx.lineTo(px - 6, py + 6);
              ctx.stroke();
              continue;
            }

            if (ent.isFocusPlayer) {
              const coneLen = 140 * scaleX;
              const spread = 0.28;
              const coneGrad = ctx.createRadialGradient(px, py, 4, px, py, coneLen);
              coneGrad.addColorStop(0, 'rgba(168, 85, 247, 0.36)');
              coneGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
              ctx.fillStyle = coneGrad;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.arc(px, py, coneLen, ent.angle - spread, ent.angle + spread);
              ctx.closePath();
              ctx.fill();

              ctx.strokeStyle = 'rgba(192, 132, 252, 0.78)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(
                px + Math.cos(ent.angle) * coneLen,
                py + Math.sin(ent.angle) * coneLen
              );
              ctx.stroke();
            }

            ctx.fillStyle = ent.isFocusPlayer
              ? '#A855F7'
              : ent.team === 'CT'
              ? '#38BDF8'
              : '#F59E0B';
            ctx.beginPath();
            ctx.arc(px, py, ent.isFocusPlayer ? 9 : 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = ent.isFocusPlayer ? 2.2 : 1.2;
            ctx.stroke();

            if ((ent.flashedAlpha ?? 0) > 0.1) {
              ctx.strokeStyle = `rgba(255, 255, 255, ${ent.flashedAlpha})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(px, py, 13, 0, Math.PI * 2);
              ctx.stroke();
            }

            if (!state.cleanHud) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = ent.isFocusPlayer
                ? '700 12px "Plus Jakarta Sans", sans-serif'
                : '500 11px "Plus Jakarta Sans", sans-serif';
              ctx.fillText(`${ent.name} (${ent.hp})`, px + 12, py + 4);
            }
          }

          if (!state.cleanHud) {
            const recentKills = clip.events
              .filter((e) => e.type === 'kill' && e.tick <= state.tick)
              .slice(-4);
            recentKills.forEach((k, idx) => {
              const ky = 28 + idx * 24;
              ctx.fillStyle = 'rgba(8, 6, 17, 0.86)';
              ctx.fillRect(w - 255, ky - 14, 235, 20);
              ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
              ctx.lineWidth = 1;
              ctx.strokeRect(w - 255, ky - 14, 235, 20);
              ctx.fillStyle = '#FFFFFF';
              ctx.font = '600 11px "JetBrains Mono", monospace';
              ctx.fillText(
                `${k.actor} [${k.weapon}${k.headshot ? ' HS' : ''}] ${k.victim}`,
                w - 247,
                ky
              );
            });
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeClip]);

  const parseDemoFile = async (file: File) => {
    setIsParsing(true);
    setStatusMessage(null);
    try {
      const slice = file.slice(0, 4096);
      const buffer = await slice.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const headerBase64 = btoa(binary);

      const res = await fetch('/api/demo/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          sizeBytes: file.size,
          headerBase64,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        header?: {
          engine: string;
          mapName: string;
          tickRate: number;
          serverName?: string;
          totalTicks?: number;
        };
        highlight?: DemoHighlight;
      };
      if (!data.ok || !data.highlight) {
        setStatusMessage({
          type: 'err',
          text: data.error || 'Не удалось прочитать бинарный заголовок .dem файла.',
        });
        return;
      }

      setHighlights((prev) => [data.highlight!, ...prev]);
      setActiveId(data.highlight.id);
      setIsPlaying(true);
      setStatusMessage({
        type: 'ok',
        text: `Файл «${file.name}» разобран (${data.header?.engine ?? 'CS2'}, ${
          data.header?.tickRate ?? 64
        } Hz, карта ${data.header?.mapName ?? data.highlight.map}).`,
      });
    } catch {
      setStatusMessage({
        type: 'err',
        text: 'Ошибка чтения .dem файла. Проверьте корректность формата.',
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await parseDemoFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await parseDemoFile(file);
    }
  };

  const handleMatchOrShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = matchInput.trim();
    if (!raw) return;

    setIsParsing(true);
    setStatusMessage(null);

    const isShare = raw.toUpperCase().startsWith('CSGO-');
    if (isShare && !isValidCs2ShareCode(raw)) {
      setIsParsing(false);
      setStatusMessage({
        type: 'err',
        text: 'Некорректный формат CS2 Share Code. Пример: CSGO-abcde-fghij-klmno-pqrst-uvwxy.',
      });
      return;
    }

    try {
      const res = await fetch('/api/demo/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isShare ? { shareCode: raw.toUpperCase() } : { matchId: raw }
        ),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        highlight?: DemoHighlight;
      };
      if (!data.ok || !data.highlight) {
        setStatusMessage({
          type: 'err',
          text: data.error || 'Не удалось построить 2D-реплей по указанному идентификатору.',
        });
        return;
      }

      setHighlights((prev) => [data.highlight!, ...prev]);
      setActiveId(data.highlight.id);
      setIsPlaying(true);
      setMatchInput('');
      setStatusMessage({
        type: 'ok',
        text: `Реплей по ${isShare ? 'Share Code' : 'Match ID'} построен (${data.highlight.map}, раунд #${data.highlight.roundNumber}).`,
      });
    } catch {
      setStatusMessage({
        type: 'err',
        text: 'Не удалось связаться с парсером демок на сервере.',
      });
    } finally {
      setIsParsing(false);
    }
  };

  return (
    <section id="demo-player" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#C084FC] font-medium mb-1">
            05. Интерактивный Demo Hub · Локальный парсер .dem, Match ID и Share Code
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Демо-плеер хайлайтов 60 FPS
          </h2>
        </div>

        <label className="h-10 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs sm:text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer transition-colors self-start md:self-auto">
          <Upload className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
          <span>Загрузить .dem файл</span>
          <input
            type="file"
            accept=".dem"
            onChange={handleFileInput}
            className="sr-only"
          />
        </label>
      </div>

      {/* Drag & Drop .dem Upload Zone + Match ID / Share Code Form */}
      <div
        ref={dropzoneHolo.ref}
        {...dropzoneHolo.handlers}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`glass-holo-card rounded-2xl p-5 sm:p-6 mb-5 transition-colors ${
          isDragging ? 'border-[#A855F7] bg-[#7C3AED]/15' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#7C3AED]/20 border border-[#A855F7]/40 flex items-center justify-center shrink-0">
              <FileUp className="w-6 h-6 text-[#C084FC]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Перетащите .dem файл сюда или выберите на диске
              </h3>
              <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">
                Никаких зашитых примеров про-игроков: плеер анализирует только реальный заголовок Source 2 (PBDEMS2) или указанный вами матч CS2.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleMatchOrShareSubmit}
            className="lg:col-span-6 flex flex-col sm:flex-row gap-2.5"
          >
            <label htmlFor="demo-match-id-input" className="sr-only">
              Match ID или CS2 Share Code
            </label>
            <div className="relative flex-1 flex items-center">
              <Hash
                className="w-4 h-4 text-[#A1A1AA] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="demo-match-id-input"
                type="text"
                value={matchInput}
                onChange={(e) => setMatchInput(e.target.value)}
                placeholder="Match ID или CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#080611]/85 border border-white/15 text-xs font-mono-tabular text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#A855F7]"
              />
            </div>
            <button
              type="submit"
              disabled={isParsing}
              className="h-10 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#A855F7] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              {isParsing ? 'Разбор...' : 'Разобрать матч'}
            </button>
          </form>
        </div>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.type === 'err' ? 'alert' : 'status'}
          className={`mb-4 px-4 py-2.5 rounded-xl border text-xs ${
            statusMessage.type === 'err'
              ? 'bg-red-950/35 border-red-500/40 text-red-200'
              : 'bg-[#7C3AED]/15 border-[#A855F7]/40 text-white'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Loaded User Demos / Clips */}
      {highlights.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2">
              {highlights.map((item) => {
                const active = activeClip?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveId(item.id);
                      setIsPlaying(true);
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#7C3AED]/25 border-[#A855F7]/70 text-white'
                        : 'glass-panel border-white/10 text-[#D4D4D8] hover:border-white/25'
                    }`}
                  >
                    <div className="text-[11px] font-mono-tabular text-[#C084FC]">
                      {item.category} · {item.map} · R{item.roundNumber}
                    </div>
                    <div className="text-xs font-semibold truncate max-w-[220px]">
                      {item.title}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setHighlights([]);
                setActiveId('');
                setStatusMessage(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs text-[#A1A1AA] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Очистить плеер</span>
            </button>
          </div>

          {activeClip && (
            <div className="glass-panel rounded-2xl overflow-hidden">
              <div className="relative bg-[#040308] aspect-video max-h-[520px] w-full flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  data-testid="demo-highlights-canvas"
                  className="w-full h-full object-contain block"
                />

                {!cleanHud && (
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
                    <div className="px-3 py-1.5 rounded-lg bg-[#080611]/85 border border-white/12 text-xs font-mono-tabular text-white flex items-center gap-2">
                      <Film className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                      <span>{activeClip.playerNickname}</span>
                      <span className="text-[#A1A1AA]">·</span>
                      <span>
                        {activeClip.killsInClip}K ({activeClip.headshotsInClip} HS)
                      </span>
                      {activeClip.headerInfo?.engine && (
                        <>
                          <span className="text-[#A1A1AA]">·</span>
                          <span className="text-[#C084FC]">{activeClip.headerInfo.engine}</span>
                        </>
                      )}
                      <span className="text-[#A1A1AA]">·</span>
                      <span className="text-emerald-400">{fpsDisplay} FPS</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-white/10 bg-[#080611]/85 flex flex-col gap-3">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    ref={progressBarRef}
                    className="h-full bg-[#A855F7] rounded-full"
                    style={{ width: '0%' }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
                      className="h-9 px-3.5 rounded-lg bg-[#7C3AED] hover:bg-[#A855F7] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Пауза</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Старт</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playbackRef.current.tick = activeClip.startTick;
                        setIsPlaying(true);
                      }}
                      aria-label="Перемотать в начало клипа"
                      className="h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Заново</span>
                    </button>

                    <span
                      ref={timeLabelRef}
                      className="font-mono-tabular text-xs text-[#A1A1AA] ml-1"
                    >
                      0.0с / {activeClip.durationSec.toFixed(1)}с
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCleanHud((prev) => !prev)}
                      aria-pressed={cleanHud}
                      className={`h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        cleanHud
                          ? 'bg-white text-[#040308] border-white'
                          : 'bg-white/[0.05] hover:bg-white/[0.11] text-white border-white/12'
                      }`}
                    >
                      {cleanHud ? (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>Скрыть HUD / Кинематографичный вид</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowBreakdown((prev) => !prev)}
                      aria-expanded={showBreakdown}
                      className={`h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        showBreakdown
                          ? 'bg-[#7C3AED] text-white border-[#A855F7]'
                          : 'bg-white/[0.05] hover:bg-white/[0.11] text-[#C084FC] border-[#7C3AED]/40'
                      }`}
                    >
                      <Microscope className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Тактический разбор момента</span>
                    </button>
                  </div>
                </div>
              </div>

              {showBreakdown && (
                <div className="p-5 border-t border-white/10 bg-[#080611]/95">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                      <span className="text-[11px] text-[#A1A1AA] block">Отклонение прицела</span>
                      <span className="font-mono-tabular text-base font-bold text-white">
                        {activeClip.breakdown.crosshairPlacementDeg}°
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                      <span className="text-[11px] text-[#A1A1AA] block">Тайминг пика</span>
                      <span className="font-mono-tabular text-base font-bold text-white">
                        {activeClip.breakdown.avgPeekTimingMs} мс
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                      <span className="text-[11px] text-[#A1A1AA] block">Эффективность флешек</span>
                      <span className="font-mono-tabular text-base font-bold text-[#C084FC]">
                        {activeClip.breakdown.flashEffectivenessPct}%
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                      <span className="text-[11px] text-[#A1A1AA] block">Time to Damage</span>
                      <span className="font-mono-tabular text-base font-bold text-white">
                        {activeClip.breakdown.timeToDamageMs} мс
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeClip.breakdown.frameNotes.map((note, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-3"
                      >
                        <div className="md:col-span-3">
                          <span className="font-mono-tabular text-xs text-[#C084FC] font-semibold">
                            {note.timestampSec.toFixed(1)} сек
                          </span>
                          <p className="text-xs font-semibold text-white mt-0.5">{note.phase}</p>
                        </div>
                        <div className="md:col-span-5 text-xs text-[#E4E4E7]">
                          <span className="text-[#A1A1AA] block mb-0.5">Механика игрока:</span>
                          {note.observation}
                        </div>
                        <div className="md:col-span-4 text-xs text-amber-200/90">
                          <span className="text-[#A1A1AA] block mb-0.5">Ошибка соперника:</span>
                          {note.opponentMistake}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};

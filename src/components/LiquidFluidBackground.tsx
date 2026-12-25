import React, { useEffect, useRef } from 'react';

interface FluidBlob {
  xPhase: number;
  yPhase: number;
  xFreq: number;
  yFreq: number;
  orbitX: number;
  orbitY: number;
  radiusRatio: number;
  color: string;
  alpha: number;
}

const FLUID_BLOBS: readonly FluidBlob[] = [
  {
    xPhase: 0.4,
    yPhase: 0.7,
    xFreq: 0.00022,
    yFreq: 0.00017,
    orbitX: 0.32,
    orbitY: 0.28,
    radiusRatio: 0.52,
    color: '#7C3AED', // Electric Violet
    alpha: 0.52,
  },
  {
    xPhase: 2.3,
    yPhase: 1.1,
    xFreq: 0.00018,
    yFreq: 0.00024,
    orbitX: 0.36,
    orbitY: 0.32,
    radiusRatio: 0.46,
    color: '#4F46E5', // Neon Indigo
    alpha: 0.48,
  },
  {
    xPhase: 4.1,
    yPhase: 3.4,
    xFreq: 0.00025,
    yFreq: 0.00019,
    orbitX: 0.34,
    orbitY: 0.36,
    radiusRatio: 0.40,
    color: '#C026D3', // Cyber Magenta
    alpha: 0.38,
  },
  {
    xPhase: 5.5,
    yPhase: 4.6,
    xFreq: 0.00014,
    yFreq: 0.00015,
    orbitX: 0.24,
    orbitY: 0.26,
    radiusRatio: 0.62,
    color: '#1E1B4B', // Deep Midnight Ultramarine
    alpha: 0.85,
  },
];

export const LiquidFluidBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      // Half-resolution GPU-composited surface gives buttery 60-120 FPS fluid interpolation
      const w = Math.max(360, Math.round(window.innerWidth * 0.5));
      const h = Math.max(280, Math.round(window.innerHeight * 0.5));
      width = w;
      height = h;
      canvas.width = w;
      canvas.height = h;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const drawFrame = (timeMs: number) => {
      const gradBg = ctx.createLinearGradient(0, 0, width, height);
      gradBg.addColorStop(0, '#040308');
      gradBg.addColorStop(0.5, '#080611');
      gradBg.addColorStop(1, '#040308');
      ctx.fillStyle = gradBg;
      ctx.fillRect(0, 0, width, height);

      const minDim = Math.max(width, height);
      const t = reducedMotion ? 2400 : timeMs;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const blob of FLUID_BLOBS) {
        const cx = width * (0.5 + blob.orbitX * Math.sin(t * blob.xFreq + blob.xPhase));
        const cy = height * (0.46 + blob.orbitY * Math.cos(t * blob.yFreq + blob.yPhase));
        const pulse = 1 + 0.08 * Math.sin(t * 0.0003 + blob.xPhase);
        const r = minDim * blob.radiusRatio * pulse;

        const radial = ctx.createRadialGradient(cx, cy, r * 0.04, cx, cy, r);
        radial.addColorStop(0, hexToRgba(blob.color, blob.alpha));
        radial.addColorStop(0.35, hexToRgba(blob.color, blob.alpha * 0.62));
        radial.addColorStop(0.7, hexToRgba(blob.color, blob.alpha * 0.18));
        radial.addColorStop(1, 'rgba(4, 3, 8, 0)');

        ctx.fillStyle = radial;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (!reducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (reducedMotion) {
      drawFrame(2400);
    } else {
      animId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#040308]"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        data-testid="liquid-fluid-canvas"
        className="w-full h-full block"
        style={{
          transform: 'translate3d(0, 0, 0) scale(1.12)',
          filter: 'blur(112px) saturate(145%)',
          willChange: 'transform',
        }}
      />
      {/* Delicate top atmospheric violet bloom + clean readability vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 68% 18%, rgba(124, 58, 237, 0.16), transparent 65%), linear-gradient(180deg, rgba(4,3,8,0.12) 0%, rgba(4,3,8,0.38) 100%)',
        }}
      />
    </div>
  );
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

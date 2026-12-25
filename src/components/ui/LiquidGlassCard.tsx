import React from 'react';
import { useHoloGlass } from '../../lib/useHoloGlass';

interface LiquidGlassCardProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  accentBorderColor?: string;
  accentGlowColor?: string;
  shimmer?: boolean;
  style?: React.CSSProperties;
  testId?: string;
  premierTierId?: string;
}

export const LiquidGlassCard: React.FC<LiquidGlassCardProps> = ({
  children,
  className = '',
  maxTiltDeg = 2.4,
  accentBorderColor,
  accentGlowColor,
  shimmer = false,
  style,
  testId,
  premierTierId,
}) => {
  const holo = useHoloGlass<HTMLDivElement>(maxTiltDeg);

  const computedStyle: React.CSSProperties = {
    ...(accentBorderColor ? { borderColor: accentBorderColor } : {}),
    ...(accentGlowColor
      ? {
          boxShadow: `0 0 52px -12px ${accentGlowColor}, inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)`,
        }
      : {}),
    ...style,
  };

  return (
    <div
      ref={holo.ref}
      {...holo.handlers}
      data-testid={testId}
      data-premier-tier={premierTierId}
      className={`glass-holo-card rounded-2xl ${shimmer ? 'premier-gold-shimmer' : ''} ${className}`}
      style={computedStyle}
    >
      {children}
    </div>
  );
};

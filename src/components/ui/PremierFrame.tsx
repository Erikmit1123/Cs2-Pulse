import React from 'react';
import { getPremierTier } from '../../lib/ranks';
import { REASON_LABELS, type Reason, type TelemetryMetricStatus } from '../../types/telemetry';

interface PremierFrameProps {
  rating: number | null;
  status?: TelemetryMetricStatus;
  reason?: Reason;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PremierFrame: React.FC<PremierFrameProps> = ({
  rating,
  status,
  reason,
  size = 'md',
  className = '',
}) => {
  const sizeClasses =
    size === 'sm'
      ? 'h-7 px-2.5 text-xs gap-1.5'
      : size === 'lg'
      ? 'h-11 px-4 text-lg gap-2.5'
      : 'h-8 px-3 text-sm gap-2';

  if (rating === null || Number.isNaN(rating)) {
    const resolvedReason: Reason =
      reason ?? (status === 'PRIVATE' ? 'private_profile' : 'not_calibrated');
    const fullMessage = `Нет данных · ${REASON_LABELS[resolvedReason]}`;
    const labelText =
      size === 'sm'
        ? resolvedReason === 'private_profile'
          ? 'Premier: скрыт'
          : resolvedReason === 'not_calibrated'
          ? 'Premier: <10 побед'
          : 'Нет данных'
        : fullMessage;
    const unrankedSizeClasses =
      size === 'sm'
        ? 'min-h-7 px-2.5 py-1 text-xs gap-1.5'
        : size === 'lg'
        ? 'min-h-11 px-4 py-2 text-sm sm:text-base gap-2.5'
        : 'min-h-8 px-3 py-1.5 text-xs sm:text-sm gap-2';

    return (
      <div
        data-testid="premier-frame"
        data-premier-status={status ?? 'UNRANKED'}
        data-premier-reason={resolvedReason}
        className={`inline-flex items-center relative select-none overflow-hidden rounded-md text-[#D4D4D8] max-w-full ${unrankedSizeClasses} ${className}`}
        style={{
          background:
            'linear-gradient(108deg, rgba(14,14,22,0.9) 0%, rgba(138, 142, 148, 0.25) 100%)',
          border: '1px solid rgba(138, 142, 148, 0.45)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.16), 0 0 18px -6px rgba(138, 142, 148, 0.25)',
        }}
        title={fullMessage}
        aria-label={fullMessage}
      >
        <svg
          viewBox="0 0 18 22"
          className={size === 'lg' ? 'w-4 h-5 shrink-0' : 'w-3 h-4 shrink-0'}
          aria-hidden="true"
        >
          <polygon points="3,2 8,2 5,20 0,20" fill="#8A8E94" />
          <polygon points="10,2 15,2 12,20 7,20" fill="#B4B8BE" opacity="0.7" />
        </svg>
        <span className="font-mono-tabular font-semibold tracking-tight leading-snug">
          {labelText}
        </span>
      </div>
    );
  }

  const tier = getPremierTier(rating);
  const commaIdx = tier.formattedRating.indexOf(',');
  const mainPart =
    commaIdx > 0 ? tier.formattedRating.slice(0, commaIdx) : tier.formattedRating;
  const subPart = commaIdx > 0 ? tier.formattedRating.slice(commaIdx) : '';

  return (
    <div
      data-testid="premier-frame"
      data-premier-tier={tier.id}
      data-premier-status="VERIFIED"
      className={`inline-flex items-center relative select-none overflow-hidden rounded-md ${
        tier.hasMicroShimmer ? 'premier-gold-shimmer' : ''
      } ${sizeClasses} ${className}`}
      style={{
        background: `linear-gradient(108deg, rgba(16,14,24,0.92) 0%, ${tier.glowColor} 100%)`,
        border: `1px solid ${tier.borderColor}`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.2), 0 0 22px -6px ${tier.glowColor}`,
      }}
      title={`Premier CS2: ${tier.formattedRating} (${tier.label})`}
      aria-label={`Рейтинг Premier CS2: ${tier.formattedRating}`}
    >
      <svg
        viewBox="0 0 18 22"
        className={size === 'lg' ? 'w-4 h-5 shrink-0' : 'w-3 h-4 shrink-0'}
        aria-hidden="true"
      >
        <polygon points="3,2 8,2 5,20 0,20" fill={tier.primaryColor} />
        <polygon points="10,2 15,2 12,20 7,20" fill={tier.secondaryColor} opacity="0.9" />
      </svg>

      <div className="font-mono-tabular font-bold tracking-tight leading-none flex items-baseline">
        <span style={{ color: tier.secondaryColor }}>{mainPart}</span>
        {subPart && (
          <span
            className={size === 'lg' ? 'text-xs opacity-85' : 'text-[0.72em] opacity-80'}
            style={{ color: tier.primaryColor }}
          >
            {subPart}
          </span>
        )}
      </div>
    </div>
  );
};

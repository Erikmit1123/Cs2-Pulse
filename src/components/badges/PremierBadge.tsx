import React from 'react';
import type { Reason, TelemetryMetricStatus } from '../../types/telemetry';
import { PremierFrame } from '../ui/PremierFrame';

interface PremierBadgeProps {
  rating: number | null;
  status?: TelemetryMetricStatus;
  reason?: Reason;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PremierBadge: React.FC<PremierBadgeProps> = ({
  rating,
  status,
  reason,
  size = 'md',
  className = '',
}) => {
  return (
    <PremierFrame
      rating={rating}
      status={status}
      reason={reason}
      size={size}
      className={className}
    />
  );
};

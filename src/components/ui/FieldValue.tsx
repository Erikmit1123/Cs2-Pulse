import React from 'react';
import { REASON_LABELS, type Field } from '../../types/telemetry';

interface FieldValueProps<T> {
  field: Field<T>;
  format?: (value: T) => React.ReactNode;
  suffix?: React.ReactNode;
  valueClassName?: string;
  className?: string;
  testId?: string;
  compact?: boolean;
}

export function FieldValue<T>({
  field,
  format,
  suffix,
  valueClassName = 'text-2xl font-bold text-white',
  className = '',
  testId,
  compact = false,
}: FieldValueProps<T>) {
  if (field.value !== null && field.value !== undefined) {
    return (
      <span
        data-testid={testId}
        data-field-source={field.source}
        className={`font-mono-tabular inline-flex items-baseline gap-1 ${valueClassName} ${className}`}
      >
        <span>{format ? format(field.value) : String(field.value)}</span>
        {suffix}
      </span>
    );
  }

  const reasonKey = field.reason ?? 'source_no_field';
  const reasonLabel = REASON_LABELS[reasonKey];

  return (
    <span
      data-testid={testId}
      data-field-null="true"
      data-field-reason={reasonKey}
      title={`Нет данных · ${reasonLabel} (источник: ${field.source})`}
      aria-label={`Нет данных: ${reasonLabel}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs text-[#D4D4D8] backdrop-blur-md leading-snug max-w-full ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#A855F7]/80 shrink-0" aria-hidden="true" />
      <span className={compact ? 'truncate' : ''}>
        Нет данных · <span className="text-[#A1A1AA]">{reasonLabel}</span>
      </span>
    </span>
  );
}

import React from 'react';
import type { SeverityLevel } from '@shared/types';
import { AlertTriangleIcon, CheckCircleIcon } from './Icons';

interface SeverityBadgeProps {
  level: SeverityLevel;
  label?: string;
}

const STYLES: Record<SeverityLevel, { text: string; defaultLabel: string; dot: string }> = {
  critical: { text: 'text-redline', defaultLabel: 'Crítico', dot: 'bg-redline' },
  warning: { text: 'text-amber', defaultLabel: 'Atenção', dot: 'bg-amber' },
  ok: { text: 'text-go', defaultLabel: 'Normal', dot: 'bg-go' },
  info: { text: 'text-ice', defaultLabel: 'Info', dot: 'bg-ice' },
  unsupported: { text: 'text-muted', defaultLabel: 'Não suportado', dot: 'bg-muted' }
};

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ level, label }) => {
  const cfg = STYLES[level];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${cfg.text}`}>
      {level === 'critical' ? (
        <AlertTriangleIcon className="w-3.5 h-3.5" />
      ) : level === 'ok' ? (
        <CheckCircleIcon className="w-3.5 h-3.5" />
      ) : (
        <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
      )}
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  );
};

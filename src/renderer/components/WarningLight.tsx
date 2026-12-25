import React from 'react';
import type { SeverityLevel } from '@shared/types';

interface WarningLightProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  level?: Extract<SeverityLevel, 'critical' | 'warning' | 'ok' | 'info'>;
}

export const WarningLight: React.FC<WarningLightProps> = ({
  icon,
  label,
  active = false,
  level = 'warning'
}) => {
  const activeColor: Record<NonNullable<WarningLightProps['level']>, string> = {
    critical: 'border-redline/60 bg-redline/10 text-redline',
    warning: 'border-amber/60 bg-amber/10 text-amber',
    ok: 'border-go/50 bg-go/10 text-go',
    info: 'border-ice/50 bg-ice/10 text-ice'
  };

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 border text-[13px] font-semibold ${
        active ? activeColor[level] : 'border-steel bg-carbon text-muted'
      }`}
    >
      {icon}
      <span>{label}</span>
    </div>
  );
};

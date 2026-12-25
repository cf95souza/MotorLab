import React from 'react';

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  accent?: 'none' | 'redline' | 'go' | 'amber' | 'ice';
  chamfered?: boolean;
}

const ACCENT_BORDER: Record<NonNullable<PanelProps['accent']>, string> = {
  none: 'bg-steel',
  redline: 'bg-redline',
  go: 'bg-go',
  amber: 'bg-amber',
  ice: 'bg-ice'
};

export const Panel: React.FC<PanelProps> = ({
  children,
  className = '',
  accent = 'none',
  chamfered = true
}) => {
  if (!chamfered) {
    return (
      <div className={`border border-steel bg-carbon ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <div className={`p-px chamfer-panel ${ACCENT_BORDER[accent]} ${className}`}>
      <div className="h-full w-full bg-carbon chamfer-panel">
        {children}
      </div>
    </div>
  );
};

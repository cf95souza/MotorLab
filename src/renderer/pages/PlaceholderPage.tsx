import React from 'react';
import { Panel } from '../components/Panel';
import { Button } from '../components/Button';

interface PlaceholderPageProps {
  title: string;
  subtitle: string;
  phaseNote: string;
  actionLabel: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  title,
  subtitle,
  phaseNote,
  actionLabel
}) => {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            {title}
          </h1>
          <p className="text-[13px] text-muted">{subtitle}</p>
        </div>
        <Button variant="primary" disabled>
          {actionLabel}
        </Button>
      </div>

      <Panel>
        <div className="p-6 space-y-2">
          <div className="font-display font-bold text-[24px] text-chrome">
            Estrutura pronta na Fundação
          </div>
          <p className="text-[14px] text-muted">{phaseNote}</p>
        </div>
      </Panel>
    </div>
  );
};

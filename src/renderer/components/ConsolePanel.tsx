import React from 'react';
import { LockIcon, TerminalIcon } from './Icons';

export interface ConsoleEntry {
  id: string;
  direction: 'tx' | 'rx' | 'system';
  text: string;
}

interface ConsolePanelProps {
  entries: ConsoleEntry[];
  readOnlyNotice?: string;
}

export const ConsolePanel: React.FC<ConsolePanelProps> = ({
  entries,
  readOnlyNotice = 'Modo somente leitura ativo. Comandos de escrita bloqueados até a Fase 6.'
}) => {
  return (
    <div className="border border-steel bg-[#0D0F12] p-4">
      <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-steel/70">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-muted">
          <TerminalIcon className="w-4 h-4 text-ice" />
          <span>Console AT/OBD</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-go">
          <LockIcon className="w-3.5 h-3.5" />
          {readOnlyNotice}
        </span>
      </div>
      <div className="font-mono text-[13px] leading-6 space-y-0.5 max-h-44 overflow-y-auto">
        {entries.length === 0 ? (
          <div className="text-muted">Nenhuma troca registrada nesta sessão.</div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className={
                entry.direction === 'tx'
                  ? 'text-ice'
                  : entry.direction === 'rx'
                  ? 'text-chrome'
                  : 'text-muted'
              }
            >
              {entry.direction === 'tx' ? `> ${entry.text}` : entry.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

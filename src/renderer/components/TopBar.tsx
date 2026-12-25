import React from 'react';
import type { ConnectionState, NavTabId, UserRole } from '@shared/types';

interface TopBarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  connectionState: ConnectionState;
  connectionLabel: string;
  onToggleSimulator: () => void;
  userRole?: UserRole;
  userName?: string;
}

const TABS: { id: NavTabId; label: string; attendantHidden?: boolean }[] = [
  { id: 'painel', label: 'Painel' },
  { id: 'veiculos', label: 'Veículos' },
  { id: 'cockpit', label: 'Cockpit', attendantHidden: true },
  { id: 'diagnostico', label: 'Diagnóstico', attendantHidden: true },
  { id: 'garagem', label: 'Garagem' },
  { id: 'manutencao', label: 'Manutenção', attendantHidden: true },
  { id: 'os', label: 'Ordens de serviço' },
  { id: 'laudos', label: 'Laudos' }
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  connectionState,
  connectionLabel,
  onToggleSimulator,
  userRole = 'owner',
  userName
}) => {
  const dotColor =
    connectionState === 'connected'
      ? 'bg-go'
      : connectionState === 'simulator'
      ? 'bg-ice'
      : connectionState === 'connecting'
      ? 'bg-amber'
      : 'bg-redline';

  const textColor =
    connectionState === 'connected'
      ? 'text-go'
      : connectionState === 'simulator'
      ? 'text-ice'
      : connectionState === 'connecting'
      ? 'text-amber'
      : 'text-muted';

  return (
    <header className="bg-asphalt border-b-2 border-redline select-none">
      <div className="flex items-center justify-between px-6 h-14">
        <div className="flex items-center gap-6">
          <span className="font-display font-bold text-[24px] tracking-wider text-chrome uppercase">
            MOTORLAB
          </span>

          <nav className="flex items-center gap-1" aria-label="Navegação principal">
            {TABS.filter((t) => !(userRole === 'attendant' && t.attendantHidden)).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`px-3.5 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-steel/70 text-chrome'
                      : 'text-muted hover:text-chrome hover:bg-steel/30'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {userName && (
            <button
              type="button"
              onClick={() => onSelectTab('painel')}
              className="text-[12px] text-muted hover:text-chrome cursor-pointer"
            >
              {userName}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSimulator}
            title="Alternar Simulador OBD"
            className={`flex items-center gap-2 px-3 py-1.5 border border-steel bg-carbon hover:border-chrome/40 text-[13px] font-semibold cursor-pointer ${textColor}`}
          >
            <span className={`w-2 h-2 rounded-full ${dotColor}`} />
            <span>{connectionLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

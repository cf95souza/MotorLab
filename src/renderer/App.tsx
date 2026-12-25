import React, { useEffect, useState } from 'react';
import type {
  CockpitSnapshot,
  DatabaseStatusInfo,
  NavTabId,
  ObdStatusInfo,
  UserInfo,
  VehicleRow
} from '@shared/types';
import { TopBar } from './components/TopBar';
import { ConnectionModal } from './components/ConnectionModal';
import { PainelPage } from './pages/PainelPage';
import { CockpitPage } from './pages/CockpitPage';
import { VeiculosPage } from './pages/VeiculosPage';
import { DiagnosticoPage } from './pages/DiagnosticoPage';
import { GaragemPage } from './pages/GaragemPage';
import { ManutencaoPage } from './pages/ManutencaoPage';
import { OrdensServicoPage } from './pages/OrdensServicoPage';
import { LaudosPage } from './pages/LaudosPage';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTabId>('painel');
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [activeVehicle, setActiveVehicle] = useState<VehicleRow | null>(null);
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);
  const [obdStatus, setObdStatus] = useState<ObdStatusInfo>({
    state: 'disconnected',
    transportId: null,
    portPath: null,
    baudRate: null,
    adapterName: null,
    protocol: null,
    hasRealFixture: false,
    supportedPids: [],
    lastError: null
  });
  const [snapshot, setSnapshot] = useState<CockpitSnapshot | null>(null);
  const [history, setHistory] = useState<CockpitSnapshot[]>([]);
  const [appVersion, setAppVersion] = useState<string>('0.1.0');
  const [dbStatus, setDbStatus] = useState<DatabaseStatusInfo | null>(null);

  useEffect(() => {
    window.motorlab?.getAppInfo().then((info) => setAppVersion(info.version)).catch(() => {});
    window.motorlab?.getDatabaseStatus().then(setDbStatus).catch(() => {});
    window.motorlab?.getObdStatus().then(setObdStatus).catch(() => {});
    window.motorlab?.getCurrentUser().then(setCurrentUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (obdStatus.state !== 'simulator' && obdStatus.state !== 'connected') {
      setSnapshot(null);
      setHistory([]);
      return;
    }

    let active = true;
    const pollLoop = async () => {
      while (active) {
        try {
          const next = await window.motorlab?.readCockpit();
          if (active && next) {
            setSnapshot(next);
            setHistory((prev) => [...prev.slice(-79), next]);
          }
        } catch {
          if (!active) break;
          await window.motorlab
            ?.getObdStatus()
            .then((st) => {
              if (active) setObdStatus(st);
            })
            .catch(() => {});
        }
        if (active) {
          await new Promise((r) => setTimeout(r, 120));
        }
      }
    };

    void pollLoop();
    return () => {
      active = false;
    };
  }, [obdStatus.state]);

  const handleBackupNow = async () => {
    if (!window.motorlab) return;
    await window.motorlab.createManualBackup();
    const updated = await window.motorlab.getDatabaseStatus();
    setDbStatus(updated);
  };

  const voltText =
    snapshot?.batteryVolts !== null && snapshot?.batteryVolts !== undefined
      ? ` · ${snapshot.batteryVolts.toFixed(1).replace('.', ',')} V`
      : '';

  const connectionLabel =
    obdStatus.state === 'simulator'
      ? `Simulador ativo${voltText}`
      : obdStatus.state === 'connected'
      ? `${obdStatus.portPath ?? 'COM'} conectado${voltText}`
      : 'Sem adaptador (conectar)';

  return (
    <div className="min-h-screen flex flex-col bg-carbon-weave text-chrome">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        connectionState={obdStatus.state}
        connectionLabel={connectionLabel}
        onToggleSimulator={() => setConnectionOpen(true)}
        userRole={currentUser?.role}
        userName={currentUser?.name}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'painel' && (
          <PainelPage
            currentUser={currentUser}
            onUserChange={(u) => {
              setCurrentUser(u);
              if (u.role === 'attendant' && ['cockpit', 'diagnostico', 'manutencao'].includes(activeTab)) {
                setActiveTab('painel');
              }
            }}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'veiculos' && (
          <VeiculosPage
            connectionState={obdStatus.state}
            activeVehicle={activeVehicle}
            onSelectVehicle={setActiveVehicle}
            onGoToDiagnostico={() => setActiveTab('diagnostico')}
          />
        )}
        {activeTab === 'cockpit' && (
          <CockpitPage
            connectionState={obdStatus.state}
            snapshot={snapshot}
            history={history}
            onOpenConnection={() => setConnectionOpen(true)}
          />
        )}
        {activeTab === 'diagnostico' && (
          <DiagnosticoPage
            connectionState={obdStatus.state}
            activeVehicle={activeVehicle}
          />
        )}
        {activeTab === 'garagem' && (
          <GaragemPage
            activeVehicle={activeVehicle}
            onSelectVehicle={setActiveVehicle}
          />
        )}
        {activeTab === 'manutencao' && <ManutencaoPage activeVehicle={activeVehicle} />}
        {activeTab === 'os' && (
          <OrdensServicoPage
            activeVehicle={activeVehicle}
            onGoToLaudos={() => setActiveTab('laudos')}
          />
        )}
        {activeTab === 'laudos' && (
          <LaudosPage activeVehicle={activeVehicle} connectionState={obdStatus.state} />
        )}
      </main>

      <footer className="border-t border-steel/60 bg-asphalt/80 px-6 py-2 text-[12px] text-muted flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span>MotorLab v{appVersion} · Fase 6 (Serviço e Comandos)</span>
          {activeVehicle && (
            <span className="text-chrome font-semibold">Box: {activeVehicle.plate}</span>
          )}
          {dbStatus && (
            <span>
              SQLite v{dbStatus.schemaVersion} · {dbStatus.backups.length} backup(s)
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleBackupNow}
            className="text-ice hover:underline cursor-pointer"
          >
            Fazer backup agora
          </button>
          <span>Modo somente leitura ativo</span>
        </div>
      </footer>

      <ConnectionModal
        open={connectionOpen}
        status={obdStatus}
        onClose={() => setConnectionOpen(false)}
        onStatusChange={setObdStatus}
      />
    </div>
  );
};

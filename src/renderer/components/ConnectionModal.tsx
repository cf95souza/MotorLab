import React, { useEffect, useState } from 'react';
import type { AdapterQualityReport, ComPortInfo, ObdStatusInfo } from '@shared/types';
import { Button } from './Button';
import { SeverityBadge } from './SeverityBadge';

interface ConnectionModalProps {
  open: boolean;
  status: ObdStatusInfo;
  onClose: () => void;
  onStatusChange: (status: ObdStatusInfo) => void;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  open,
  status,
  onClose,
  onStatusChange
}) => {
  const [ports, setPorts] = useState<ComPortInfo[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>('');
  const [baudRate, setBaudRate] = useState<number>(38400);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quality, setQuality] = useState<AdapterQualityReport | null>(null);

  const refreshPorts = async () => {
    try {
      const list = await window.motorlab?.listComPorts();
      if (list) {
        setPorts(list);
        if (list.length > 0 && !selectedPort) {
          setSelectedPort(list[0].path);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar portas COM.');
    }
  };

  useEffect(() => {
    if (open) {
      setError(status.lastError);
      void refreshPorts();
    }
  }, [open]);

  if (!open) return null;

  const handleConnectSerial = async () => {
    if (!selectedPort || !window.motorlab) return;
    setBusy(true);
    setError(null);
    setQuality(null);
    try {
      const next = await window.motorlab.connectSerial(selectedPort, baudRate);
      onStatusChange(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na conexão serial.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectSimulator = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setError(null);
    setQuality(null);
    try {
      const next = await window.motorlab.connectSimulator();
      onStatusChange(next);
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    try {
      const next = await window.motorlab.disconnectObd();
      onStatusChange(next);
      setQuality(null);
    } finally {
      setBusy(false);
    }
  };

  const handleQualityTest = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setError(null);
    try {
      const report = await window.motorlab.runAdapterQualityTest();
      setQuality(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao testar adaptador.');
    } finally {
      setBusy(false);
    }
  };

  const isConnected = status.state === 'connected' || status.state === 'simulator';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl border border-steel bg-carbon p-6 chamfer-panel space-y-5">
        <div className="flex items-center justify-between border-b border-steel pb-3">
          <div>
            <h2 className="font-display font-bold text-[24px] text-chrome">
              Conexão ELM327 / Simulador
            </h2>
            <p className="text-[13px] text-muted">
              Portas COM Bluetooth/USB, protocolo e teste de qualidade do adaptador
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>

        {error && (
          <div className="border border-redline/60 bg-redline/10 px-4 py-2.5 text-[13px] text-redline">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-steel bg-asphalt/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-chrome">Adaptador físico (COM)</span>
              <button
                type="button"
                onClick={refreshPorts}
                className="text-[12px] text-ice hover:underline cursor-pointer"
              >
                Atualizar portas
              </button>
            </div>

            {ports.length === 0 ? (
              <div className="text-[13px] text-muted py-2">
                Nenhuma porta COM encontrada no Windows.
              </div>
            ) : (
              <select
                value={selectedPort}
                onChange={(e) => setSelectedPort(e.target.value)}
                className="w-full h-[40px] bg-carbon border border-steel px-3 text-[14px] text-chrome"
              >
                {ports.map((p) => (
                  <option key={p.path} value={p.path}>
                    {p.path} — {p.label}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-2">
              <select
                value={baudRate}
                onChange={(e) => setBaudRate(Number(e.target.value))}
                className="h-[44px] bg-carbon border border-steel px-3 text-[14px] text-chrome"
              >
                <option value={38400}>38400 bps</option>
                <option value={115200}>115200 bps</option>
                <option value={9600}>9600 bps</option>
              </select>
              <Button
                variant="primary"
                className="flex-1"
                disabled={busy || !selectedPort}
                onClick={handleConnectSerial}
              >
                Conectar COM
              </Button>
            </div>
          </div>

          <div className="border border-steel bg-asphalt/70 p-4 space-y-3">
            <div className="text-[13px] font-semibold text-chrome">Modo Simulador (sem carro)</div>
            <p className="text-[13px] text-muted">
              {status.hasRealFixture
                ? 'Fixture real da Fase 0 detectada em fixtures/.'
                : 'Simulador padrão ativo (aguardando fixture real da Fase 0).'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={busy}
                onClick={handleConnectSimulator}
              >
                Ligar Simulador
              </Button>
              {isConnected && (
                <Button variant="ghost" disabled={busy} onClick={handleDisconnect}>
                  Desconectar
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="border border-steel bg-asphalt/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[13px] text-muted">
              Estado atual:{' '}
              <strong className="text-chrome">
                {status.state === 'simulator'
                  ? 'Simulador'
                  : status.state === 'connected'
                  ? `${status.portPath} (${status.baudRate} bps)`
                  : 'Desconectado'}
              </strong>
              {status.adapterName ? ` · ${status.adapterName}` : ''}
              {status.protocol ? ` · ${status.protocol}` : ''}
            </div>

            <Button
              variant="secondary"
              disabled={busy || !isConnected}
              onClick={handleQualityTest}
            >
              Testar adaptador
            </Button>
          </div>

          {quality && (
            <div className="border-t border-steel pt-3 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-chrome font-semibold">
                  Qualidade: {quality.avgLatencyMs} ms médios · {quality.supportedPidCount} PIDs (0100)
                </span>
                <SeverityBadge
                  level={
                    quality.grade === 'good'
                      ? 'ok'
                      : quality.grade === 'slow'
                      ? 'warning'
                      : 'critical'
                  }
                  label={
                    quality.grade === 'good'
                      ? 'Bom'
                      : quality.grade === 'slow'
                      ? 'Lento'
                      : 'Limitado'
                  }
                />
              </div>
              <div className="text-muted">
                ATZ: {quality.supportsAtz ? 'OK' : 'Falha'} · ATI: {quality.supportsAti ? 'OK' : 'Falha'} · ATRV: {quality.supportsAtrv ? 'OK' : 'Falha'} · 0100: {quality.supports0100 ? 'OK' : 'Falha'}
              </div>
              <div className="text-chrome">{quality.notes}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

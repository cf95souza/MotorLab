import React, { useEffect, useState } from 'react';
import type { CustomCommandRow, SafeWritePreflight, SafeWriteResult } from '@shared/types';
import { LockIcon } from './Icons';
import { Button } from './Button';
import { SeverityBadge } from './SeverityBadge';

interface WriteGuardModalProps {
  open: boolean;
  command: CustomCommandRow | null;
  expectedVin?: string | null;
  onClose: () => void;
  onExecuted: (result: SafeWriteResult) => void;
}

export const WriteGuardModal: React.FC<WriteGuardModalProps> = ({
  open,
  command,
  expectedVin,
  onClose,
  onExecuted
}) => {
  const [preflight, setPreflight] = useState<SafeWritePreflight | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmation('');
    setError(null);
    window.motorlab
      ?.runSafeWritePreflight()
      .then(setPreflight)
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro no preflight.'));
  }, [open, command?.id]);

  if (!open) return null;

  if (!command) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-md border border-go/60 bg-carbon p-6 chamfer-panel space-y-4">
          <div className="flex items-center gap-2 text-go font-display font-bold text-[24px] uppercase">
            <LockIcon className="w-5 h-5" />
            <span>Proteção de escrita (§8)</span>
          </div>
          <p className="text-[14px] text-chrome">
            O MotorLab permanece em <strong>somente leitura</strong> por padrão. Para executar uma escrita segura, selecione um comando <strong>validado</strong> na Biblioteca de Comandos.
          </p>
          <p className="text-[12px] text-muted">
            Fora de escopo permanente: odômetro, imobilizador, airbag, freios e remoção de controle de emissões.
          </p>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const vinMatches =
    !expectedVin ||
    !preflight?.vinRead ||
    expectedVin.trim().toUpperCase() === preflight.vinRead.trim().toUpperCase();

  const canExecute =
    Boolean(preflight?.connected) &&
    Boolean(preflight?.batteryOk) &&
    vinMatches &&
    confirmation.trim().toUpperCase() === 'ESCREVER' &&
    !busy;

  const handleConfirmWrite = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setError(null);
    try {
      const res = await window.motorlab.executeSafeWriteCommand({
        commandId: command.id,
        expectedVin,
        confirmationText: confirmation
      });
      onExecuted(res);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na escrita segura.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg border border-redline/60 bg-carbon p-6 chamfer-panel space-y-4">
        <div className="flex items-center gap-2 text-redline font-display font-bold text-[24px] uppercase">
          <LockIcon className="w-5 h-5" />
          <span>Confirmar escrita segura (§8)</span>
        </div>

        <div className="text-[14px] text-chrome">
          Comando: <strong>{command.name}</strong>{' '}
          <code className="font-mono text-ice">({command.requestHex})</code>
        </div>

        <div className="border border-steel bg-asphalt p-3.5 space-y-2 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-muted">1. Conexão OBD ativa</span>
            <SeverityBadge
              level={preflight?.connected ? 'ok' : 'critical'}
              label={preflight?.connected ? 'Conectado' : 'Desconectado'}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">
              2. Bateria &gt; 12,0 V ({preflight?.batteryVolts !== null && preflight?.batteryVolts !== undefined ? `${preflight.batteryVolts.toFixed(1)} V` : '—'})
            </span>
            <SeverityBadge
              level={preflight?.batteryOk ? 'ok' : 'critical'}
              label={preflight?.batteryOk ? 'OK' : 'Insuficiente'}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">
              3. VIN conferido ({preflight?.vinRead ?? '—'})
            </span>
            <SeverityBadge
              level={vinMatches ? 'ok' : 'critical'}
              label={vinMatches ? 'Conferido' : 'Divergente'}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">4. Backup do estado original</span>
            <SeverityBadge level="info" label="Automático antes do envio" />
          </div>
        </div>

        {error && (
          <div className="border border-redline/60 bg-redline/10 px-3 py-2 text-[13px] text-redline">
            {error}
          </div>
        )}

        <div>
          <label className="block text-[12px] text-muted mb-1">
            Digite <strong className="text-chrome">ESCREVER</strong> para confirmar:
          </label>
          <input
            type="text"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="ESCREVER"
            className="w-full h-[42px] bg-asphalt border border-steel px-3 font-mono text-chrome uppercase"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!canExecute} onClick={handleConfirmWrite}>
            {busy ? 'Executando...' : 'Salvar backup e escrever'}
          </Button>
        </div>
      </div>
    </div>
  );
};

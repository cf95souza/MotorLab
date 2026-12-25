import React, { useEffect, useState } from 'react';
import type {
  CommandLogRow,
  CommandRiskLevel,
  CustomCommandRow,
  MaintenanceRow,
  SafeWriteResult,
  VehicleRow
} from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { ConsolePanel, type ConsoleEntry } from '../components/ConsolePanel';
import { WriteGuardModal } from '../components/WriteGuardModal';
import { LockIcon, SearchIcon } from '../components/Icons';

const QUICK_COMMANDS = ['ATI', 'ATZ', 'ATRV', 'ATDP', '0100', '0902'];

interface ManutencaoPageProps {
  activeVehicle: VehicleRow | null;
}

export const ManutencaoPage: React.FC<ManutencaoPageProps> = ({ activeVehicle }) => {
  const [guardOpen, setGuardOpen] = useState(false);
  const [pendingWriteCmd, setPendingWriteCmd] = useState<CustomCommandRow | null>(null);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [logRows, setLogRows] = useState<CommandLogRow[]>([]);
  const [commands, setCommands] = useState<CustomCommandRow[]>([]);
  const [reminders, setReminders] = useState<MaintenanceRow[]>([]);
  const [serviceType, setServiceType] = useState('Troca de óleo e filtros');
  const [nextDueKm, setNextDueKm] = useState('90000');
  const [nextDueDate, setNextDueDate] = useState('');
  const [filter, setFilter] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Novo comando personalizado (RF07)
  const [showNewCmd, setShowNewCmd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHex, setNewHex] = useState('');
  const [newFormula, setNewFormula] = useState('');
  const [newRisk, setNewRisk] = useState<CommandRiskLevel>('read');
  const [newValidated, setNewValidated] = useState(false);

  const loadLog = async (search = filter) => {
    const rows = await window.motorlab?.getCommandLog(80, search);
    if (rows) setLogRows(rows);
  };

  const loadReminders = async () => {
    const list = await window.motorlab?.listMaintenance(activeVehicle?.id);
    if (list) setReminders(list);
  };

  const loadCommands = async () => {
    const list = await window.motorlab?.listCustomCommands(activeVehicle?.modelId ?? null);
    if (list) setCommands(list);
  };

  useEffect(() => {
    void loadLog('');
    void loadReminders();
    void loadCommands();
  }, [activeVehicle]);

  const handleAddReminder = async () => {
    if (!window.motorlab || !activeVehicle || !serviceType.trim()) return;
    await window.motorlab.addMaintenance({
      vehicleId: activeVehicle.id,
      serviceType: serviceType.trim(),
      kmAtService: activeVehicle.km,
      nextDueKm: Number(nextDueKm) || undefined,
      nextDueDate: nextDueDate || undefined
    });
    await loadReminders();
  };

  const handleCreateCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.motorlab || !newName.trim() || !newHex.trim()) return;
    await window.motorlab.createCustomCommand({
      modelId: activeVehicle?.modelId ?? null,
      name: newName,
      requestHex: newHex,
      formula: newFormula || null,
      riskLevel: newRisk,
      validated: newValidated
    });
    setNewName('');
    setNewHex('');
    setNewFormula('');
    setShowNewCmd(false);
    await loadCommands();
  };

  const handleRunCustomCommand = async (cmd: CustomCommandRow) => {
    setStatusMsg(null);
    if (cmd.riskLevel === 'read') {
      try {
        const res = await window.motorlab?.executeCustomReadCommand(cmd.id);
        if (res) {
          setStatusMsg(
            `${cmd.name}: ${res.rawLines.join(' | ')}${
              res.evaluatedValue !== null ? ` → Valor: ${res.evaluatedValue}` : ''
            }`
          );
          await loadLog();
        }
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : 'Erro ao executar leitura.');
      }
      return;
    }

    if (!cmd.validated) {
      setStatusMsg(`"${cmd.name}" está marcado como "a descobrir" e não pode ser executado.`);
      return;
    }

    setPendingWriteCmd(cmd);
    setGuardOpen(true);
  };

  const handleWriteExecuted = (result: SafeWriteResult) => {
    setStatusMsg(
      `Escrita §8 concluída (${result.commandName}): resposta "${result.response}" · Bateria ${result.batteryVolts} V · Backup salvo.`
    );
    void loadLog();
  };

  const executeCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setEntries((prev) => [...prev, { id: `tx-${Date.now()}`, direction: 'tx', text: trimmed.toUpperCase() }]);

    try {
      const res = await window.motorlab?.sendObdCommand(trimmed);
      if (!res) return;

      if (res.blocked) {
        setEntries((prev) => [
          ...prev,
          {
            id: `blk-${Date.now()}`,
            direction: 'system',
            text: `BLOQUEADO: ${res.blockReason ?? 'Comando não permitido.'}`
          }
        ]);
      } else {
        setEntries((prev) => [
          ...prev,
          {
            id: `rx-${Date.now()}`,
            direction: 'rx',
            text: `${res.lines.join(' | ') || '[sem resposta]'} (${res.durationMs} ms)`
          }
        ]);
      }
      await loadLog();
    } catch (err) {
      setEntries((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          direction: 'system',
          text: err instanceof Error ? err.message : 'Erro ao enviar comando.'
        }
      ]);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = cmdInput;
    setCmdInput('');
    await executeCommand(cmd);
  };

  const handleExportLog = () => {
    const content = logRows
      .map(
        (r) =>
          `[${r.executedAt}] > ${r.command} -> ${
            r.blocked ? `BLOQUEADO (${r.blockReason ?? ''})` : r.response ?? ''
          }`
      )
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motorlab-console-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Manutenção e comandos
          </h1>
          <p className="text-[13px] text-muted">
            Comandos personalizados (RF07), reset de revisão (RF08) e console AT/OBD (RF06)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setShowNewCmd((s) => !s)}>
            {showNewCmd ? 'Cancelar' : '+ Novo comando'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setPendingWriteCmd(null);
              setGuardOpen(true);
            }}
          >
            <LockIcon className="w-4 h-4 text-go" />
            <span>Regras de escrita (§8)</span>
          </Button>
        </div>
      </div>

      <div className="border border-go/60 bg-go/5 px-4 py-3 text-[14px] text-go font-medium">
        Modo somente leitura por padrão. Escritas exigem comando validado, VIN, bateria &gt; 12 V, backup e confirmação (§8).
      </div>

      {statusMsg && (
        <div className="border border-ice/50 bg-ice/5 px-4 py-2.5 text-[13px] text-ice">
          {statusMsg}
        </div>
      )}

      {showNewCmd && (
        <Panel>
          <form onSubmit={handleCreateCommand} className="p-4 space-y-3">
            <div className="text-[14px] font-semibold text-chrome">
              Cadastrar comando / PID personalizado (RF07)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome (ex.: Pressão rail)"
                className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
              />
              <input
                type="text"
                required
                value={newHex}
                onChange={(e) => setNewHex(e.target.value.toUpperCase())}
                placeholder="Hex (ex.: 0123)"
                className="h-[40px] bg-asphalt border border-steel px-3 font-mono text-[13px] text-chrome"
              />
              <input
                type="text"
                value={newFormula}
                onChange={(e) => setNewFormula(e.target.value)}
                placeholder="Fórmula (ex.: (256*A+B)/4)"
                className="h-[40px] bg-asphalt border border-steel px-3 font-mono text-[13px] text-chrome"
              />
              <select
                value={newRisk}
                onChange={(e) => setNewRisk(e.target.value as CommandRiskLevel)}
                className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
              >
                <option value="read">Leitura</option>
                <option value="write_safe">Escrita segura (§8)</option>
              </select>
              <label className="inline-flex items-center gap-2 text-[13px] text-chrome px-2">
                <input
                  type="checkbox"
                  checked={newValidated}
                  onChange={(e) => setNewValidated(e.target.checked)}
                  className="accent-redline"
                />
                <span>Validado no modelo</span>
              </label>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary">
                Salvar comando
              </Button>
            </div>
          </form>
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <div className="p-4 space-y-2">
            <div className="text-[13px] text-muted">
              Próxima revisão {activeVehicle ? `· ${activeVehicle.plate}` : ''}
            </div>
            <div className="font-display font-bold text-[36px] text-chrome leading-none">
              {reminders[0]?.nextDueKm && activeVehicle
                ? Math.max(0, reminders[0].nextDueKm - activeVehicle.km).toLocaleString('pt-BR')
                : '—'}{' '}
              <span className="text-[18px] font-sans font-normal text-muted">km restantes</span>
            </div>
            <div className="text-[13px] text-muted">
              {reminders[0]
                ? `${reminders[0].serviceType}${reminders[0].nextDueDate ? ` · Data: ${reminders[0].nextDueDate}` : ''}`
                : 'Selecione um veículo e registre uma revisão ao lado.'}
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="p-4 space-y-3">
            <div className="text-[13px] text-muted">
              Aviso de revisão no painel (RF08): 1. Ignição desligada · 2. Segurar botão Trip · 3. Ligar ignição até zerar
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                placeholder="Serviço"
                className="h-[38px] bg-asphalt border border-steel px-2.5 text-[13px] text-chrome"
              />
              <input
                type="number"
                value={nextDueKm}
                onChange={(e) => setNextDueKm(e.target.value)}
                placeholder="Próx. km"
                className="h-[38px] bg-asphalt border border-steel px-2.5 text-[13px] text-chrome"
              />
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="h-[38px] bg-asphalt border border-steel px-2.5 text-[13px] text-chrome"
              />
            </div>
            <Button
              variant="primary"
              className="w-full"
              disabled={!activeVehicle}
              onClick={handleAddReminder}
            >
              Registrar serviço feito
            </Button>
          </div>
        </Panel>
      </div>

      <Panel>
        <div className="p-4">
          <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider mb-3">
            Biblioteca de comandos ({commands.length})
          </h2>
          <div className="divide-y divide-steel/60 text-[14px]">
            {commands.map((cmd) => (
              <div key={cmd.id} className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 text-chrome">{cmd.name}</span>
                <span className="col-span-3 font-mono text-ice">{cmd.requestHex}</span>
                <span className="col-span-3 text-[12px]">
                  {!cmd.validated ? (
                    <span className="text-amber">A descobrir</span>
                  ) : cmd.riskLevel === 'read' ? (
                    <span className="text-go">Leitura</span>
                  ) : (
                    <span className="text-redline">Escrita segura (§8)</span>
                  )}
                </span>
                <div className="col-span-2 text-right">
                  <button
                    type="button"
                    onClick={() => void handleRunCustomCommand(cmd)}
                    className="text-[13px] text-ice hover:underline cursor-pointer"
                  >
                    Executar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-muted uppercase font-semibold mr-1">Atalhos:</span>
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => void executeCommand(cmd)}
              className="px-3 py-1 border border-steel bg-carbon font-mono text-[12px] text-ice hover:border-ice cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>

        <ConsolePanel entries={entries} />

        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            placeholder="Enviar comando AT/OBD de leitura (ex.: ATRV, ATI, 010C)..."
            className="flex-1 h-[44px] bg-carbon border border-steel px-3 font-mono text-[14px] text-chrome placeholder:text-muted focus:outline-none focus:border-ice"
          />
          <Button type="submit" variant="secondary">
            Enviar
          </Button>
        </form>
      </div>

      <Panel>
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider">
              Histórico persistido no SQLite ({logRows.length})
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <SearchIcon className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    void loadLog(e.target.value);
                  }}
                  placeholder="Filtrar comando..."
                  className="h-[34px] bg-asphalt border border-steel pl-8 pr-3 text-[13px] text-chrome"
                />
              </div>
              <Button variant="ghost" onClick={handleExportLog}>
                Exportar .txt
              </Button>
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-steel/50 font-mono text-[12px]">
            {logRows.length === 0 ? (
              <div className="py-3 text-muted">Nenhum comando registrado ainda.</div>
            ) : (
              logRows.map((row) => (
                <div key={row.id} className="py-1.5 grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-3 text-muted">{row.executedAt}</span>
                  <span className="col-span-2 text-ice font-semibold">{row.command}</span>
                  <span className={`col-span-7 truncate ${row.blocked ? 'text-redline' : 'text-chrome'}`}>
                    {row.blocked ? `BLOQUEADO: ${row.blockReason ?? ''}` : row.response ?? '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </Panel>

      <WriteGuardModal
        open={guardOpen}
        command={pendingWriteCmd}
        expectedVin={activeVehicle?.vin}
        onClose={() => setGuardOpen(false)}
        onExecuted={handleWriteExecuted}
      />
    </div>
  );
};

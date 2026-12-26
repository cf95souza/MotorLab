import React, { useState } from 'react';
import type {
  ConnectionState,
  DiagnosticDtcItem,
  DiagnosticResult,
  EcuIdentifiersInfo,
  Mode06TestItem,
  VehicleRow
} from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SeverityBadge } from '../components/SeverityBadge';
import { DiagnosticStepper } from '../components/DiagnosticStepper';
import { Car3DViewer } from '../components/Car3DViewer';

interface DiagnosticoPageProps {
  connectionState: ConnectionState;
  activeVehicle: VehicleRow | null;
}

const EMPTY_DTCS: DiagnosticDtcItem[] = [];

const VEHICLE_SYSTEMS: { id: string; label: string; supported: boolean }[] = [
  { id: 'motor', label: 'Motor / Injeção', supported: true },
  { id: 'arrefecimento', label: 'Arrefecimento', supported: true },
  { id: 'admissao', label: 'Admissão / Mistura', supported: true },
  { id: 'escapamento', label: 'Escapamento / Catalisador', supported: true },
  { id: 'eletrica', label: 'Elétrica / Bateria', supported: true },
  { id: 'abs', label: 'ABS / Freios', supported: false },
  { id: 'airbag', label: 'Airbag', supported: false },
  { id: 'carroceria', label: 'Carroceria', supported: false }
];

export const DiagnosticoPage: React.FC<DiagnosticoPageProps> = ({
  connectionState,
  activeVehicle
}) => {
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [selectedDtc, setSelectedDtc] = useState<DiagnosticDtcItem | null>(null);
  const [guidedStepIndex, setGuidedStepIndex] = useState(0);
  const [guidedNotes, setGuidedNotes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [clearMsg, setClearMsg] = useState<string | null>(null);
  const [mode06Items, setMode06Items] = useState<Mode06TestItem[] | null>(null);
  const [ecuInfo, setEcuInfo] = useState<EcuIdentifiersInfo | null>(null);
  const [advBusy, setAdvBusy] = useState(false);

  const isLive = connectionState === 'simulator' || connectionState === 'connected';

  const handleReadCodes = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setError(null);
    setClearMsg(null);
    try {
      const diag = await window.motorlab.readDiagnostic(activeVehicle?.id ?? null);
      setResult(diag);
      setSelectedDtc(diag.dtcs[0] ?? null);
      setGuidedStepIndex(0);
      setGuidedNotes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler diagnóstico.');
    } finally {
      setBusy(false);
    }
  };

  const handleReadMode06AndEcu = async () => {
    if (!window.motorlab) return;
    setAdvBusy(true);
    setError(null);
    try {
      const [m06, ecu] = await Promise.all([
        window.motorlab.readMode06(),
        window.motorlab.readEcuIdentifiers()
      ]);
      setMode06Items(m06);
      setEcuInfo(ecu);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler Modo 06 / Modo 09.');
    } finally {
      setAdvBusy(false);
    }
  };

  const handleSelectDtc = (dtc: DiagnosticDtcItem) => {
    setSelectedDtc(dtc);
    setGuidedStepIndex(0);
    setGuidedNotes([]);
  };

  const handleGuidedAnswer = (answer: 'Sim, mudou' | 'Não mudou') => {
    if (!selectedDtc) return;
    const total = Math.max(1, selectedDtc.guidedSteps.length);
    const currentPrompt = selectedDtc.guidedSteps[guidedStepIndex] ?? 'Inspeção';
    setGuidedNotes((prev) => [...prev, `Passo ${guidedStepIndex + 1}: ${answer} (${currentPrompt})`]);
    if (guidedStepIndex + 1 < total) {
      setGuidedStepIndex((i) => i + 1);
    }
  };

  const handleClearCodes = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setError(null);
    try {
      const res = await window.motorlab.clearDtcs(activeVehicle?.id ?? null, confirmText);
      setClearModalOpen(false);
      setConfirmText('');
      setClearMsg(
        `Códigos apagados (relatório prévio salvo na sessão #${res.preReportSessionId}). Releitura realizada.`
      );
      await handleReadCodes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao apagar códigos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Raio-X do veículo
          </h1>
          <p className="text-[13px] text-muted">
            {activeVehicle
              ? `Veículo ativo: ${activeVehicle.plate} — diagnósticos serão salvos nesta placa.`
              : 'Nenhum veículo selecionado — selecione uma placa em Veículos ou Garagem para salvar o histórico.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            disabled={!isLive || busy || !activeVehicle}
            onClick={() => setClearModalOpen(true)}
          >
            Apagar códigos
          </Button>
          <Button variant="primary" disabled={!isLive || busy} onClick={handleReadCodes}>
            {busy ? 'Lendo...' : 'Ler códigos'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="border border-redline/60 bg-redline/10 px-4 py-2.5 text-[13px] text-redline">
          {error}
        </div>
      )}

      {clearMsg && (
        <div className="border border-go/60 bg-go/10 px-4 py-2.5 text-[13px] text-go">
          {clearMsg}
        </div>
      )}

      {/* RF15: Mapa dos sistemas */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {VEHICLE_SYSTEMS.map((sys) => {
          const faults = (result?.dtcs ?? []).filter((d) => d.systemZone === sys.id);
          const level = !sys.supported
            ? 'unsupported'
            : faults.some((f) => f.severity === 'critical')
            ? 'critical'
            : faults.length > 0
            ? 'warning'
            : result
            ? 'ok'
            : 'info';
          const label = !sys.supported
            ? 'Não suportado'
            : faults.length > 0
            ? `${faults.length} falha(s)`
            : result
            ? 'Normal'
            : 'Aguardando';

          return (
            <Panel key={sys.id}>
              <div className="p-2.5 space-y-1">
                <div className="text-[12px] text-chrome font-medium truncate">{sys.label}</div>
                <SeverityBadge level={level} label={label} />
              </div>
            </Panel>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <Car3DViewer
            dtcs={result?.dtcs ?? EMPTY_DTCS}
            selectedDtc={selectedDtc}
            onSelectDtc={handleSelectDtc}
          />

          {result?.freezeFrame && (
            <Panel>
              <div className="p-4">
                <div className="text-[13px] font-semibold text-muted uppercase mb-2">
                  Freeze Frame (dados no instante da falha)
                </div>
                <div className="grid grid-cols-4 gap-3 text-[14px]">
                  <div><span className="text-muted block text-[12px]">RPM</span>{result.freezeFrame.rpm ?? '—'}</div>
                  <div><span className="text-muted block text-[12px]">Velocidade</span>{result.freezeFrame.speedKmh !== null ? `${result.freezeFrame.speedKmh} km/h` : '—'}</div>
                  <div><span className="text-muted block text-[12px]">Temp. motor</span>{result.freezeFrame.coolantTempC !== null ? `${result.freezeFrame.coolantTempC} °C` : '—'}</div>
                  <div><span className="text-muted block text-[12px]">Carga</span>{result.freezeFrame.engineLoadPct !== null ? `${result.freezeFrame.engineLoadPct}%` : '—'}</div>
                </div>
              </div>
            </Panel>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3.5">
          {!result ? (
            <Panel>
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-display font-bold text-[24px] text-muted leading-none">
                    Sem códigos lidos
                  </div>
                  <div className="text-[13px] text-muted mt-1">
                    Conecte ao veículo ou ao Simulador e clique em Ler códigos.
                  </div>
                </div>
                <SeverityBadge level="info" label="Aguardando" />
              </div>
            </Panel>
          ) : result.dtcs.length === 0 ? (
            <Panel accent="go">
              <div className="p-4 flex items-center justify-between">
                <div>
                  <div className="font-display font-bold text-[24px] text-go">
                    Nenhuma falha encontrada
                  </div>
                  <div className="text-[13px] text-muted">Modos 03, 07 e 0A sem códigos ativos.</div>
                </div>
                <SeverityBadge level="ok" label="Limpo" />
              </div>
            </Panel>
          ) : (
            result.dtcs.map((dtc) => {
              const isSel = selectedDtc?.code === dtc.code && selectedDtc?.status === dtc.status;
              return (
                <button
                  key={`${dtc.code}-${dtc.status}`}
                  type="button"
                  onClick={() => handleSelectDtc(dtc)}
                  className="w-full text-left cursor-pointer"
                >
                  <Panel accent={isSel ? 'redline' : 'none'}>
                    <div className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-display font-bold text-[26px] leading-none ${
                              dtc.severity === 'critical' ? 'text-redline' : 'text-amber'
                            }`}
                          >
                            {dtc.code}
                          </span>
                          <span className="text-[14px] text-chrome">
                            {dtc.titlePt}{' '}
                            <span className="text-muted text-[12px]">
                              ({dtc.status === 'stored' ? 'armazenado' : dtc.status === 'pending' ? 'pendente' : 'permanente'})
                            </span>
                          </span>
                        </div>
                        {dtc.causes.length > 0 && (
                          <div className="text-[12px] text-muted mt-1">
                            Causas prováveis: {dtc.causes.slice(0, 2).join(' · ')}
                          </div>
                        )}
                      </div>
                      <SeverityBadge level={dtc.severity} />
                    </div>
                  </Panel>
                </button>
              );
            })
          )}

          {selectedDtc && (
            <div className="space-y-2">
              <DiagnosticStepper
                code={selectedDtc.code}
                step={guidedStepIndex + 1}
                totalSteps={Math.max(1, selectedDtc.guidedSteps.length)}
                prompt={
                  selectedDtc.guidedSteps[guidedStepIndex] ??
                  'Realize a inspeção visual do chicote, conectores e leitura ao vivo.'
                }
                onConfirm={() => handleGuidedAnswer('Sim, mudou')}
                onReject={() => handleGuidedAnswer('Não mudou')}
              />
              {guidedNotes.length > 0 && (
                <div className="border border-steel bg-asphalt/80 p-3 text-[12px] text-chrome space-y-1">
                  <div className="text-muted font-semibold">Registro do roteiro:</div>
                  {guidedNotes.map((n, i) => (
                    <div key={i}>{n}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <Panel>
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-muted uppercase">
                    Monitores Não Contínuos — Modo 06 (SAE J1979)
                  </div>
                  <div className="text-[12px] text-muted">
                    Detecta falhas incipientes (ignição por cilindro, catalisador, sonda O2) antes de acender a luz MIL.
                  </div>
                </div>
                <Button variant="secondary" disabled={!isLive || advBusy} onClick={handleReadMode06AndEcu}>
                  {advBusy ? 'Lendo...' : 'Ler Modo 06 & ECU'}
                </Button>
              </div>

              {!mode06Items ? (
                <div className="text-[13px] text-muted py-3">
                  Clique em <strong>Ler Modo 06 &amp; ECU</strong> para consultar os testes internos da central.
                </div>
              ) : mode06Items.length === 0 ? (
                <div className="text-[13px] text-muted py-3">
                  Nenhum registro de Modo 06 retornado por esta ECU.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                  {mode06Items.map((item) => (
                    <div
                      key={`${item.mid}-${item.tid}`}
                      className="p-3 bg-asphalt border border-steel/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[13px] font-semibold text-chrome">
                            {item.midName} <span className="font-mono text-[11px] text-muted">(${item.mid}/${item.tid})</span>
                          </div>
                          <div className="text-[12px] text-muted">{item.tidName}</div>
                        </div>
                        <SeverityBadge
                          level={item.passed ? 'ok' : 'critical'}
                          label={item.passed ? 'Aprovado' : 'Falhou'}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[12px] font-mono text-chrome">
                        <span>Atual: {item.value} {item.unit}</span>
                        <span className="text-muted">Faixa: {item.min} .. {item.max} {item.unit}</span>
                      </div>
                      <div className="h-1.5 bg-carbon overflow-hidden">
                        <div
                          className={`h-full ${item.passed ? 'bg-go' : 'bg-redline'}`}
                          style={{ width: `${item.passed ? Math.max(12, item.marginPct) : 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-5">
          <Panel>
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[13px] font-semibold text-muted uppercase">
                    Identificadores da ECU (Modo 09)
                  </div>
                  <div className="text-[12px] text-muted">
                    Conferência de chassi, calibração (CALID) e assinatura (CVN).
                  </div>
                </div>
                {ecuInfo?.vin && activeVehicle?.vin && (
                  <SeverityBadge
                    level={ecuInfo.vin === activeVehicle.vin ? 'ok' : 'warning'}
                    label={ecuInfo.vin === activeVehicle.vin ? 'VIN Confere' : 'VIN Divergente'}
                  />
                )}
              </div>

              {!ecuInfo ? (
                <div className="text-[13px] text-muted py-3">
                  Aguardando leitura do Modo 09.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 text-[13px]">
                  <div className="p-2.5 bg-asphalt border border-steel/60 flex justify-between gap-2">
                    <span className="text-muted">VIN (0902)</span>
                    <span className="font-mono text-chrome">{ecuInfo.vin ?? 'Não informado'}</span>
                  </div>
                  <div className="p-2.5 bg-asphalt border border-steel/60 flex justify-between gap-2">
                    <span className="text-muted">Calibration ID (0904)</span>
                    <span className="font-mono text-chrome">{ecuInfo.calId ?? '—'}</span>
                  </div>
                  <div className="p-2.5 bg-asphalt border border-steel/60 flex justify-between gap-2">
                    <span className="text-muted">CVN (0906)</span>
                    <span className="font-mono text-chrome">{ecuInfo.cvn ?? '—'}</span>
                  </div>
                  <div className="p-2.5 bg-asphalt border border-steel/60 flex justify-between gap-2">
                    <span className="text-muted">Nome da ECU (090A)</span>
                    <span className="font-mono text-chrome">{ecuInfo.ecuName ?? '—'}</span>
                  </div>
                  <div className="p-2.5 bg-asphalt border border-steel/60 flex justify-between gap-2">
                    <span className="text-muted">Protocolo / Adaptador</span>
                    <span className="font-mono text-ice text-right">
                      {ecuInfo.protocol ?? '—'} · {ecuInfo.adapterName ?? '—'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {clearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md border border-redline/60 bg-carbon p-6 chamfer-panel space-y-4">
            <h2 className="font-display font-bold text-[24px] text-redline uppercase">
              Confirmar limpeza de códigos (Modo 04)
            </h2>
            <p className="text-[14px] text-chrome">
              Antes de enviar o comando <code className="font-mono text-ice">04</code>, o MotorLab salvará automaticamente o relatório atual na placa{' '}
              <strong>{activeVehicle?.plate}</strong>.
            </p>
            <div>
              <label className="block text-[12px] text-muted mb-1">
                Digite APAGAR para confirmar:
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="APAGAR"
                className="w-full h-[42px] bg-asphalt border border-steel px-3 font-mono text-chrome uppercase"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setClearModalOpen(false)}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                disabled={busy || confirmText.trim().toUpperCase() !== 'APAGAR'}
                onClick={handleClearCodes}
              >
                Salvar relatório e apagar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

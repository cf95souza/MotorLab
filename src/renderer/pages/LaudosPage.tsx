import React, { useEffect, useState } from 'react';
import type {
  BeforeAfterComparison,
  CheckinRow,
  ConnectionState,
  DiagnosticReportRow,
  PdfReportFinding,
  PrePurchaseReport,
  VehicleRow,
  WorkOrderRow
} from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SeverityBadge } from '../components/SeverityBadge';

interface LaudosPageProps {
  activeVehicle: VehicleRow | null;
  connectionState: ConnectionState;
}

export const LaudosPage: React.FC<LaudosPageProps> = ({ activeVehicle, connectionState }) => {
  const [workshopName, setWorkshopName] = useState('MotorLab Centro Automotivo');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticReportRow[]>([]);
  const [checkins, setCheckins] = useState<CheckinRow[]>([]);
  const [orders, setOrders] = useState<WorkOrderRow[]>([]);
  const [prePurchase, setPrePurchase] = useState<PrePurchaseReport | null>(null);
  const [beforeId, setBeforeId] = useState<number | null>(null);
  const [afterId, setAfterId] = useState<number | null>(null);
  const [comparison, setComparison] = useState<BeforeAfterComparison | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const isLive = connectionState === 'simulator' || connectionState === 'connected';

  useEffect(() => {
    window.motorlab?.getSetting('workshop_name').then((v) => v && setWorkshopName(v)).catch(() => {});
    window.motorlab?.getSetting('workshop_logo').then((v) => v && setLogoDataUrl(v)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeVehicle) return;
    Promise.all([
      window.motorlab?.listDiagnosticsByVehicle(activeVehicle.id),
      window.motorlab?.listCheckins(activeVehicle.id),
      window.motorlab?.listWorkOrders()
    ])
      .then(([d, c, o]) => {
        if (d) {
          setDiagnostics(d);
          if (d.length >= 2) {
            setAfterId(d[0].sessionId);
            setBeforeId(d[1].sessionId);
          }
        }
        if (c) setCheckins(c);
        if (o) setOrders(o.filter((item) => item.vehicleId === activeVehicle.id));
      })
      .catch(() => {});
  }, [activeVehicle]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setLogoDataUrl(result);
        void window.motorlab?.setSetting('workshop_logo', result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePrePurchase = async () => {
    if (!window.motorlab) return;
    const report = await window.motorlab.evaluatePrePurchase(activeVehicle?.id ?? null);
    setPrePurchase(report);
  };

  const handleCompare = async () => {
    if (!window.motorlab || !beforeId || !afterId) return;
    const res = await window.motorlab.compareDiagnostics(beforeId, afterId);
    setComparison(res);
  };

  const latestDiag = diagnostics[0];
  const latestOrder = orders[0];
  const latestCheckin = checkins[0];

  const dtcCount = latestDiag?.dtcs.length ?? 0;
  const semaphore: 'green' | 'yellow' | 'red' =
    dtcCount === 0 ? 'green' : latestDiag.dtcs.some((d) => d.status === 'stored') ? 'red' : 'yellow';

  const findings: PdfReportFinding[] = (latestDiag?.dtcs ?? []).map((d) => ({
    title: `Código ${d.code} (${d.status === 'stored' ? 'armazenado' : 'pendente'})`,
    clientExplanation:
      d.status === 'stored'
        ? 'Falha confirmada pela central eletrônica; recomendamos inspeção técnica e reparo.'
        : 'Alerta em observação pela central; vale acompanhar ou revisar preventivamente.',
    level: d.status === 'stored' ? 'red' : 'yellow'
  }));

  const handleExportPdf = async () => {
    if (!window.motorlab || !activeVehicle) {
      setMsg('Selecione um veículo antes de gerar o laudo PDF.');
      return;
    }
    void window.motorlab.setSetting('workshop_name', workshopName);

    const res = await window.motorlab.exportPdfReport({
      workshopName,
      workshopLogoDataUrl: logoDataUrl,
      plate: activeVehicle.plate,
      vehicleLabel: `${activeVehicle.brandName ?? ''} ${activeVehicle.modelName ?? ''} ${activeVehicle.year ?? ''}`.trim(),
      vin: activeVehicle.vin,
      km: activeVehicle.km,
      customerName: activeVehicle.customerName,
      semaphore,
      summaryText: prePurchase
        ? `Avaliação pré-compra: Nota ${prePurchase.score}/10. ${prePurchase.verdict}`
        : semaphore === 'green'
        ? 'Os sistemas eletrônicos avaliados não apresentaram falhas ativas.'
        : 'Foram identificados alertas eletrônicos que merecem atenção conforme detalhamento abaixo.',
      findings,
      workOrderItems: latestOrder?.items ?? [],
      totalCents: latestOrder?.totalCents ?? 0,
      signatureDataUrl: latestCheckin?.signatureData ?? null
    });

    if (res?.savedPath) {
      setMsg(`Laudo PDF salvo em: ${res.savedPath}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Laudos, Pré-compra e Comparativo
          </h1>
          <p className="text-[13px] text-muted">
            Laudo PDF (RF12), Antes e Depois (RF17) e Laudo Pré-compra com alerta de limpeza (RF18)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" disabled={!isLive} onClick={handlePrePurchase}>
            Avaliar pré-compra (RF18)
          </Button>
          <Button variant="primary" disabled={!activeVehicle} onClick={handleExportPdf}>
            Gerar Laudo PDF
          </Button>
        </div>
      </div>

      {msg && (
        <div className="border border-go/60 bg-go/10 px-4 py-2.5 text-[13px] text-go">
          {msg}
        </div>
      )}

      {prePurchase && (
        <Panel accent={prePurchase.recentlyClearedAlert ? 'amber' : prePurchase.score >= 8 ? 'go' : 'redline'}>
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[12px] text-muted uppercase">Laudo Pré-Compra (RF18)</div>
              <div className="font-display font-bold text-[32px] text-chrome leading-none">
                Nota {prePurchase.score.toFixed(1).replace('.', ',')} / 10
              </div>
              <div className="text-[14px] text-chrome">{prePurchase.verdict}</div>
              <div className="text-[12px] text-muted">
                Distância desde limpeza (0131): {prePurchase.distanceSinceClearKm ?? '—'} km ·
                Distância com MIL (0121): {prePurchase.distanceWithMilKm ?? '—'} km ·
                Monitores incompletos: {prePurchase.incompleteMonitors.join(', ') || 'Nenhum'}
              </div>
            </div>
            <SeverityBadge
              level={prePurchase.recentlyClearedAlert ? 'warning' : prePurchase.score >= 8 ? 'ok' : 'critical'}
              label={prePurchase.recentlyClearedAlert ? 'Alerta de limpeza recente' : 'Avaliado'}
            />
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <div className="p-5 space-y-4">
            <h2 className="font-display font-bold text-[22px] text-chrome">
              Antes e Depois (RF17)
            </h2>
            {diagnostics.length < 2 ? (
              <div className="text-[13px] text-muted">
                Salve pelo menos 2 diagnósticos na mesma placa para comparar antes e depois do reparo.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={beforeId ?? ''}
                    onChange={(e) => setBeforeId(Number(e.target.value))}
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  >
                    {diagnostics.map((d) => (
                      <option key={d.sessionId} value={d.sessionId}>
                        Antes: Sessão #{d.sessionId} ({d.dtcs.length} DTCs)
                      </option>
                    ))}
                  </select>
                  <select
                    value={afterId ?? ''}
                    onChange={(e) => setAfterId(Number(e.target.value))}
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  >
                    {diagnostics.map((d) => (
                      <option key={d.sessionId} value={d.sessionId}>
                        Depois: Sessão #{d.sessionId} ({d.dtcs.length} DTCs)
                      </option>
                    ))}
                  </select>
                </div>
                <Button variant="secondary" onClick={handleCompare}>
                  Comparar leituras
                </Button>

                {comparison && (
                  <div className="border-t border-steel pt-3 text-[13px] space-y-1">
                    <div className="text-go">
                      Resolvidos: {comparison.resolvedCodes.join(', ') || 'Nenhum'}
                    </div>
                    <div className="text-amber">
                      Mantidos: {comparison.remainingCodes.join(', ') || 'Nenhum'}
                    </div>
                    <div className="text-redline">
                      Novos: {comparison.newCodes.join(', ') || 'Nenhum'}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Panel>

        <Panel>
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-[22px] text-chrome">
                Identidade e Semáforo PDF
              </h2>
              <SeverityBadge
                level={semaphore === 'red' ? 'critical' : semaphore === 'yellow' ? 'warning' : 'ok'}
                label={
                  semaphore === 'red'
                    ? 'Vermelho · Crítico'
                    : semaphore === 'yellow'
                    ? 'Amarelo · Atenção'
                    : 'Verde · Normal'
                }
              />
            </div>

            <input
              type="text"
              value={workshopName}
              onChange={(e) => setWorkshopName(e.target.value)}
              className="w-full h-[40px] bg-asphalt border border-steel px-3 text-chrome"
            />
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="text-[13px] text-muted"
            />
            {logoDataUrl && (
              <img src={logoDataUrl} alt="Logo" className="max-h-14 border border-steel p-1 bg-white" />
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
};

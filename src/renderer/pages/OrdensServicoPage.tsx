import React, { useEffect, useRef, useState } from 'react';
import type {
  CheckinRow,
  VehicleRow,
  WorkOrderItemInput,
  WorkOrderRow,
  WorkOrderStatus
} from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';

interface OrdensServicoPageProps {
  activeVehicle: VehicleRow | null;
  onGoToLaudos: () => void;
}

const DAMAGE_ZONES = [
  'Para-choque dianteiro',
  'Capô',
  'Para-brisa',
  'Lateral esquerda',
  'Lateral direita',
  'Teto',
  'Para-choque traseiro',
  'Rodas / Pneus'
];

const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  budget: 'Orçamento',
  open: 'Aberta',
  in_progress: 'Em execução',
  done: 'Concluída',
  cancelled: 'Cancelada'
};

export const OrdensServicoPage: React.FC<OrdensServicoPageProps> = ({
  activeVehicle,
  onGoToLaudos
}) => {
  const [subTab, setSubTab] = useState<'os' | 'checkin'>('checkin');
  const [checkins, setCheckins] = useState<CheckinRow[]>([]);
  const [orders, setOrders] = useState<WorkOrderRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Check-in state
  const [fuelLevel, setFuelLevel] = useState(50);
  const [km, setKm] = useState(activeVehicle?.km ?? 0);
  const [damageZones, setDamageZones] = useState<string[]>([]);
  const [checkinNotes, setCheckinNotes] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  // OS state
  const [woStatus, setWoStatus] = useState<WorkOrderStatus>('open');
  const [warrantyDays, setWarrantyDays] = useState(90);
  const [woNotes, setWoNotes] = useState('');
  const [items, setItems] = useState<WorkOrderItemInput[]>([
    { kind: 'labor', description: 'Diagnóstico computadorizado e inspeção', quantity: 1, unitCents: 18000 }
  ]);

  const loadData = async () => {
    const [chk, wo] = await Promise.all([
      window.motorlab?.listCheckins(activeVehicle?.id),
      window.motorlab?.listWorkOrders()
    ]);
    if (chk) setCheckins(chk);
    if (wo) setOrders(wo);
  };

  useEffect(() => {
    void loadData();
    if (activeVehicle) setKm(activeVehicle.km);
  }, [activeVehicle]);

  const toggleZone = (zone: string) => {
    setDamageZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#E8EBEF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  };

  const moveDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSaveCheckin = async () => {
    if (!window.motorlab || !activeVehicle) {
      setMsg('Selecione um veículo na Garagem ou em Veículos antes do check-in.');
      return;
    }

    const signatureData = canvasRef.current?.toDataURL('image/png');
    await window.motorlab.createCheckin({
      vehicleId: activeVehicle.id,
      fuelLevel,
      km,
      damageZones,
      notes: checkinNotes,
      signatureData
    });

    setMsg(`Check-in salvo para ${activeVehicle.plate}.`);
    setCheckinNotes('');
    setDamageZones([]);
    clearSignature();
    await loadData();
    setSubTab('os');
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      { kind: 'part', description: '', quantity: 1, unitCents: 0 }
    ]);
  };

  const handleSaveWorkOrder = async () => {
    if (!window.motorlab || !activeVehicle) {
      setMsg('Selecione um veículo antes de abrir uma OS.');
      return;
    }
    const validItems = items.filter((i) => i.description.trim().length > 0);
    await window.motorlab.createWorkOrder({
      vehicleId: activeVehicle.id,
      customerId: activeVehicle.customerId,
      status: woStatus,
      warrantyDays,
      notes: woNotes,
      items: validItems
    });
    setMsg(`Ordem de serviço salva para ${activeVehicle.plate}.`);
    await loadData();
  };

  const totalCents = items.reduce((s, i) => s + Math.round(i.quantity * i.unitCents), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Check-in e Ordens de serviço
          </h1>
          <p className="text-[13px] text-muted">
            {activeVehicle
              ? `Veículo ativo: ${activeVehicle.plate} (${activeVehicle.brandName ?? ''} ${activeVehicle.modelName ?? ''})`
              : 'Selecione um veículo na Garagem para registrar check-in ou abrir OS.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={subTab === 'checkin' ? 'primary' : 'secondary'}
            onClick={() => setSubTab('checkin')}
          >
            1. Check-in (RF10)
          </Button>
          <Button
            variant={subTab === 'os' ? 'primary' : 'secondary'}
            onClick={() => setSubTab('os')}
          >
            2. Ordem de Serviço (RF11)
          </Button>
          <Button variant="ghost" onClick={onGoToLaudos}>
            Ir para Laudo PDF →
          </Button>
        </div>
      </div>

      {msg && (
        <div className="border border-go/60 bg-go/10 px-4 py-2.5 text-[13px] text-go">
          {msg}
        </div>
      )}

      {subTab === 'checkin' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel>
            <div className="p-5 space-y-4">
              <h2 className="font-display font-bold text-[22px] text-chrome">
                Mapa de avarias e entrada
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-muted mb-1">
                    Combustível ({fuelLevel}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={fuelLevel}
                    onChange={(e) => setFuelLevel(Number(e.target.value))}
                    className="w-full accent-redline"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-muted mb-1">Quilometragem</label>
                  <input
                    type="number"
                    value={km}
                    onChange={(e) => setKm(Number(e.target.value))}
                    className="w-full h-[40px] bg-asphalt border border-steel px-3 text-chrome"
                  />
                </div>
              </div>

              <div>
                <div className="text-[12px] text-muted mb-2">
                  Marque os pontos com avaria na entrada:
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DAMAGE_ZONES.map((zone) => {
                    const checked = damageZones.includes(zone);
                    return (
                      <button
                        key={zone}
                        type="button"
                        onClick={() => toggleZone(zone)}
                        className={`px-3 py-2 border text-left text-[13px] cursor-pointer ${
                          checked
                            ? 'border-amber bg-amber/10 text-amber font-semibold'
                            : 'border-steel bg-asphalt text-chrome'
                        }`}
                      >
                        {checked ? '● ' : '○ '}
                        {zone}
                      </button>
                    );
                  })}
                </div>
              </div>

              <textarea
                value={checkinNotes}
                onChange={(e) => setCheckinNotes(e.target.value)}
                placeholder="Observações do cliente / pertences no veículo..."
                rows={3}
                className="w-full bg-asphalt border border-steel p-3 text-[13px] text-chrome"
              />
            </div>
          </Panel>

          <Panel>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-[22px] text-chrome">
                  Assinatura do cliente
                </h2>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="text-[12px] text-ice hover:underline cursor-pointer"
                >
                  Limpar assinatura
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={480}
                height={180}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={() => setDrawing(false)}
                onMouseLeave={() => setDrawing(false)}
                className="w-full h-[180px] bg-asphalt border border-steel cursor-crosshair"
              />
              <Button variant="primary" className="w-full" onClick={handleSaveCheckin}>
                Salvar check-in e ir para OS
              </Button>

              <div className="pt-2 border-t border-steel/60">
                <div className="text-[12px] text-muted mb-1">
                  Check-ins recentes ({checkins.length})
                </div>
                <div className="text-[12px] text-chrome space-y-1 max-h-28 overflow-y-auto">
                  {checkins.map((c) => (
                    <div key={c.id}>
                      #{c.id} · {c.plate} · {c.km} km · {c.damageZones.length} avaria(s)
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <Panel>
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-[22px] text-chrome">
                    Nova Ordem de Serviço / Orçamento
                  </h2>
                  <span className="font-display font-bold text-[26px] text-ice">
                    R$ {(totalCents / 100).toFixed(2).replace('.', ',')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] text-muted mb-1">Status</label>
                    <select
                      value={woStatus}
                      onChange={(e) => setWoStatus(e.target.value as WorkOrderStatus)}
                      className="w-full h-[40px] bg-asphalt border border-steel px-3 text-chrome"
                    >
                      <option value="budget">Orçamento</option>
                      <option value="open">Aberta</option>
                      <option value="in_progress">Em execução</option>
                      <option value="done">Concluída</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] text-muted mb-1">Garantia (dias)</label>
                    <input
                      type="number"
                      value={warrantyDays}
                      onChange={(e) => setWarrantyDays(Number(e.target.value))}
                      className="w-full h-[40px] bg-asphalt border border-steel px-3 text-chrome"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <select
                        value={item.kind}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].kind = e.target.value as 'part' | 'labor';
                          setItems(next);
                        }}
                        className="col-span-2 h-[38px] bg-asphalt border border-steel px-2 text-[12px] text-chrome"
                      >
                        <option value="part">Peça</option>
                        <option value="labor">M.O.</option>
                      </select>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].description = e.target.value;
                          setItems(next);
                        }}
                        placeholder="Descrição"
                        className="col-span-6 h-[38px] bg-asphalt border border-steel px-2.5 text-[13px] text-chrome"
                      />
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].quantity = Number(e.target.value) || 1;
                          setItems(next);
                        }}
                        className="col-span-2 h-[38px] bg-asphalt border border-steel px-2 text-[13px] text-chrome"
                      />
                      <input
                        type="number"
                        value={item.unitCents / 100}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].unitCents = Math.round((Number(e.target.value) || 0) * 100);
                          setItems(next);
                        }}
                        placeholder="R$"
                        className="col-span-2 h-[38px] bg-asphalt border border-steel px-2 text-[13px] text-chrome"
                      />
                    </div>
                  ))}
                  <Button variant="ghost" onClick={handleAddItem}>
                    + Adicionar peça ou mão de obra
                  </Button>
                </div>

                <input
                  type="text"
                  value={woNotes}
                  onChange={(e) => setWoNotes(e.target.value)}
                  placeholder="Observações da OS..."
                  className="w-full h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                />

                <Button variant="primary" className="w-full" onClick={handleSaveWorkOrder}>
                  Salvar Ordem de Serviço
                </Button>
              </div>
            </Panel>
          </div>

          <div className="lg:col-span-5">
            <Panel>
              <div className="p-4 space-y-3">
                <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider">
                  Ordens registradas ({orders.length})
                </h2>
                <div className="divide-y divide-steel/60 max-h-96 overflow-y-auto text-[13px]">
                  {orders.map((o) => (
                    <div key={o.id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-chrome">
                          OS #{o.id} · {o.plate}
                        </span>
                        <span className="text-ice font-semibold">
                          R$ {(o.totalCents / 100).toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-muted">
                        <span>{STATUS_LABELS[o.status]} · Garantia {o.warrantyDays}d</span>
                        {o.status !== 'done' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await window.motorlab?.updateWorkOrderStatus(o.id, 'done');
                              await loadData();
                            }}
                            className="text-go hover:underline cursor-pointer"
                          >
                            Concluir OS
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
};

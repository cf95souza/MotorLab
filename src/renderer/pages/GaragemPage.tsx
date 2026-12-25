import React, { useEffect, useState } from 'react';
import type {
  BrandRow,
  CustomerRow,
  DiagnosticReportRow,
  ModelRow,
  VehicleRow
} from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SeverityBadge } from '../components/SeverityBadge';

interface GaragemPageProps {
  activeVehicle: VehicleRow | null;
  onSelectVehicle: (vehicle: VehicleRow) => void;
}

export const GaragemPage: React.FC<GaragemPageProps> = ({
  activeVehicle,
  onSelectVehicle
}) => {
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [history, setHistory] = useState<DiagnosticReportRow[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [plate, setPlate] = useState('');
  const [vin, setVin] = useState('');
  const [year, setYear] = useState('2020');
  const [engine, setEngine] = useState('');
  const [km, setKm] = useState('0');
  const [brandId, setBrandId] = useState<number | null>(null);
  const [modelId, setModelId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    const [vList, cList, bList] = await Promise.all([
      window.motorlab?.listVehicles(),
      window.motorlab?.listCustomers(),
      window.motorlab?.listBrands()
    ]);
    if (vList) setVehicles(vList);
    if (cList) setCustomers(cList);
    if (bList && bList.length > 0) {
      setBrands(bList);
      if (!brandId) setBrandId(bList[0].id);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!brandId) return;
    window.motorlab?.listModels(brandId).then((list) => {
      setModels(list);
      setModelId(list[0]?.id ?? null);
    }).catch(() => {});
  }, [brandId]);

  useEffect(() => {
    if (!activeVehicle) {
      setHistory([]);
      return;
    }
    window.motorlab
      ?.listDiagnosticsByVehicle(activeVehicle.id)
      .then(setHistory)
      .catch(() => {});
  }, [activeVehicle]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.motorlab) return;
    setError(null);
    try {
      let customerId: number | null = null;
      if (customerName.trim()) {
        const existing = customers.find(
          (c) => c.name.toLowerCase() === customerName.trim().toLowerCase()
        );
        customerId = existing
          ? existing.id
          : await window.motorlab.upsertCustomer({
              name: customerName.trim(),
              phone: customerPhone.trim() || undefined
            });
      }

      const id = await window.motorlab.upsertVehicle({
        plate,
        vin: vin || undefined,
        brandId,
        modelId,
        customerId,
        year: Number(year) || null,
        engine: engine || undefined,
        km: Number(km) || 0
      });

      await loadAll();
      const updated = await window.motorlab.listVehicles();
      const found = updated.find((v) => v.id === id);
      if (found) onSelectVehicle(found);
      setShowForm(false);
      setPlate('');
      setVin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar veículo.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Garagem
          </h1>
          <p className="text-[13px] text-muted">
            Clientes, veículos por placa, VIN, quilometragem e histórico de diagnósticos
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancelar' : 'Cadastrar veículo'}
        </Button>
      </div>

      {showForm && (
        <Panel>
          <form onSubmit={handleSave} className="p-5 space-y-4">
            <h2 className="font-display font-bold text-[22px] text-chrome">
              Cadastro de veículo e cliente
            </h2>
            {error && <div className="text-[13px] text-redline">{error}</div>}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="Placa (ex.: ABC1D23)"
                className="h-[42px] bg-asphalt border border-steel px-3 font-mono text-chrome uppercase"
              />
              <input
                type="text"
                value={vin}
                onChange={(e) => setVin(e.target.value.toUpperCase())}
                placeholder="VIN / Chassi (opcional)"
                className="h-[42px] bg-asphalt border border-steel px-3 font-mono text-chrome uppercase"
              />
              <select
                value={brandId ?? ''}
                onChange={(e) => setBrandId(Number(e.target.value) || null)}
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <select
                value={modelId ?? ''}
                onChange={(e) => setModelId(Number(e.target.value) || null)}
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="Ano"
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              />
              <input
                type="text"
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                placeholder="Motor (ex.: 1.0 TSI)"
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              />
              <input
                type="number"
                value={km}
                onChange={(e) => setKm(e.target.value)}
                placeholder="Quilometragem"
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nome do cliente"
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Telefone do cliente"
                className="h-[42px] bg-asphalt border border-steel px-3 text-chrome"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary">
                Salvar na garagem
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {vehicles.length === 0 ? (
        <Panel>
          <div className="p-6 text-[14px] text-muted">
            Nenhum veículo cadastrado ainda. Clique em <strong className="text-chrome">Cadastrar veículo</strong> ou selecione uma placa na aba <strong className="text-chrome">Veículos</strong>.
          </div>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {vehicles.map((v) => {
            const isActive = activeVehicle?.id === v.id;
            return (
              <Panel key={v.id} accent={isActive ? 'redline' : 'none'}>
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between text-[12px] text-muted">
                    <span>{v.brandName ?? 'Marca'} {v.modelName ?? ''}</span>
                    <span>{v.year ?? '—'}</span>
                  </div>
                  <div className="font-display font-bold text-[28px] text-chrome leading-none">
                    {v.plate}
                  </div>
                  <div className="text-[13px] text-muted">
                    {v.customerName ? `Cliente: ${v.customerName}` : 'Sem cliente vinculado'} · {v.km.toLocaleString('pt-BR')} km
                  </div>
                  <Button
                    variant={isActive ? 'primary' : 'secondary'}
                    className="w-full"
                    onClick={() => onSelectVehicle(v)}
                  >
                    {isActive ? 'Selecionado no box' : 'Abrir ficha'}
                  </Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {activeVehicle && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel>
            <div className="p-4">
              <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider mb-3">
                Ficha do veículo · {activeVehicle.plate}
              </h2>
              <div className="divide-y divide-steel/60 text-[14px]">
                {[
                  ['Placa', activeVehicle.plate],
                  ['VIN', activeVehicle.vin ?? '—'],
                  ['Quilometragem', `${activeVehicle.km.toLocaleString('pt-BR')} km`],
                  ['Motor', activeVehicle.engine ?? '—'],
                  ['Cliente', activeVehicle.customerName ?? '—']
                ].map(([k, v]) => (
                  <div key={k} className="py-2.5 flex items-center justify-between">
                    <span className="text-muted">{k}</span>
                    <span className="text-chrome font-medium">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="p-4">
              <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider mb-3">
                Histórico de diagnósticos por placa ({history.length})
              </h2>
              {history.length === 0 ? (
                <div className="text-[13px] text-muted py-4">
                  Nenhum diagnóstico salvo para esta placa ainda.
                </div>
              ) : (
                <div className="divide-y divide-steel/60 text-[13px] max-h-56 overflow-y-auto">
                  {history.map((item) => (
                    <div key={item.sessionId} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-chrome font-medium">
                          Sessão #{item.sessionId} · {item.dtcs.length} código(s)
                        </div>
                        <div className="text-muted text-[12px]">
                          {item.startedAt} · {item.dtcs.map((d) => d.code).join(', ') || 'Sem falhas'}
                        </div>
                      </div>
                      <SeverityBadge
                        level={item.dtcs.length > 0 ? 'warning' : 'ok'}
                        label={item.dtcs.length > 0 ? `${item.dtcs.length} DTC` : 'Limpo'}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
};

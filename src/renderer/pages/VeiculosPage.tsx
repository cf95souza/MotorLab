import React, { useEffect, useState } from 'react';
import type { BrandRow, ConnectionState, ModelRow, VehicleRow } from '@shared/types';
import { Button } from '../components/Button';
import { SearchIcon } from '../components/Icons';

interface VeiculosPageProps {
  connectionState: ConnectionState;
  activeVehicle: VehicleRow | null;
  onSelectVehicle: (vehicle: VehicleRow) => void;
  onGoToDiagnostico: () => void;
}

export const VeiculosPage: React.FC<VeiculosPageProps> = ({
  connectionState,
  activeVehicle,
  onSelectVehicle,
  onGoToDiagnostico
}) => {
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<number | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const [year, setYear] = useState<string>('2020');
  const [engine, setEngine] = useState<string>('1.0 / 1.6');
  const [plate, setPlate] = useState<string>('');
  const [vin, setVin] = useState<string>('');
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isLive = connectionState === 'simulator' || connectionState === 'connected';

  const loadBrands = async () => {
    const list = await window.motorlab?.listBrands();
    if (list && list.length > 0) {
      setBrands(list);
      if (!selectedBrandId) {
        setSelectedBrandId(list[0].id);
      }
    }
  };

  useEffect(() => {
    void loadBrands();
    window.motorlab
      ?.getSetting('favorite_brands')
      .then((raw) => {
        if (raw) setFavorites(JSON.parse(raw) as number[]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedBrandId) return;
    window.motorlab
      ?.listModels(selectedBrandId)
      .then((list) => {
        setModels(list);
        setSelectedModelId(list[0]?.id ?? null);
      })
      .catch(() => {});
  }, [selectedBrandId]);

  const toggleFavorite = (brandId: number) => {
    const next = favorites.includes(brandId)
      ? favorites.filter((id) => id !== brandId)
      : [...favorites, brandId];
    setFavorites(next);
    void window.motorlab?.setSetting('favorite_brands', JSON.stringify(next));
  };

  const handleImportFipe = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setStatusMsg('Importando marcas da tabela FIPE...');
    try {
      const res = await window.motorlab.importFipeBrands();
      await loadBrands();
      if (selectedBrandId) {
        await window.motorlab.importFipeModels(selectedBrandId).catch(() => {});
        const updatedModels = await window.motorlab.listModels(selectedBrandId);
        setModels(updatedModels);
      }
      setStatusMsg(`FIPE sincronizada (${res.imported} marcas).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Sem conexão para importar FIPE.');
    } finally {
      setBusy(false);
    }
  };

  const handleReadVin = async () => {
    if (!window.motorlab) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const read = await window.motorlab.readVin();
      if (read) {
        setVin(read);
        setStatusMsg(`VIN lido do veículo: ${read}`);
      } else {
        setStatusMsg('Adaptador não retornou VIN (0902).');
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao ler VIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivateVehicle = async () => {
    if (!window.motorlab) return;
    const cleanPlate = plate.trim().toUpperCase();
    if (!cleanPlate) {
      setStatusMsg('Informe a placa para vincular o carro no box e salvar diagnósticos.');
      return;
    }

    setBusy(true);
    try {
      const id = await window.motorlab.upsertVehicle({
        plate: cleanPlate,
        vin: vin || undefined,
        brandId: selectedBrandId,
        modelId: selectedModelId,
        year: Number(year) || null,
        engine
      });
      const list = await window.motorlab.listVehicles();
      const created = list.find((v) => v.id === id);
      if (created) {
        onSelectVehicle(created);
        onGoToDiagnostico();
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao salvar veículo.');
    } finally {
      setBusy(false);
    }
  };

  const filteredBrands = brands
    .filter((b) => b.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)));

  const activeBrand = brands.find((b) => b.id === selectedBrandId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Qual carro está no box?
          </h1>
          <p className="text-[13px] text-muted">
            {activeVehicle
              ? `Ativo no box: ${activeVehicle.plate} (${activeVehicle.brandName ?? ''} ${activeVehicle.modelName ?? ''})`
              : 'Selecione marca, modelo e placa ou leia o VIN via OBD.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" disabled={busy} onClick={handleImportFipe}>
            Importar FIPE
          </Button>
          <Button variant="primary" disabled={busy || !isLive} onClick={handleReadVin}>
            Ler VIN do carro
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="border border-ice/40 bg-ice/5 px-4 py-2.5 text-[13px] text-ice">
          {statusMsg}
        </div>
      )}

      <div className="relative">
        <SearchIcon className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar marca..."
          className="w-full h-[44px] bg-carbon border border-steel pl-10 pr-4 text-[15px] text-chrome placeholder:text-muted focus:outline-none focus:border-chrome/50"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 max-h-[280px] overflow-y-auto pr-1">
        {filteredBrands.map((brand) => {
          const isSelected = brand.id === selectedBrandId;
          const isFav = favorites.includes(brand.id);
          return (
            <div
              key={brand.id}
              className={`relative h-[80px] bg-carbon border-b-2 transition-colors flex items-center justify-center chamfer-card ${
                isSelected
                  ? 'border-b-redline border-x border-t border-steel bg-[#1A1D23]'
                  : 'border border-steel hover:border-chrome/40'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedBrandId(brand.id)}
                className="w-full h-full font-display font-bold text-[19px] text-chrome cursor-pointer px-3 truncate"
              >
                {brand.name}
              </button>
              <button
                type="button"
                onClick={() => toggleFavorite(brand.id)}
                title={isFav ? 'Remover dos favoritos' : 'Favoritar marca'}
                className={`absolute top-1.5 right-2 text-[12px] cursor-pointer ${
                  isFav ? 'text-amber' : 'text-muted/50 hover:text-chrome'
                }`}
              >
                {isFav ? '★' : '☆'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="border-t border-steel pt-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
        <div>
          <label className="block text-[12px] text-muted mb-1">Marca</label>
          <div className="h-[44px] flex items-center font-display font-bold text-[22px] text-chrome">
            {activeBrand?.name ?? '—'}
          </div>
        </div>

        <div>
          <label className="block text-[12px] text-muted mb-1">Modelo</label>
          <select
            value={selectedModelId ?? ''}
            onChange={(e) => setSelectedModelId(Number(e.target.value) || null)}
            className="w-full h-[44px] bg-carbon border border-steel px-3 text-[14px] text-chrome"
          >
            {models.length === 0 ? (
              <option value="">Sem modelos</option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-[12px] text-muted mb-1">Ano</label>
          <input
            type="text"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full h-[44px] bg-carbon border border-steel px-3 text-[14px] text-chrome"
          />
        </div>

        <div>
          <label className="block text-[12px] text-muted mb-1">Motor</label>
          <input
            type="text"
            value={engine}
            onChange={(e) => setEngine(e.target.value)}
            className="w-full h-[44px] bg-carbon border border-steel px-3 text-[14px] text-chrome"
          />
        </div>

        <div>
          <label className="block text-[12px] text-muted mb-1">Placa *</label>
          <input
            type="text"
            value={plate}
            onChange={(e) => setPlate(e.target.value.toUpperCase())}
            placeholder="ABC1D23"
            className="w-full h-[44px] bg-carbon border border-steel px-3 font-mono text-[14px] text-chrome uppercase"
          />
        </div>

        <Button variant="primary" disabled={busy} onClick={handleActivateVehicle}>
          Conectar neste carro
        </Button>
      </div>
    </div>
  );
};

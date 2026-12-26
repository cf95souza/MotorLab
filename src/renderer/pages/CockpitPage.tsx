import React, { useEffect, useState } from 'react';
import type {
  CockpitSnapshot,
  ConnectionState,
  FuelType,
  RecordingSessionInfo,
  SensorReadingItem,
  SensorSystemCategory,
  SmartAlertEvent
} from '@shared/types';
import { Gauge } from '../components/Gauge';
import { Panel } from '../components/Panel';
import { Button } from '../components/Button';
import { WarningLight } from '../components/WarningLight';
import { TelemetryChart } from '../components/TelemetryChart';
import { BatteryIcon, EngineIcon, ThermometerIcon } from '../components/Icons';

interface CockpitPageProps {
  connectionState: ConnectionState;
  snapshot: CockpitSnapshot | null;
  history: CockpitSnapshot[];
  onOpenConnection: () => void;
}

interface CockpitLayoutPrefs {
  showGauges: boolean;
  showSecondaryStrip: boolean;
  showChart: boolean;
}

const DEFAULT_LAYOUT: CockpitLayoutPrefs = {
  showGauges: true,
  showSecondaryStrip: true,
  showChart: true
};

export const CockpitPage: React.FC<CockpitPageProps> = ({
  connectionState,
  snapshot,
  history,
  onOpenConnection
}) => {
  const [sweepKey, setSweepKey] = useState(0);
  const [customizing, setCustomizing] = useState(false);
  const [layout, setLayout] = useState<CockpitLayoutPrefs>(DEFAULT_LAYOUT);
  const [recording, setRecording] = useState<RecordingSessionInfo>({
    recording: false,
    sessionId: null,
    startedAt: null,
    samplesCount: 0
  });
  const [minVoltage, setMinVoltage] = useState<number | null>(null);
  const [trackArmed, setTrackArmed] = useState(false);
  const [zeroTo100StartMs, setZeroTo100StartMs] = useState<number | null>(null);
  const [zeroTo100Seconds, setZeroTo100Seconds] = useState<number | null>(null);
  const [benchMode, setBenchMode] = useState(false);
  const [fuelType, setFuelType] = useState<FuelType>('flex');
  const [sensors, setSensors] = useState<SensorReadingItem[]>([]);
  const [sensorBounds, setSensorBounds] = useState<Record<string, { min: number; max: number }>>({});
  const [sensorSearch, setSensorSearch] = useState('');
  const [sensorSystem, setSensorSystem] = useState<'all' | SensorSystemCategory>('all');
  const [sensorsBusy, setSensorsBusy] = useState(false);
  const [alerts, setAlerts] = useState<SmartAlertEvent[]>([]);
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [roll80StartMs, setRoll80StartMs] = useState<number | null>(null);
  const [roll80To120Seconds, setRoll80To120Seconds] = useState<number | null>(null);
  const [peaks, setPeaks] = useState<{
    rpm: number | null;
    mapKpa: number | null;
    speedKmh: number | null;
    fuelPressureKpa: number | null;
    oilTempC: number | null;
  }>({ rpm: null, mapKpa: null, speedKmh: null, fuelPressureKpa: null, oilTempC: null });

  const isLive = connectionState === 'simulator' || connectionState === 'connected';

  useEffect(() => {
    window.motorlab
      ?.getSetting('cockpit_layout')
      .then((raw) => {
        if (raw) {
          setLayout({ ...DEFAULT_LAYOUT, ...(JSON.parse(raw) as Partial<CockpitLayoutPrefs>) });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isLive) {
      setSweepKey((k) => k + 1);
    } else {
      setMinVoltage(null);
      setZeroTo100StartMs(null);
      setRoll80StartMs(null);
    }
  }, [isLive]);

  useEffect(() => {
    if (!isLive || !snapshot) return;
    const v = snapshot.batteryVolts;
    if (v !== null && v !== undefined) {
      setMinVoltage((prev) => (prev === null ? v : Math.min(prev, v)));
    }
    const kmh = snapshot.speedKmh;
    if (trackArmed && kmh !== null && kmh !== undefined) {
      if (kmh > 2 && zeroTo100StartMs === null) {
        setZeroTo100StartMs(Date.now());
      } else if (kmh >= 100 && zeroTo100StartMs !== null && zeroTo100Seconds === null) {
        setZeroTo100Seconds(Math.round(((Date.now() - zeroTo100StartMs) / 1000) * 100) / 100);
        setTrackArmed(false);
      }
      if (kmh >= 80 && roll80StartMs === null) {
        setRoll80StartMs(Date.now());
      } else if (kmh >= 120 && roll80StartMs !== null && roll80To120Seconds === null) {
        setRoll80To120Seconds(Math.round(((Date.now() - roll80StartMs) / 1000) * 100) / 100);
      }
    }

    setPeaks((prev) => ({
      rpm: snapshot.rpm !== null ? Math.max(prev.rpm ?? snapshot.rpm, snapshot.rpm) : prev.rpm,
      mapKpa: snapshot.mapKpa !== null ? Math.max(prev.mapKpa ?? snapshot.mapKpa, snapshot.mapKpa) : prev.mapKpa,
      speedKmh: snapshot.speedKmh !== null ? Math.max(prev.speedKmh ?? snapshot.speedKmh, snapshot.speedKmh) : prev.speedKmh,
      fuelPressureKpa:
        snapshot.fuelPressureKpa !== null
          ? Math.max(prev.fuelPressureKpa ?? snapshot.fuelPressureKpa, snapshot.fuelPressureKpa)
          : prev.fuelPressureKpa,
      oilTempC: snapshot.oilTempC !== null ? Math.max(prev.oilTempC ?? snapshot.oilTempC, snapshot.oilTempC) : prev.oilTempC
    }));

    const nowTime = new Date().toLocaleTimeString('pt-BR');
    const newAlerts: SmartAlertEvent[] = [];
    if (snapshot.coolantTempC !== null && snapshot.coolantTempC > 102) {
      newAlerts.push({
        id: `temp-${Date.now()}`,
        ruleId: 'high-temp',
        label: 'Temperatura do motor elevada (> 102 °C)',
        value: snapshot.coolantTempC,
        unit: '°C',
        timestamp: nowTime
      });
    }
    if (v !== null && v < 12.2) {
      newAlerts.push({
        id: `batt-${Date.now()}`,
        ruleId: 'low-batt',
        label: 'Tensão de bateria crítica (< 12,2 V)',
        value: v,
        unit: 'V',
        timestamp: nowTime
      });
    }
    const totalTrim = (snapshot.shortFuelTrimPct ?? 0) + (snapshot.longFuelTrimPct ?? 0);
    if (Math.abs(totalTrim) > 15) {
      newAlerts.push({
        id: `trim-${Date.now()}`,
        ruleId: 'fuel-trim',
        label: 'Correção de mistura fora do padrão (> ±15%)',
        value: Math.round(totalTrim * 10) / 10,
        unit: '%',
        timestamp: nowTime
      });
    }
    if (newAlerts.length > 0) {
      setAlerts((prev) => {
        const latestRule = prev[0]?.ruleId;
        const filtered = newAlerts.filter((a) => a.ruleId !== latestRule);
        return filtered.length > 0 ? [...filtered, ...prev].slice(0, 12) : prev;
      });
    }
  }, [isLive, snapshot, trackArmed, zeroTo100StartMs, zeroTo100Seconds]);

  useEffect(() => {
    if (!recording.recording) return;
    const timer = setInterval(() => {
      window.motorlab?.getRecordingStatus().then(setRecording).catch(() => {});
    }, 500);
    return () => clearInterval(timer);
  }, [recording.recording]);

  const toggleLayoutKey = (key: keyof CockpitLayoutPrefs) => {
    const next = { ...layout, [key]: !layout[key] };
    setLayout(next);
    void window.motorlab?.setSetting('cockpit_layout', JSON.stringify(next));
  };

  const handleToggleRecording = async () => {
    if (!window.motorlab) return;
    if (recording.recording) {
      const stopped = await window.motorlab.stopRecording();
      setRecording(stopped);
    } else {
      const started = await window.motorlab.startRecording();
      setRecording(started);
    }
  };

  const handleReadAllSensors = async () => {
    if (!window.motorlab) return;
    setSensorsBusy(true);
    try {
      const list = await window.motorlab.readAllSensors();
      setSensors(list);
      setSensorBounds((prev) => {
        const next = { ...prev };
        for (const item of list) {
          if (item.value === null) continue;
          const existing = next[item.pid];
          next[item.pid] = existing
            ? { min: Math.min(existing.min, item.value), max: Math.max(existing.max, item.value) }
            : { min: item.value, max: item.value };
        }
        return next;
      });
    } finally {
      setSensorsBusy(false);
    }
  };

  const handleExportCsv = async () => {
    if (!window.motorlab) return;
    setCsvFeedback(null);
    try {
      const csv = await window.motorlab.exportSessionCsv(recording.sessionId ?? undefined);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `motorlab-sessao-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setCsvFeedback('CSV exportado com sucesso.');
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'Grave uma sessão antes de exportar.');
    }
  };

  const rpmValue =
    isLive && snapshot?.rpm !== null && snapshot?.rpm !== undefined ? snapshot.rpm / 1000 : null;
  const rpmDisplay = rpmValue !== null ? rpmValue.toFixed(1).replace('.', ',') : undefined;

  const tempVal = isLive ? snapshot?.coolantTempC ?? null : null;
  const speedVal = isLive ? snapshot?.speedKmh ?? null : null;
  const battVal = isLive ? snapshot?.batteryVolts ?? null : null;

  const pct = (v: number | null | undefined) =>
    isLive && v !== null && v !== undefined ? `${Math.round(v)}%` : '—';

  const trim = (v: number | null | undefined) =>
    isLive && v !== null && v !== undefined
      ? `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`
      : '—';

  const o2 = (v: number | null | undefined) =>
    isLive && v !== null && v !== undefined ? `${v.toFixed(2).replace('.', ',')} V` : '—';

  const barWidth = (v: number | null | undefined) =>
    isLive && v !== null && v !== undefined ? `${Math.min(100, Math.max(0, v))}%` : '0%';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            {connectionState === 'simulator'
              ? 'Cockpit · Simulador'
              : connectionState === 'connected'
              ? 'Cockpit · Ao vivo'
              : 'Cockpit'}
          </h1>
          <p className="text-[13px] text-muted">
            {isLive
              ? 'Telemetria contínua via fila OBD fora da thread da tela.'
              : 'Sem dados ao vivo — conecte o adaptador ELM327 ou ative o Simulador.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" onClick={() => setBenchMode((b) => !b)}>
            {benchMode ? 'Sair Modo Bancada' : 'Modo Bancada'}
          </Button>
          <Button variant="ghost" onClick={() => setCustomizing((c) => !c)}>
            {customizing ? 'Fechar layout' : 'Personalizar layout'}
          </Button>
          <Button variant="secondary" onClick={handleExportCsv}>
            Exportar CSV
          </Button>
          <Button variant="secondary" onClick={onOpenConnection}>
            {isLive ? 'Conexão / Teste' : 'Conectar'}
          </Button>
          <Button variant="primary" disabled={!isLive} onClick={handleToggleRecording}>
            {recording.recording
              ? `Parar gravação (${recording.samplesCount})`
              : 'Gravar sessão'}
          </Button>
        </div>
      </div>

      {csvFeedback && (
        <div className="text-[13px] text-ice bg-carbon border border-steel/60 px-3 py-2">
          {csvFeedback}
        </div>
      )}

      {benchMode && (
        <Panel accent="redline">
          <div className="p-6 bg-asphalt grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div>
              <div className="text-[12px] text-muted uppercase">Rotação</div>
              <div className="font-display font-bold text-[48px] leading-none text-chrome mt-1">
                {isLive && snapshot?.rpm !== null && snapshot?.rpm !== undefined ? snapshot.rpm : '—'}
              </div>
              <div className="text-[12px] text-muted mt-1">RPM</div>
            </div>
            <div>
              <div className="text-[12px] text-muted uppercase">Temperatura</div>
              <div className={`font-display font-bold text-[48px] leading-none mt-1 ${(tempVal ?? 0) > 102 ? 'text-redline' : 'text-go'}`}>
                {tempVal !== null ? `${tempVal}°` : '—'}
              </div>
              <div className="text-[12px] text-muted mt-1">Arrefecimento</div>
            </div>
            <div>
              <div className="text-[12px] text-muted uppercase">Bateria</div>
              <div className={`font-display font-bold text-[48px] leading-none mt-1 ${(battVal ?? 14) < 12.2 ? 'text-amber' : 'text-ice'}`}>
                {battVal !== null ? `${battVal.toFixed(1)}V` : '—'}
              </div>
              <div className="text-[12px] text-muted mt-1">Sistema elétrico</div>
            </div>
            <div>
              <div className="text-[12px] text-muted uppercase">Mistura Total</div>
              <div className="font-display font-bold text-[48px] leading-none text-chrome mt-1">
                {isLive ? trim((snapshot?.shortFuelTrimPct ?? 0) + (snapshot?.longFuelTrimPct ?? 0)) : '—'}
              </div>
              <div className="text-[12px] text-muted mt-1">STFT + LTFT</div>
            </div>
          </div>
        </Panel>
      )}

      {customizing && (
        <Panel>
          <div className="p-4 flex flex-wrap items-center gap-4 text-[13px]">
            <span className="text-muted font-semibold uppercase">Blocos visíveis:</span>
            {[
              ['showGauges', 'Instrumentos circulares'],
              ['showSecondaryStrip', 'Cartões de mistura e sonda'],
              ['showChart', 'Gráficos sobrepostos']
            ].map(([k, label]) => {
              const key = k as keyof CockpitLayoutPrefs;
              return (
                <label key={key} className="inline-flex items-center gap-2 text-chrome cursor-pointer">
                  <input
                    type="checkbox"
                    checked={layout[key]}
                    onChange={() => toggleLayoutKey(key)}
                    className="accent-redline"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </Panel>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <WarningLight
          icon={<EngineIcon className="w-4 h-4" />}
          label={isLive ? 'Motor: em leitura' : 'Motor: sem leitura'}
          active={isLive}
          level="ok"
        />
        <WarningLight
          icon={<ThermometerIcon className="w-4 h-4" />}
          label={`Arrefecimento: ${tempVal !== null ? `${tempVal} °C` : '—'}`}
          active={tempVal !== null}
          level={tempVal !== null && tempVal >= 105 ? 'warning' : 'ok'}
        />
        <WarningLight
          icon={<BatteryIcon className="w-4 h-4" />}
          label={`Bateria: ${battVal !== null ? `${battVal.toFixed(1).replace('.', ',')} V` : '—'}`}
          active={battVal !== null}
          level={battVal !== null && battVal < 12 ? 'critical' : 'ok'}
        />
      </div>

      {layout.showGauges && (
        <div key={sweepKey} className="grid grid-cols-1 lg:grid-cols-3 items-center justify-items-center gap-6 py-2">
          <Gauge
            label="Temperatura do motor"
            unit="°C"
            value={tempVal}
            min={0}
            max={140}
            redlineStart={115}
            size="md"
            sweepOnMount={sweepKey > 0}
          />
          <Gauge
            label="Conta-giros"
            unit="x1000 rpm"
            value={rpmValue}
            displayValue={rpmDisplay}
            min={0}
            max={8}
            redlineStart={6.5}
            size="lg"
            sweepOnMount={sweepKey > 0}
          />
          <Gauge
            label="Velocímetro"
            unit="km/h"
            value={speedVal}
            min={0}
            max={200}
            size="md"
            sweepOnMount={sweepKey > 0}
          />
        </div>
      )}

      {layout.showSecondaryStrip && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Carga', val: pct(snapshot?.engineLoadPct), width: barWidth(snapshot?.engineLoadPct) },
            { label: 'Borboleta', val: pct(snapshot?.throttlePct), width: barWidth(snapshot?.throttlePct) },
            { label: 'Combustível', val: pct(snapshot?.fuelLevelPct), width: barWidth(snapshot?.fuelLevelPct) },
            { label: 'Mistura curta', val: trim(snapshot?.shortFuelTrimPct), width: isLive ? '50%' : '0%' },
            { label: 'Mistura longa', val: trim(snapshot?.longFuelTrimPct), width: isLive ? '50%' : '0%' },
            { label: 'Sonda B1S1', val: o2(snapshot?.o2SensorVolts), width: isLive ? '60%' : '0%' },
            {
              label: 'Bateria',
              val: battVal !== null ? `${battVal.toFixed(1).replace('.', ',')} V` : '—',
              width: battVal !== null ? `${Math.min(100, (battVal / 15) * 100)}%` : '0%'
            }
          ].map((card) => (
            <Panel key={card.label} className="h-[100px]">
              <div className="p-3.5 flex flex-col justify-between h-full">
                <span className="text-[12px] text-muted">{card.label}</span>
                <span className="font-display font-bold text-[26px] leading-none text-ice">
                  {card.val}
                </span>
                <div className="h-1.5 w-full bg-steel/60">
                  <div className="h-full bg-ice transition-all" style={{ width: card.width }} />
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {layout.showChart && <TelemetryChart history={history} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel>
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] text-muted uppercase font-semibold">
              Admissão &amp; Turbo / Vácuo (ao vivo)
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">MAP (Coletor)</span>
                <span className="font-mono text-[18px] text-ice">
                  {isLive && snapshot?.mapKpa !== null && snapshot?.mapKpa !== undefined ? `${snapshot.mapKpa} kPa` : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Fluxo MAF</span>
                <span className="font-mono text-[18px] text-chrome">
                  {isLive && snapshot?.mafGps !== null && snapshot?.mafGps !== undefined ? `${snapshot.mafGps.toFixed(1)} g/s` : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Temp. Ar (IAT)</span>
                <span className="font-mono text-[18px] text-chrome">
                  {isLive && snapshot?.iatC !== null && snapshot?.iatC !== undefined ? `${snapshot.iatC} °C` : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Pedal × Borboleta</span>
                <span className="font-mono text-[15px] text-chrome">
                  {pct(snapshot?.pedalPct)} / {pct(snapshot?.throttlePct)}
                </span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] text-muted uppercase font-semibold">
              Ignição, Combustível &amp; Óleo (ao vivo)
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Avanço Ignição</span>
                <span className="font-mono text-[18px] text-ice">
                  {isLive && snapshot?.timingAdvanceDeg !== null && snapshot?.timingAdvanceDeg !== undefined
                    ? `${snapshot.timingAdvanceDeg.toFixed(1)}°`
                    : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Pressão Comb.</span>
                <span className="font-mono text-[18px] text-chrome">
                  {isLive && snapshot?.fuelPressureKpa !== null && snapshot?.fuelPressureKpa !== undefined
                    ? `${snapshot.fuelPressureKpa} kPa`
                    : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Pressão Rail (GDI)</span>
                <span className="font-mono text-[18px] text-chrome">
                  {isLive && snapshot?.railPressureKpa !== null && snapshot?.railPressureKpa !== undefined
                    ? `${snapshot.railPressureKpa} kPa`
                    : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Temp. Óleo Motor</span>
                <span className={`font-mono text-[18px] ${(snapshot?.oilTempC ?? 0) > 120 ? 'text-redline' : 'text-go'}`}>
                  {isLive && snapshot?.oilTempC !== null && snapshot?.oilTempC !== undefined ? `${snapshot.oilTempC} °C` : '—'}
                </span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[12px] text-muted uppercase font-semibold">
                Emissões &amp; Peak Hold
              </div>
              <button
                type="button"
                onClick={() => setPeaks({ rpm: null, mapKpa: null, speedKmh: null, fuelPressureKpa: null, oilTempC: null })}
                className="text-[11px] text-muted hover:text-chrome cursor-pointer"
              >
                Zerar picos
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Sonda B1S2 (Pós-Cat)</span>
                <span className="font-mono text-[18px] text-chrome">
                  {o2(snapshot?.o2B1S2Volts)}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50">
                <span className="text-[11px] text-muted block">Temp. Catalisador</span>
                <span className="font-mono text-[18px] text-chrome">
                  {isLive && snapshot?.catTempC !== null && snapshot?.catTempC !== undefined ? `${snapshot.catTempC} °C` : '—'}
                </span>
              </div>
              <div className="bg-asphalt p-2.5 border border-steel/50 col-span-2 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-muted block">Picos da Sessão</span>
                  <span className="font-mono text-[13px] text-ice">
                    {peaks.rpm ?? '—'} rpm · {peaks.mapKpa ?? '—'} kPa · {peaks.speedKmh ?? '—'} km/h
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-muted block">EGR / EVAP</span>
                  <span className="font-mono text-[13px] text-chrome">
                    {pct(snapshot?.egrPct)} / {pct(snapshot?.evapPct)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Panel>
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-[12px] text-muted uppercase">
                Saúde da bateria e alternador (RF19)
              </div>
              <div className="text-[14px] text-chrome mt-1">
                Atual:{' '}
                <strong>{battVal !== null ? `${battVal.toFixed(1).replace('.', ',')} V` : '—'}</strong> ·
                Mínima registrada:{' '}
                <strong>{minVoltage !== null ? `${minVoltage.toFixed(1).replace('.', ',')} V` : '—'}</strong>
              </div>
              <div className="text-[12px] text-muted mt-0.5">
                {battVal === null
                  ? 'Aguardando leitura de tensão.'
                  : battVal >= 13.5 && battVal <= 14.8
                  ? 'Alternador carregando dentro da faixa normal.'
                  : battVal < 12.2
                  ? 'Tensão baixa: verificar bateria e alternador.'
                  : 'Tensão em repouso / marcha lenta.'}
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-[12px] text-amber uppercase font-semibold">
                Desempenho 0–100 km/h (RF20) · Apenas uso em pista
              </div>
              <div className="font-display font-bold text-[26px] text-chrome leading-tight mt-0.5">
                {zeroTo100Seconds !== null
                  ? `${zeroTo100Seconds.toFixed(2).replace('.', ',')} s`
                  : trackArmed
                  ? 'Armado (aguardando 100 km/h)...'
                  : 'Pronto'}
              </div>
              {roll80To120Seconds !== null && (
                <div className="text-[12px] text-ice mt-0.5">
                  Retomada 80–120 km/h: <strong>{roll80To120Seconds.toFixed(2).replace('.', ',')} s</strong>
                </div>
              )}
            </div>
            <Button
              variant="secondary"
              disabled={!isLive}
              onClick={() => {
                setZeroTo100Seconds(null);
                setZeroTo100StartMs(null);
                setRoll80To120Seconds(null);
                setRoll80StartMs(null);
                setTrackArmed((a) => !a);
              }}
            >
              {trackArmed ? 'Cancelar' : 'Armar 0–100'}
            </Button>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6">
          <Panel>
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12px] text-muted uppercase font-semibold">
                  Consumo &amp; Mistura Estimados
                </div>
                <select
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value as FuelType)}
                  className="bg-asphalt border border-steel px-2 py-1 text-[12px] text-chrome"
                >
                  <option value="flex">Flex (E27/Etanol)</option>
                  <option value="gasolina">Gasolina</option>
                  <option value="etanol">Etanol</option>
                  <option value="diesel">Diesel</option>
                </select>
              </div>
              {(() => {
                const load = snapshot?.engineLoadPct ?? 0;
                const rpm = snapshot?.rpm ?? 0;
                const kmh = snapshot?.speedKmh ?? 0;
                const maf = snapshot?.mafGps ?? null;
                const afr = fuelType === 'etanol' ? 9.0 : fuelType === 'diesel' ? 14.5 : fuelType === 'flex' ? 12.0 : 14.7;
                const density = fuelType === 'etanol' ? 0.789 : fuelType === 'diesel' ? 0.835 : 0.745;
                const factor = fuelType === 'etanol' ? 1.38 : fuelType === 'diesel' ? 0.78 : fuelType === 'flex' ? 1.15 : 1.0;
                const lph =
                  isLive && maf !== null && maf > 0
                    ? (maf * 3.6) / (afr * density)
                    : isLive && rpm > 0
                    ? Math.max(0.6, ((rpm * load) / 100000) * 3.8 * factor)
                    : null;
                const kml = lph && kmh > 3 ? Math.round((kmh / lph) * 10) / 10 : null;
                const totalTrim = (snapshot?.shortFuelTrimPct ?? 0) + (snapshot?.longFuelTrimPct ?? 0);
                return (
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div>
                      <div className="text-[11px] text-muted">Vazão estimada</div>
                      <div className="font-mono text-[18px] text-chrome">
                        {lph !== null ? `${lph.toFixed(1)} L/h` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">Instantâneo</div>
                      <div className="font-mono text-[18px] text-go">
                        {kml !== null ? `${kml.toFixed(1)} km/L` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">Mistura (ST+LT)</div>
                      <div className={`font-mono text-[18px] ${Math.abs(totalTrim) > 15 ? 'text-amber' : 'text-chrome'}`}>
                        {isLive ? trim(totalTrim) : '—'}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-6">
          <Panel>
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[12px] text-muted uppercase font-semibold">
                  Alertas Inteligentes de Bancada
                </div>
                {alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAlerts([])}
                    className="text-[11px] text-muted hover:text-chrome cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
              {alerts.length === 0 ? (
                <div className="text-[13px] text-muted py-1">
                  Nenhum desvio crítico detectado na sessão atual (Temp &gt; 102 °C, Bateria &lt; 12,2 V ou Mistura &gt; ±15%).
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[96px] overflow-y-auto">
                  {alerts.map((al) => (
                    <div key={al.id} className="text-[12px] flex items-center justify-between bg-asphalt px-2.5 py-1.5 border border-amber/40">
                      <span className="text-amber">{al.label}</span>
                      <span className="font-mono text-chrome">{al.value} {al.unit} · {al.timestamp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      <Panel>
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-muted uppercase">
                Todos os Sensores (PIDs Suportados · Mín / Atual / Máx)
              </div>
              <div className="text-[12px] text-muted">
                Leitura completa de sensores SAE J1979 com destaque automático de valores fora da faixa.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={sensorSearch}
                onChange={(e) => setSensorSearch(e.target.value)}
                placeholder="Buscar sensor ou PID..."
                className="h-[36px] bg-asphalt border border-steel px-2.5 text-[12px] text-chrome"
              />
              <select
                value={sensorSystem}
                onChange={(e) => setSensorSystem(e.target.value as 'all' | SensorSystemCategory)}
                className="h-[36px] bg-asphalt border border-steel px-2 text-[12px] text-chrome"
              >
                <option value="all">Todos os sistemas</option>
                <option value="motor">Motor</option>
                <option value="admissao">Admissão</option>
                <option value="combustivel">Combustível</option>
                <option value="emissoes">Emissões</option>
                <option value="eletrica">Elétrica</option>
              </select>
              <Button variant="secondary" disabled={!isLive || sensorsBusy} onClick={handleReadAllSensors}>
                {sensorsBusy ? 'Lendo...' : 'Atualizar Sensores'}
              </Button>
            </div>
          </div>

          {sensors.length === 0 ? (
            <div className="text-[13px] text-muted py-2">
              Clique em <strong>Atualizar Sensores</strong> com o adaptador ou Simulador ativo para varrer todos os PIDs suportados.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11px] uppercase text-muted border-b border-steel/60">
                  <tr>
                    <th className="py-2 pr-3">PID</th>
                    <th className="py-2 pr-3">Sensor</th>
                    <th className="py-2 pr-3">Sistema</th>
                    <th className="py-2 pr-3 text-right">Mín</th>
                    <th className="py-2 pr-3 text-right">Atual</th>
                    <th className="py-2 text-right">Máx</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel/30">
                  {sensors
                    .filter((s) => (sensorSystem === 'all' ? true : s.system === sensorSystem))
                    .filter((s) =>
                      sensorSearch.trim() === ''
                        ? true
                        : s.name.toLowerCase().includes(sensorSearch.toLowerCase()) ||
                          s.pid.toLowerCase().includes(sensorSearch.toLowerCase())
                    )
                    .map((s) => {
                      const bounds = sensorBounds[s.pid];
                      return (
                        <tr key={s.pid} className={s.outOfRange ? 'bg-redline/10' : ''}>
                          <td className="py-1.5 pr-3 font-mono text-ice">{s.pid}</td>
                          <td className="py-1.5 pr-3 text-chrome">{s.name}</td>
                          <td className="py-1.5 pr-3 text-muted uppercase text-[11px]">{s.system}</td>
                          <td className="py-1.5 pr-3 font-mono text-right text-muted">
                            {bounds ? `${bounds.min}` : '—'}
                          </td>
                          <td className={`py-1.5 pr-3 font-mono text-right font-semibold ${s.outOfRange ? 'text-redline' : 'text-go'}`}>
                            {s.value !== null ? `${s.value} ${s.unit}` : '—'}
                          </td>
                          <td className="py-1.5 font-mono text-right text-muted">
                            {bounds ? `${bounds.max}` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
};

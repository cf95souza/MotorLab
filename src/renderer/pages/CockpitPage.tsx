import React, { useEffect, useState } from 'react';
import type { CockpitSnapshot, ConnectionState, RecordingSessionInfo } from '@shared/types';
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
          <Button variant="ghost" onClick={() => setCustomizing((c) => !c)}>
            {customizing ? 'Fechar layout' : 'Personalizar layout'}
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
            </div>
            <Button
              variant="secondary"
              disabled={!isLive}
              onClick={() => {
                setZeroTo100Seconds(null);
                setZeroTo100StartMs(null);
                setTrackArmed((a) => !a);
              }}
            >
              {trackArmed ? 'Cancelar' : 'Armar 0–100'}
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
};

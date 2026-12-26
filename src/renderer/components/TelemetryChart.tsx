import React, { useState } from 'react';
import type { CockpitSnapshot } from '@shared/types';
import { Panel } from './Panel';

interface TelemetryChartProps {
  history: CockpitSnapshot[];
}

type SeriesKey =
  | 'rpm'
  | 'speedKmh'
  | 'engineLoadPct'
  | 'throttlePct'
  | 'pedalPct'
  | 'coolantTempC'
  | 'mapKpa'
  | 'mafGps'
  | 'timingAdvanceDeg'
  | 'o2SensorVolts'
  | 'o2B1S2Volts'
  | 'fuelPressureKpa';

const SERIES_META: Record<SeriesKey, { label: string; color: string; min?: number; max: number; unit: string }> = {
  rpm: { label: 'RPM', color: '#E10600', max: 8000, unit: 'rpm' },
  speedKmh: { label: 'Velocidade', color: '#3EC8FF', max: 200, unit: 'km/h' },
  engineLoadPct: { label: 'Carga', color: '#2BD576', max: 100, unit: '%' },
  throttlePct: { label: 'Borboleta', color: '#FFB000', max: 100, unit: '%' },
  pedalPct: { label: 'Pedal', color: '#F97316', max: 100, unit: '%' },
  coolantTempC: { label: 'Temp. Motor', color: '#E8EBEF', max: 140, unit: '°C' },
  mapKpa: { label: 'MAP', color: '#A855F7', max: 250, unit: 'kPa' },
  mafGps: { label: 'MAF', color: '#14B8A6', max: 150, unit: 'g/s' },
  timingAdvanceDeg: { label: 'Avanço', color: '#EC4899', min: -10, max: 50, unit: '°' },
  o2SensorVolts: { label: 'Sonda B1S1', color: '#22C55E', max: 1.0, unit: 'V' },
  o2B1S2Volts: { label: 'Sonda B1S2', color: '#FACC15', max: 1.0, unit: 'V' },
  fuelPressureKpa: { label: 'Pressão Comb.', color: '#38BDF8', max: 600, unit: 'kPa' }
};

const PRESETS: Record<string, SeriesKey[]> = {
  geral: ['rpm', 'speedKmh', 'engineLoadPct'],
  sondas: ['o2SensorVolts', 'o2B1S2Volts'],
  admissao: ['mapKpa', 'mafGps', 'throttlePct', 'pedalPct'],
  ignicao: ['rpm', 'timingAdvanceDeg', 'fuelPressureKpa']
};

export const TelemetryChart: React.FC<TelemetryChartProps> = ({ history }) => {
  const [enabled, setEnabled] = useState<Record<SeriesKey, boolean>>({
    rpm: true,
    speedKmh: true,
    engineLoadPct: true,
    throttlePct: false,
    pedalPct: false,
    coolantTempC: false,
    mapKpa: false,
    mafGps: false,
    timingAdvanceDeg: false,
    o2SensorVolts: false,
    o2B1S2Volts: false,
    fuelPressureKpa: false
  });

  const applyPreset = (keys: SeriesKey[]) => {
    const next = { ...enabled };
    (Object.keys(next) as SeriesKey[]).forEach((k) => {
      next[k] = keys.includes(k);
    });
    setEnabled(next);
  };

  const width = 900;
  const height = 180;
  const padX = 12;
  const padY = 14;

  const toggle = (key: SeriesKey) => {
    setEnabled((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const buildPath = (key: SeriesKey) => {
    const meta = SERIES_META[key];
    const points: string[] = [];
    const count = history.length;
    if (count < 2) return '';
    const min = meta.min ?? 0;
    const span = meta.max - min;

    history.forEach((snap, idx) => {
      const raw = snap[key];
      if (raw === null || raw === undefined) return;
      const x = padX + (idx / (count - 1)) * (width - padX * 2);
      const norm = Math.min(1, Math.max(0, (raw - min) / span));
      const y = height - padY - norm * (height - padY * 2);
      points.push(`${points.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    });

    return points.join(' ');
  };

  return (
    <Panel>
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-muted uppercase tracking-wider mr-2">
              Gráficos sobrepostos
            </span>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS.geral)}
              className="px-2 py-0.5 text-[11px] border border-steel text-ice hover:border-chrome/50 cursor-pointer"
            >
              Geral
            </button>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS.sondas)}
              className="px-2 py-0.5 text-[11px] border border-steel text-ice hover:border-chrome/50 cursor-pointer"
            >
              Sondas B1S1×B1S2
            </button>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS.admissao)}
              className="px-2 py-0.5 text-[11px] border border-steel text-ice hover:border-chrome/50 cursor-pointer"
            >
              Admissão
            </button>
            <button
              type="button"
              onClick={() => applyPreset(PRESETS.ignicao)}
              className="px-2 py-0.5 text-[11px] border border-steel text-ice hover:border-chrome/50 cursor-pointer"
            >
              Ignição/Comb.
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => {
              const meta = SERIES_META[key];
              const active = enabled[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggle(key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[12px] font-semibold cursor-pointer ${
                    active ? 'border-chrome/40 bg-steel/40 text-chrome' : 'border-steel text-muted'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border border-steel/70 bg-asphalt p-2">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[160px]">
            {[0.25, 0.5, 0.75].map((ratio) => {
              const y = padY + ratio * (height - padY * 2);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="#2A2F37"
                  strokeDasharray="4 4"
                />
              );
            })}

            {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => {
              if (!enabled[key]) return null;
              const d = buildPath(key);
              if (!d) return null;
              return (
                <path
                  key={key}
                  d={d}
                  fill="none"
                  stroke={SERIES_META[key].color}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              );
            })}
          </svg>
          {history.length < 2 && (
            <div className="text-center text-[12px] text-muted pb-1">
              Aguardando amostras ao vivo para desenhar as curvas...
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
};

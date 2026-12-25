import React, { useState } from 'react';
import type { CockpitSnapshot } from '@shared/types';
import { Panel } from './Panel';

interface TelemetryChartProps {
  history: CockpitSnapshot[];
}

type SeriesKey = 'rpm' | 'speedKmh' | 'engineLoadPct' | 'throttlePct' | 'coolantTempC';

const SERIES_META: Record<SeriesKey, { label: string; color: string; max: number; unit: string }> = {
  rpm: { label: 'RPM', color: '#E10600', max: 8000, unit: 'rpm' },
  speedKmh: { label: 'Velocidade', color: '#3EC8FF', max: 200, unit: 'km/h' },
  engineLoadPct: { label: 'Carga', color: '#2BD576', max: 100, unit: '%' },
  throttlePct: { label: 'Borboleta', color: '#FFB000', max: 100, unit: '%' },
  coolantTempC: { label: 'Temp.', color: '#E8EBEF', max: 140, unit: '°C' }
};

export const TelemetryChart: React.FC<TelemetryChartProps> = ({ history }) => {
  const [enabled, setEnabled] = useState<Record<SeriesKey, boolean>>({
    rpm: true,
    speedKmh: true,
    engineLoadPct: true,
    throttlePct: false,
    coolantTempC: false
  });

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

    history.forEach((snap, idx) => {
      const raw = snap[key];
      if (raw === null || raw === undefined) return;
      const x = padX + (idx / (count - 1)) * (width - padX * 2);
      const norm = Math.min(1, Math.max(0, raw / meta.max));
      const y = height - padY - norm * (height - padY * 2);
      points.push(`${points.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    });

    return points.join(' ');
  };

  return (
    <Panel>
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-muted uppercase tracking-wider">
            Gráficos sobrepostos (escala normalizada 0–100%)
          </span>
          <div className="flex flex-wrap items-center gap-2">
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

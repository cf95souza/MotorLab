import React from 'react';

interface GaugeProps {
  label: string;
  unit: string;
  value: number | null;
  min: number;
  max: number;
  redlineStart?: number;
  size?: 'lg' | 'md';
  displayValue?: string;
  sweepOnMount?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}

export const Gauge: React.FC<GaugeProps> = ({
  label,
  unit,
  value,
  min,
  max,
  redlineStart,
  size = 'md',
  displayValue,
  sweepOnMount = false
}) => {
  const dim = size === 'lg' ? 320 : 210;
  const cx = dim / 2;
  const cy = dim / 2;
  const r = dim * 0.42;

  const startAngle = -135;
  const endAngle = 135;
  const totalSpan = 270;

  const clamped = value === null ? min : Math.min(max, Math.max(min, value));
  const ratio = (clamped - min) / (max - min || 1);
  const needleAngle = value === null ? startAngle : startAngle + ratio * totalSpan;

  const redStartAngle =
    redlineStart !== undefined
      ? startAngle + ((redlineStart - min) / (max - min || 1)) * totalSpan
      : null;

  const tickCount = size === 'lg' ? 8 : 7;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const tRatio = i / tickCount;
    const angle = startAngle + tRatio * totalSpan;
    const tickVal = Math.round(min + tRatio * (max - min));
    const outer = polarToCartesian(cx, cy, r - 6, angle);
    const inner = polarToCartesian(cx, cy, r - (size === 'lg' ? 18 : 13), angle);
    const labelPos = polarToCartesian(cx, cy, r - (size === 'lg' ? 34 : 25), angle);
    const isRed = redlineStart !== undefined && tickVal >= redlineStart;
    return { angle, tickVal, outer, inner, labelPos, isRed };
  });

  const formattedValue =
    value === null ? '—' : displayValue ?? String(Math.round(value * 10) / 10);

  return (
    <div className="flex flex-col items-center select-none" aria-label={`${label}: ${formattedValue} ${unit}`}>
      <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`} className="overflow-visible">
        <circle
          cx={cx}
          cy={cy}
          r={r + 8}
          fill="#0E1013"
          stroke="#2A2F37"
          strokeWidth={size === 'lg' ? 4 : 3}
        />

        <path
          d={describeArc(cx, cy, r, startAngle, endAngle)}
          fill="none"
          stroke="#2A2F37"
          strokeWidth={size === 'lg' ? 10 : 7}
          strokeLinecap="butt"
        />

        {redStartAngle !== null && (
          <path
            d={describeArc(cx, cy, r, redStartAngle, endAngle)}
            fill="none"
            stroke="#E10600"
            strokeWidth={size === 'lg' ? 10 : 7}
            strokeLinecap="butt"
          />
        )}

        {ticks.map((t) => (
          <g key={t.tickVal}>
            <line
              x1={t.outer.x}
              y1={t.outer.y}
              x2={t.inner.x}
              y2={t.inner.y}
              stroke={t.isRed ? '#E10600' : '#E8EBEF'}
              strokeWidth={size === 'lg' ? 2.5 : 1.75}
            />
            <text
              x={t.labelPos.x}
              y={t.labelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={t.isRed ? '#9AA3AE' : '#E8EBEF'}
              fontSize={size === 'lg' ? 18 : 13}
              fontFamily="Saira, sans-serif"
            >
              {t.tickVal}
            </text>
          </g>
        ))}

        {/* Needle */}
        <g
          style={
            {
              transformOrigin: `${cx}px ${cy}px`,
              transform: `rotate(${needleAngle}deg)`,
              '--needle-deg': `${needleAngle}deg`
            } as React.CSSProperties
          }
          className={sweepOnMount ? 'gauge-needle-sweep' : 'transition-transform duration-200 ease-out'}
        >
          <polygon
            points={`${cx - (size === 'lg' ? 3 : 2)},${cy} ${cx + (size === 'lg' ? 3 : 2)},${cy} ${cx},${cy - r + 14}`}
            fill={value === null ? '#2A2F37' : '#E10600'}
          />
        </g>

        <circle cx={cx} cy={cy} r={size === 'lg' ? 10 : 7} fill="#E8EBEF" />

        <text
          x={cx}
          y={cy + (size === 'lg' ? 54 : 36)}
          textAnchor="middle"
          fill="#E8EBEF"
          fontFamily="Saira Condensed, sans-serif"
          fontWeight={700}
          fontSize={size === 'lg' ? 42 : 26}
        >
          {formattedValue}
        </text>
        <text
          x={cx}
          y={cy + (size === 'lg' ? 76 : 53)}
          textAnchor="middle"
          fill="#9AA3AE"
          fontFamily="Saira, sans-serif"
          fontSize={size === 'lg' ? 14 : 12}
        >
          {unit}
        </text>
      </svg>
    </div>
  );
};

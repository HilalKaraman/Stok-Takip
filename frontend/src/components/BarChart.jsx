import { useEffect, useRef, useState } from 'react';
import { formatCompact, formatDay, formatMoney } from '../lib/format';

const SIZE = { height: 220, left: 44, bottom: 24, top: 8 };
const DAY_LABEL_WIDTH = 64;
const MAX_BAR = 24;
const GAP = 2;
const TICKS = 4;

function niceMax(value) {
  if (value <= 0) return TICKS * 25;
  const step = 10 ** Math.floor(Math.log10(value / TICKS));
  const nice = [1, 2, 2.5, 5, 10].find((factor) => factor * step * TICKS >= value);
  return nice * step * TICKS;
}

// Üstü yuvarlak, tabanı düz sütun.
function barPath(x, y, width, height) {
  const radius = Math.min(4, height, width / 2);
  return `M${x},${y + height} v${radius - height} q0,${-radius} ${radius},${-radius}
    h${width - 2 * radius} q${radius},0 ${radius},${radius} v${height - radius} z`;
}

// Grafik gerçek genişliğinde çizilir: telefonda yazılar küçülmez.
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function Grid({ max, scale, width }) {
  return Array.from({ length: TICKS + 1 }, (_, index) => (max / TICKS) * index).map((value) => (
    <g key={value}>
      <line className="grid" x1={SIZE.left} x2={width} y1={scale(value)} y2={scale(value)} />
      <text x={SIZE.left - 6} y={scale(value) + 4} textAnchor="end">{formatCompact(value)}</text>
    </g>
  ));
}

function DayColumn({ x, slot, values, scale, onHover }) {
  const width = Math.max(3, Math.min(MAX_BAR, (slot * 0.8) / values.length - GAP));
  const start = x + (slot - values.length * (width + GAP)) / 2;
  return (
    <g onPointerEnter={onHover} onClick={onHover}>
      <rect className="hit" x={x} y={SIZE.top} width={slot} height={scale(0) - SIZE.top} />
      {values.map((value, index) => value > 0 && (
        <path key={index} className={`series-${index + 1}`}
          d={barPath(start + index * (width + GAP), scale(value), width, scale(0) - scale(value))} />
      ))}
    </g>
  );
}

function groupByDay(rows, branches) {
  const days = new Map();
  for (const row of rows) {
    if (!days.has(row.day)) days.set(row.day, branches.map(() => 0));
    days.get(row.day)[branches.findIndex((branch) => branch.id === row.branchId)] = row.revenue;
  }
  return [...days].map(([day, values]) => ({ day, values }));
}

// Şube renkleri şubeye bağlıdır: filtre değişse de aynı şube aynı renkte kalır.
export default function BarChart({ rows, branches }) {
  const [hovered, setHovered] = useState(null);
  const [ref, width] = useWidth();
  const days = groupByDay(rows, branches);
  const max = niceMax(Math.max(0, ...days.flatMap((d) => d.values)));
  const plotHeight = SIZE.height - SIZE.bottom - SIZE.top;
  const scale = (value) => SIZE.top + plotHeight * (1 - Math.max(0, value) / max);
  const slot = Math.max(1, width - SIZE.left) / Math.max(1, days.length);
  const labelEvery = Math.max(1, Math.ceil(DAY_LABEL_WIDTH / slot));
  const active = days[hovered];

  return (
    <figure ref={ref} className="chart" onPointerLeave={() => setHovered(null)}>
      <figcaption className="legend">
        {branches.map((branch, index) => (
          <span key={branch.id}><i className={`series-${index + 1}`} />{branch.name}</span>
        ))}
        <output>
          {active && `${formatDay(active.day)}: ${active.values.map((v, i) => `${branches[i].name} ${formatMoney(v)}`).join(' · ')}`}
        </output>
      </figcaption>
      <svg width={width} height={SIZE.height} role="img" aria-label="Günlük satış grafiği">
        <Grid max={max} scale={scale} width={width} />
        {days.map((day, index) => (
          <g key={day.day}>
            <DayColumn x={SIZE.left + index * slot} slot={slot} values={day.values} scale={scale}
              onHover={() => setHovered(index)} />
            {index % labelEvery === 0 && (
              <text x={SIZE.left + index * slot + slot / 2} y={SIZE.height - 6} textAnchor="middle">
                {formatDay(day.day)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <details>
        <summary>Tablo olarak göster</summary>
        <table>
          <thead><tr><th>Gün</th>{branches.map((b) => <th key={b.id}>{b.name}</th>)}</tr></thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}><td>{formatDay(d.day)}</td>{d.values.map((v, i) => <td key={i}>{formatMoney(v)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

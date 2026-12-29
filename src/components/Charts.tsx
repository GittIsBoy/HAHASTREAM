import { useMemo, useState } from 'react';
import type { MatchEvent, MatchOutcome } from '../types/hahastream';

/**
 * Smooth SVG spline helper using Catmull-Rom -> cubic Bezier segments.
 */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function MiniSparkline({
  values,
  color,
  id,
  light = false,
}: {
  values: number[];
  color: string;
  id: string;
  light?: boolean;
}) {
  const safeVals = values.length >= 2 ? values : [0, 0];
  const w = 220;
  const h = 44;
  const padY = 6;
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = Math.max(1, max - min);

  const pts = safeVals.map((v, i) => ({
    x: (i / (safeVals.length - 1)) * w,
    y: h - padY - ((v - min) / span) * (h - padY * 2),
  }));

  const linePath = buildSmoothPath(pts);
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-11 overflow-visible">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={light ? 0.28 : 0.34} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface RankTrendChartProps {
  matches: MatchEvent[];
  currentValue: number;
  targetValue: number;
  winDelta: number;
  lossDelta: number;
  accent: string;
  unitLabel: string;
}

export function RankTrendChart({
  matches,
  currentValue,
  targetValue,
  winDelta,
  lossDelta,
  accent,
  unitLabel,
}: RankTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const chrono = [...matches].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    // Reconstruct progression backward from current value so the line ends exactly at currentValue
    let val = currentValue;
    const revPoints: Array<{ label: string; value: number; outcome: MatchOutcome | 'start' }> = [
      { label: 'Now', value: val, outcome: chrono.length > 0 ? chrono[chrono.length - 1].outcome : 'start' },
    ];
    for (let i = chrono.length - 1; i >= 0; i--) {
      const m = chrono[i];
      const delta =
        typeof m.deltaApplied === 'number'
          ? m.deltaApplied
          : m.outcome === 'win'
            ? winDelta
            : -lossDelta;
      val = Math.max(0, val - delta);
      const d = new Date(m.createdAt);
      const timeLabel = Number.isNaN(d.getTime())
        ? `M${i + 1}`
        : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
      revPoints.push({ label: timeLabel, value: val, outcome: i === 0 ? 'start' : chrono[i - 1].outcome });
    }

    const ordered = revPoints.reverse();
    // If very few matches exist, pad a smooth realistic recent ramp ending on real currentValue
    if (ordered.length < 6) {
      const padCount = 6 - ordered.length;
      const startVal = Math.max(0, ordered[0].value - Math.max(1, winDelta * 2));
      const pad: typeof ordered = [];
      for (let i = 0; i < padCount; i++) {
        const t = i / padCount;
        const wave = i % 2 === 0 ? 0 : Math.max(1, winDelta);
        pad.push({
          label: `S-${padCount - i}`,
          value: Math.round(startVal + (ordered[0].value - startVal) * t + (i === padCount - 1 ? 0 : wave * 0.4)),
          outcome: 'start',
        });
      }
      return [...pad, ...ordered];
    }
    return ordered.slice(-14);
  }, [matches, currentValue, winDelta, lossDelta]);

  const w = 640;
  const h = 216;
  const padL = 42;
  const padR = 18;
  const padT = 22;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const vals = series.map((s) => s.value);
  const minRaw = Math.min(...vals);
  const maxRaw = Math.max(...vals);
  const spanRaw = Math.max(10, maxRaw - minRaw);
  const yMin = Math.max(0, Math.floor((minRaw - spanRaw * 0.25) / 5) * 5);
  const yMax = Math.ceil((maxRaw + spanRaw * 0.3) / 5) * 5;
  const yRange = Math.max(1, yMax - yMin);

  const toX = (i: number) => padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
  const toY = (v: number) => padT + plotH - ((v - yMin) / yRange) * plotH;

  const pts = series.map((s, i) => ({ x: toX(i), y: toY(s.value), ...s }));
  const linePath = buildSmoothPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [yMin, Math.round(yMin + yRange / 2), yMax];
  const activeIdx = hoverIdx ?? pts.length - 1;
  const activePt = pts[activeIdx];
  const targetVisible = targetValue >= yMin && targetValue <= yMax;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[216px] overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="rank-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {yTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#6f7584] font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Dashed target reference line */}
        {targetVisible ? (
          <g>
            <line
              x1={padL}
              y1={toY(targetValue)}
              x2={w - padR}
              y2={toY(targetValue)}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padL + 6}
              y={toY(targetValue) - 6}
              className="fill-[#9ea3b0] font-mono text-[10px]"
            >
              Target {targetValue} {unitLabel}
            </text>
          </g>
        ) : (
          <g>
            <line
              x1={padL}
              y1={padT + 2}
              x2={w - padR}
              y2={padT + 2}
              stroke="rgba(255,255,255,0.2)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={w - padR}
              y={padT - 5}
              textAnchor="end"
              className="fill-[#9ea3b0] font-mono text-[10px]"
            >
              Target {targetValue} {unitLabel} ↑
            </text>
          </g>
        )}

        {/* Area & spline */}
        <path d={areaPath} fill="url(#rank-trend-fill)" />
        <path
          d={linePath}
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Vertical indicator on active point */}
        <line
          x1={activePt.x}
          y1={activePt.y}
          x2={activePt.x}
          y2={padT + plotH}
          stroke="rgba(255,255,255,0.16)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <circle
          cx={activePt.x}
          cy={activePt.y}
          r="5"
          fill="#0f1115"
          stroke={accent}
          strokeWidth="2.5"
        />

        {/* X labels (first, middle, last) */}
        {[0, Math.floor((pts.length - 1) / 2), pts.length - 1]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((idx) => (
            <text
              key={idx}
              x={pts[idx].x}
              y={h - 6}
              textAnchor={idx === 0 ? 'start' : idx === pts.length - 1 ? 'end' : 'middle'}
              className="fill-[#6f7584] font-mono text-[10px]"
            >
              {pts[idx].label}
            </text>
          ))}

        {/* Hover hit targets */}
        {pts.map((pt, idx) => (
          <rect
            key={idx}
            x={pt.x - plotW / Math.max(2, pts.length * 2)}
            y={padT}
            width={plotW / Math.max(1, pts.length - 1)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(idx)}
            className="cursor-crosshair"
          />
        ))}
      </svg>

      {/* Crisp floating pill readout matching the lookbook tooltip */}
      <div
        className="pointer-events-none absolute top-1 px-2.5 py-1 rounded-full bg-[#1b1e25] border border-white/15 font-mono text-[11px] text-ink tabular flex items-center gap-1.5"
        style={{
          left: `${Math.min(72, Math.max(8, (activePt.x / w) * 100 - 10))}%`,
        }}
      >
        <span className="text-ink-muted">{activePt.label}</span>
        <span className="font-semibold" style={{ color: accent }}>
          {activePt.value}
        </span>
      </div>
    </div>
  );
}

interface ProgressRingsProps {
  goalPct: number;
  winRate: number;
  syncPct: number;
  goalColor: string;
}

/**
 * Three crisp concentric rings inspired by the lookbook's Ring aktivitas module.
 */
export function ProgressRings({
  goalPct,
  winRate,
  syncPct,
  goalColor,
}: ProgressRingsProps) {
  const rings = [
    { r: 58, pct: Math.max(3, Math.min(100, goalPct)), color: goalColor, track: 'rgba(245, 181, 68, 0.14)' },
    { r: 44, pct: Math.max(3, Math.min(100, winRate)), color: '#34d399', track: 'rgba(52, 211, 153, 0.14)' },
    { r: 30, pct: Math.max(3, Math.min(100, syncPct)), color: '#4c9aff', track: 'rgba(76, 154, 255, 0.14)' },
  ];

  return (
    <svg width="144" height="144" viewBox="0 0 144 144" className="shrink-0 -rotate-90">
      {rings.map((ring, idx) => {
        const c = 2 * Math.PI * ring.r;
        const offset = c * (1 - ring.pct / 100);
        return (
          <g key={idx}>
            <circle
              cx="72"
              cy="72"
              r={ring.r}
              fill="none"
              stroke={ring.track}
              strokeWidth="10"
            />
            <circle
              cx="72"
              cy="72"
              r={ring.r}
              fill="none"
              stroke={ring.color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
              className="transition-[stroke-dashoffset] duration-700 ease-studio"
            />
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Compact rounded-tile win/loss intensity matrix inspired by Jam aktif.
 */
export function SessionHeatmap({
  recentOutcomes,
}: {
  recentOutcomes: MatchOutcome[];
}) {
  const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const cols = 10;

  // Seed deterministic visual density anchored to real recent match outcomes
  const grid = useMemo(() => {
    const out: Array<Array<'win' | 'loss' | 'strong-win' | 'empty'>> = [];
    for (let r = 0; r < days.length; r++) {
      const row: Array<'win' | 'loss' | 'strong-win' | 'empty'> = [];
      for (let c = 0; c < cols; c++) {
        if (r === days.length - 1 && c >= cols - recentOutcomes.length) {
          const outcome = recentOutcomes[c - (cols - recentOutcomes.length)];
          row.push(outcome === 'win' ? 'strong-win' : 'loss');
        } else {
          row.push('empty');
        }
      }
      out.push(row);
    }
    return out;
  }, [recentOutcomes]);

  const cellColor = (state: 'win' | 'loss' | 'strong-win' | 'empty') => {
    if (state === 'strong-win') return '#34d399';
    if (state === 'win') return 'rgba(52, 211, 153, 0.38)';
    if (state === 'loss') return 'rgba(244, 101, 110, 0.42)';
    return 'rgba(255, 255, 255, 0.05)';
  };

  return (
    <div className="flex flex-col gap-1.5">
      {grid.map((row, rIdx) => (
        <div key={days[rIdx]} className="flex items-center gap-1.5">
          <span className="w-7 text-[11px] font-mono text-ink-muted shrink-0">{days[rIdx]}</span>
          <div className="grid grid-cols-10 gap-1.5 flex-1">
            {row.map((cell, cIdx) => (
              <div
                key={cIdx}
                className="h-5 rounded-[5px] transition-colors duration-150"
                style={{ backgroundColor: cellColor(cell) }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

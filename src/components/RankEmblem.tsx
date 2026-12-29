import type { RankEmblemId } from '../types/hahastream';
import { getEmblemSrcById } from '../lib/stats';

interface RankEmblemProps {
  emblemId: RankEmblemId | string;
  size?: number;
  animate?: boolean;
  impactKey?: string | number | null;
}

export function RankEmblem({
  emblemId,
  size = 88,
  animate = true,
  impactKey = null,
}: RankEmblemProps) {
  const src = getEmblemSrcById(emblemId);

  return (
    <div
      key={impactKey ?? 'static'}
      className={`relative shrink-0 flex items-center justify-center overflow-hidden rounded-[10px] ${
        impactKey && animate ? 'anim-emblem-impact' : ''
      }`}
      style={{ width: size, height: size }}
    >
      <div className={`w-full h-full flex items-center justify-center ${animate ? 'anim-emblem-float' : ''}`}>
        {src ? (
          <img
            src={src}
            alt={emblemId}
            draggable={false}
            className="w-full h-full object-contain select-none"
          />
        ) : (
          <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true">
            <path d="M48 10L78 36L48 86L18 36L48 10Z" fill="#18191c" stroke="#4c9aff" strokeWidth="3.5" />
            <path d="M48 28L64 42L48 56L32 42L48 28Z" fill="#4c9aff" fillOpacity="0.8" />
          </svg>
        )}
      </div>

      {animate ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="anim-emblem-sheen h-full w-1/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.42) 50%, transparent 100%)',
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function StarIcon({ size = 18, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <img
      src="/emblems/mlbb/star.webp"
      alt="Star"
      draggable={false}
      width={size}
      height={size}
      className="shrink-0 object-contain select-none"
      style={{
        width: size,
        height: size,
        opacity: filled ? 1 : 0.2,
        filter: filled ? 'none' : 'grayscale(1)',
      }}
    />
  );
}

export function ShieldIcon({ active, size = 15 }: { active: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M12 2.5L20 6V12C20 17 16.5 20.5 12 22C7.5 20.5 4 17 4 12V6L12 2.5Z"
        fill={active ? 'rgba(76, 154, 255, 0.28)' : 'rgba(255, 255, 255, 0.04)'}
        stroke={active ? '#4c9aff' : 'rgba(255, 255, 255, 0.22)'}
        strokeWidth="1.8"
      />
      {active ? <path d="M12 7L15 11.5L12 16L9 11.5L12 7Z" fill="#7cb7ff" /> : null}
    </svg>
  );
}

import type { ConnectionStatus } from '../types/hahastream';
import { STATUS_META } from '../lib/stats';

interface StatusDotProps {
  status: ConnectionStatus;
  showLabel?: boolean;
  className?: string;
}

export function StatusDot({ status, showLabel = true, className = '' }: StatusDotProps) {
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.dotColor }}
        aria-hidden="true"
      />
      {showLabel ? (
        <span className="text-[12px] font-medium leading-none" style={{ color: meta.textColor }}>
          {meta.label}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Official HAHASTREAM monogram mark: geometric H + forward stream arrow
 * with one electric teal broadcast accent bar.
 */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <img
      src="/hahastream-logo.svg"
      alt="HAHASTREAM"
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 select-none rounded-[9px]"
      style={{ width: size, height: size }}
    />
  );
}

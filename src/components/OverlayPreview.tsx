import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { PublicOverlaySnapshot } from '../types/hahastream';
import { OverlayRenderer } from './OverlayRenderer';

interface OverlayPreviewProps {
  snapshot: PublicOverlaySnapshot;
  isTestPing: boolean;
  className: string;
}

interface PreviewSize {
  width: number;
  height: number;
  scale: number;
}

export function OverlayPreview({ snapshot, isTestPing, className }: OverlayPreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<PreviewSize>({ width: 0, height: 0, scale: 1 });

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const updateSize = () => {
      const viewportStyle = window.getComputedStyle(viewport);
      const horizontalPadding =
        Number.parseFloat(viewportStyle.paddingLeft) + Number.parseFloat(viewportStyle.paddingRight);
      const availableWidth = Math.max(0, viewport.clientWidth - horizontalPadding);
      const contentWidth = content.offsetWidth;
      const contentHeight = content.offsetHeight;
      if (availableWidth === 0 || contentWidth === 0 || contentHeight === 0) return;

      const scale = Math.min(1, availableWidth / contentWidth);
      const nextSize = {
        width: contentWidth * scale,
        height: contentHeight * scale,
        scale,
      };

      setSize((current) =>
        Math.abs(current.width - nextSize.width) < 0.5 &&
        Math.abs(current.height - nextSize.height) < 0.5 &&
        Math.abs(current.scale - nextSize.scale) < 0.001
          ? current
          : nextSize,
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [snapshot.gameType, snapshot.overlay.preset]);

  const contentStyle: CSSProperties = {
    transform: `scale(${size.scale})`,
    transformOrigin: 'top left',
  };

  return (
    <div
      ref={viewportRef}
      className={`min-h-[210px] p-3 sm:p-6 flex items-center justify-center overflow-hidden ${className}`}
    >
      <div className="relative shrink-0" style={{ width: size.width, height: size.height }}>
        <div ref={contentRef} className="absolute left-0 top-0 w-max" style={contentStyle}>
          <OverlayRenderer snapshot={snapshot} isTestPing={isTestPing} />
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  OVERLAY_THEME_CATEGORIES,
  OVERLAY_THEMES,
  type OverlayThemeCategory,
} from '../lib/overlayThemes';
import type { OverlayAccent, OverlayThemeId } from '../types/hahastream';
import { OverlayThemeBackdrop } from './OverlayThemeBackdrop';

interface OverlayThemePickerProps {
  selectedThemeId: OverlayThemeId;
  onSelectTheme: (themeId: OverlayThemeId, suggestedAccent: OverlayAccent) => void;
}

export function OverlayThemePicker({
  selectedThemeId,
  onSelectTheme,
}: OverlayThemePickerProps) {
  const [category, setCategory] = useState<'Semua' | OverlayThemeCategory>('Semua');

  const visibleThemes =
    category === 'Semua'
      ? OVERLAY_THEMES
      : OVERLAY_THEMES.filter((t) => t.category === category);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[14px] font-semibold text-ink">Tema background overlay</div>
          <div className="text-[12px] text-ink-muted">
            {OVERLAY_THEMES.length} tema · klik kartu untuk langsung ganti tampilan & aksen
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-shell border border-hairline">
          {OVERLAY_THEME_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-7 px-3 rounded-full text-[12px] font-medium transition-colors duration-150 ${
                category === cat
                  ? 'bg-paper text-ink-dark font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {visibleThemes.map((t) => {
          const active = selectedThemeId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheme(t.id, t.suggestedAccent as OverlayAccent)}
              className={`group rounded-[14px] border overflow-hidden text-left transition-colors duration-150 ${
                active
                  ? 'border-paper ring-1 ring-paper/60'
                  : 'border-hairline hover:border-hairline-strong'
              }`}
            >
              <div
                className="relative h-16 w-full overflow-hidden flex items-end p-2"
                style={{ background: t.backgroundCss }}
              >
                <OverlayThemeBackdrop themeId={t.id} animate={false} />
                <span
                  className="relative z-10 text-[11px] font-semibold leading-none px-1.5 py-0.5 rounded-[5px]"
                  style={{
                    backgroundColor: t.isLight ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.45)',
                    color: t.textPrimary,
                  }}
                >
                  {t.category}
                </span>
              </div>
              <div className="px-2.5 py-2 bg-raised/70">
                <div className="text-[12px] font-semibold text-ink truncate leading-tight">
                  {t.name}
                </div>
                <div className="mt-0.5 text-[10px] text-ink-muted truncate">
                  {t.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

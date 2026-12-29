import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { MatchOutcome, PublicOverlaySnapshot } from '../types/hahastream';
import { formatClockTime, STATUS_META } from '../lib/stats';
import { getOverlayTheme } from '../lib/overlayThemes';
import { OverlayThemeBackdrop } from './OverlayThemeBackdrop';
import { RankEmblem, ShieldIcon, StarIcon } from './RankEmblem';

interface OverlayRendererProps {
  snapshot: PublicOverlaySnapshot;
  isTestPing?: boolean;
  connectionWarning?: string | null;
}

/**
 * Game-aware broadcast overlay renderer supporting 5 distinct layouts
 * and 15 themes (Alam, Anime, Fantasi, Simpel, Musiman) for BOTH
 * Mobile Legends and Valorant.
 */
export function OverlayRenderer({
  snapshot,
  isTestPing = false,
  connectionWarning = null,
}: OverlayRendererProps) {
  const { overlay } = snapshot;
  const theme = getOverlayTheme(overlay.themeId);
  const accent = overlay.accentColor;
  const isMono = overlay.fontStyle === 'mono';
  const animate = overlay.enableAnimations;
  const statusMeta = STATUS_META[snapshot.connectionStatus];

  const [flashOutcome, setFlashOutcome] = useState<MatchOutcome | null>(null);
  const [deltaBadge, setDeltaBadge] = useState<{
    key: string;
    label: string;
    outcome: MatchOutcome;
  } | null>(null);
  const [notifToast, setNotifToast] = useState<{
    key: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const prevMatchIdRef = useRef<string | null>(snapshot.latestMatchId);
  const prevNotifAtRef = useRef<string | null>(snapshot.notification?.at ?? null);

  useEffect(() => {
    if (
      snapshot.latestMatchId &&
      snapshot.latestMatchId !== prevMatchIdRef.current &&
      animate &&
      snapshot.latestOutcome
    ) {
      setFlashOutcome(snapshot.latestOutcome);
      const d = snapshot.latestDelta ?? 0;
      const suffix = snapshot.gameType === 'mlbb' ? '★' : ' RR';
      setDeltaBadge({
        key: snapshot.latestMatchId,
        label: `${d > 0 ? '+' : ''}${d}${suffix}`,
        outcome: snapshot.latestOutcome,
      });
      const t1 = window.setTimeout(() => setFlashOutcome(null), 950);
      const t2 = window.setTimeout(() => setDeltaBadge(null), 1600);
      prevMatchIdRef.current = snapshot.latestMatchId;
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    prevMatchIdRef.current = snapshot.latestMatchId;
  }, [snapshot.latestMatchId, snapshot.latestOutcome, snapshot.latestDelta, snapshot.gameType, animate]);

  useEffect(() => {
    if (snapshot.notification && snapshot.notification.at !== prevNotifAtRef.current && animate) {
      setNotifToast({
        key: snapshot.notification.at,
        title: snapshot.notification.title,
        subtitle: snapshot.notification.subtitle,
      });
      prevNotifAtRef.current = snapshot.notification.at;
      const t = window.setTimeout(() => setNotifToast(null), 3000);
      return () => window.clearTimeout(t);
    }
    prevNotifAtRef.current = snapshot.notification?.at ?? null;
  }, [snapshot.notification, animate]);

  const winColor = theme.isLight ? '#059669' : '#34d399';
  const lossColor = theme.isLight ? '#dc2626' : '#f4656e';

  const borderColor = isTestPing
    ? accent
    : flashOutcome === 'win'
      ? winColor
      : flashOutcome === 'loss'
        ? lossColor
        : theme.borderColor;

  const containerStyle: CSSProperties = {
    background: theme.backgroundCss,
    borderColor,
    opacity: overlay.surfaceOpacity,
    color: theme.textPrimary,
    transform: `scale(${overlay.scale})`,
    transformOrigin: 'top left',
    fontFamily: isMono
      ? '"Geist Mono", ui-monospace, monospace'
      : '"Geist", ui-sans-serif, system-ui, sans-serif',
    boxShadow: theme.isLight
      ? '0 10px 28px rgba(0, 0, 0, 0.22)'
      : 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 12px 32px rgba(0, 0, 0, 0.45)',
  };

  const flashClass =
    animate && flashOutcome === 'win'
      ? 'anim-flash-win'
      : animate && flashOutcome === 'loss'
        ? 'anim-flash-loss'
        : '';

  const showProfile = overlay.visibleWidgets.profile;
  const showRecord = overlay.visibleWidgets.record;
  const showStreak =
    overlay.visibleWidgets.streak && snapshot.streakCount > 0 && snapshot.streakType !== null;
  const playerLabel = snapshot.playerName || snapshot.gameShort;

  const isMlbb = snapshot.gameType === 'mlbb';
  const mlbb = isMlbb ? snapshot.mlbbProgress : undefined;
  const val = !isMlbb ? snapshot.valorantProgress : undefined;
  if (!mlbb && !val) return null;

  const emblemId = mlbb ? mlbb.emblemId : val!.emblemId;
  const displayLabel = mlbb ? mlbb.displayLabel : val!.displayLabel;
  const progressPct = mlbb ? mlbb.progressPercent : val!.progressPercent;
  const nextLabel = mlbb ? mlbb.nextRankLabel : val!.nextRankLabel;
  const remainingText = mlbb
    ? `${mlbb.remainingStars}★ left`
    : val!.isPlacement
      ? `${val!.remainingRr} left`
      : `${val!.remainingRr} RR left`;

  const radiantBlocked =
    Boolean(val && val.rank === 'immortal' && val.tier === 3 && val.currentRr >= val.radiantMinRr && !val.radiantEligible);

  const renderCounterInline = (size: 'lg' | 'md' | 'sm') => {
    if (mlbb) {
      if (!mlbb.isMythic) {
        const starSz = size === 'lg' ? 21 : size === 'md' ? 16 : 14;
        return (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {Array.from({ length: mlbb.maxStars }).map((_, idx) => (
                <StarIcon key={idx} size={starSz} filled={idx < mlbb.currentStars} />
              ))}
            </div>
            <span className="font-mono text-[13px] font-semibold tabular" style={{ color: theme.textPrimary }}>
              {mlbb.currentStars}/{mlbb.maxStars}
            </span>
          </div>
        );
      }
      return (
        <div className="flex items-baseline gap-2 font-mono tabular">
          <span className="inline-flex items-center gap-1.5">
            <StarIcon size={size === 'lg' ? 24 : size === 'md' ? 18 : 15} filled />
            <span
              className={`font-bold leading-none tracking-[-0.025em] ${
                size === 'lg' ? 'text-[34px]' : size === 'md' ? 'text-[24px]' : 'text-[16px]'
              }`}
              style={{ color: theme.textPrimary }}
            >
              {mlbb.currentStars}
            </span>
          </span>
          <span
            className={`leading-none ${size === 'lg' ? 'text-[15px]' : 'text-[12px]'}`}
            style={{ color: theme.textMuted }}
          >
            / {mlbb.maxStars}
          </span>
        </div>
      );
    }

    if (val!.isPlacement) {
      return (
        <div className="flex items-baseline gap-2 font-mono tabular">
          <span
            className={`font-bold leading-none ${
              size === 'lg' ? 'text-[30px]' : size === 'md' ? 'text-[22px]' : 'text-[15px]'
            }`}
            style={{ color: theme.textPrimary }}
          >
            {val!.placementPlayed}/{val!.placementRequired}
          </span>
          <span className="text-[12px]" style={{ color: theme.textMuted }}>
            Placement
          </span>
        </div>
      );
    }

    return (
      <div className="flex items-baseline gap-2 font-mono tabular">
        <span
          className={`font-bold leading-none tracking-[-0.025em] ${
            size === 'lg' ? 'text-[34px]' : size === 'md' ? 'text-[24px]' : 'text-[16px]'
          }`}
          style={{ color: theme.textPrimary }}
        >
          {val!.currentRr}
        </span>
        <span
          className={`leading-none ${size === 'lg' ? 'text-[15px]' : 'text-[12px]'}`}
          style={{ color: theme.textMuted }}
        >
          {val!.isImmortalOrAbove ? `RR · ${val!.region}` : `/ ${val!.targetRr} RR`}
        </span>
      </div>
    );
  };

  const renderProgressBar = (heightClass = 'h-[7px]') => (
    <div className="flex items-center gap-2">
      <div
        className={`relative flex-1 ${heightClass} rounded-full border overflow-hidden`}
        style={{ backgroundColor: theme.barTrackBg, borderColor: theme.dividerColor }}
      >
        <div
          className="relative h-full rounded-full transition-[width] duration-500 ease-studio overflow-hidden"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${accent}cc 0%, ${accent} 100%)`,
          }}
        >
          {animate && progressPct > 0 ? (
            <div
              aria-hidden="true"
              className="anim-bar-shimmer absolute inset-y-0 w-1/3"
              style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)' }}
            />
          ) : null}
        </div>
      </div>
      <span className="font-mono text-[11px] tabular shrink-0" style={{ color: theme.textSecondary }}>
        {progressPct.toFixed(0)}%
      </span>
    </div>
  );

  const renderShields = () =>
    val && val.shieldsMax > 0 ? (
      <div className="inline-flex items-center gap-1" title={`Rank Shields: ${val.rankShields}/${val.shieldsMax}`}>
        {Array.from({ length: val.shieldsMax }).map((_, i) => (
          <ShieldIcon key={i} active={i < val.rankShields} size={14} />
        ))}
      </div>
    ) : null;

  const renderToast = () =>
    notifToast ? (
      <div
        key={notifToast.key}
        className="mb-2 px-3 py-1.5 rounded-[10px] border bg-[#111216]/95 text-[12px] flex items-center justify-between gap-3 studio-enter"
        style={{ borderColor: accent }}
      >
        <span className="font-semibold" style={{ color: accent }}>
          {notifToast.title}
        </span>
        <span className="font-mono text-[11px] text-[#cbd5e1]">{notifToast.subtitle}</span>
      </div>
    ) : null;

  const renderDeltaBadge = () =>
    deltaBadge ? (
      <div
        key={deltaBadge.key}
        className="anim-delta-float pointer-events-none absolute -top-2 right-4 z-20 px-2 py-0.5 rounded-[6px] font-mono text-[12px] font-semibold"
        style={{
          backgroundColor: deltaBadge.outcome === 'win' ? 'rgba(52,211,153,0.22)' : 'rgba(244,101,110,0.22)',
          border: `1px solid ${deltaBadge.outcome === 'win' ? '#34d399' : '#f4656e'}`,
          color: deltaBadge.outcome === 'win' ? '#34d399' : '#f4656e',
        }}
      >
        {deltaBadge.label}
      </div>
    ) : null;

  const scrimLayer = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ backgroundColor: theme.scrimBg }}
    />
  );

  // -----------------------------------------------------------------
  // LAYOUT 1: Minimal Pill
  // -----------------------------------------------------------------
  if (overlay.preset === 'minimal-score') {
    return (
      <div className="relative inline-block">
        {renderToast()}
        <div className="relative">
          {renderDeltaBadge()}
          <div
            className={`relative inline-flex items-center gap-3 rounded-full border px-4 py-2 overflow-hidden ${flashClass}`}
            style={containerStyle}
          >
            <OverlayThemeBackdrop themeId={theme.id} animate={animate} />
            {scrimLayer}
            <div className="relative z-10 flex items-center gap-3">
              <RankEmblem emblemId={emblemId} size={34} animate={animate} impactKey={snapshot.latestMatchId} />
              <div className="flex items-center gap-3 font-mono tabular">
                {renderCounterInline('sm')}
                {showRecord ? (
                  <span className="pl-3 border-l text-[13px]" style={{ borderColor: theme.dividerColor }}>
                    <span className="font-semibold" style={{ color: winColor }}>{snapshot.wins}W</span>
                    <span className="mx-1" style={{ color: theme.textMuted }}>–</span>
                    <span className="font-semibold" style={{ color: lossColor }}>{snapshot.losses}L</span>
                  </span>
                ) : null}
                {showStreak ? (
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: snapshot.streakType === 'win' ? winColor : lossColor }}
                  >
                    {snapshot.streakType === 'win' ? 'W' : 'L'}
                    {snapshot.streakCount}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------
  // LAYOUT 2: Stacked Vertical Corner Card
  // -----------------------------------------------------------------
  if (overlay.preset === 'stacked-corner') {
    return (
      <div className="relative inline-block">
        {renderToast()}
        <div className="relative">
          {renderDeltaBadge()}
          <div
            className={`relative w-[252px] rounded-[18px] border p-4 overflow-hidden ${flashClass}`}
            style={containerStyle}
          >
            <OverlayThemeBackdrop themeId={theme.id} animate={animate} />
            {scrimLayer}
            <div className="relative z-10 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-[2px] rounded-full" style={{ backgroundColor: accent }} />
              <RankEmblem emblemId={emblemId} size={86} animate={animate} impactKey={snapshot.latestMatchId} />

              <div className="w-full flex flex-col items-center gap-1">
                <div className="flex items-center gap-1.5">
                  {overlay.showStatusDot ? (
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusMeta.dotColor }} />
                  ) : null}
                  <span className="text-[14px] font-semibold" style={{ color: accent }}>
                    {displayLabel}
                  </span>
                </div>
                {showProfile ? (
                  <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                    {playerLabel}{snapshot.playerTag ? ` ${snapshot.playerTag}` : ''}
                  </span>
                ) : null}
                <div className="mt-1">{renderCounterInline('md')}</div>
                {renderShields()}
              </div>

              {overlay.showGoalBar ? (
                <div className="w-full flex flex-col gap-1">
                  {renderProgressBar('h-[6px]')}
                  <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: theme.textMuted }}>
                    <span>{radiantBlocked ? `Need Top ${val!.radiantTopN}` : nextLabel}</span>
                    <span className="tabular">{radiantBlocked ? 'Not eligible' : remainingText}</span>
                  </div>
                </div>
              ) : null}

              {showRecord ? (
                <div
                  className="w-full pt-2.5 border-t flex items-center justify-center gap-3 font-mono tabular text-[13px]"
                  style={{ borderColor: theme.dividerColor }}
                >
                  <span>
                    <span className="text-[10px] mr-1" style={{ color: theme.textMuted }}>WIN</span>
                    <span className="font-bold" style={{ color: winColor }}>{snapshot.wins}</span>
                  </span>
                  <span style={{ color: theme.dividerColor }}>|</span>
                  <span>
                    <span className="text-[10px] mr-1" style={{ color: theme.textMuted }}>LOSE</span>
                    <span className="font-bold" style={{ color: lossColor }}>{snapshot.losses}</span>
                  </span>
                  <span style={{ color: theme.dividerColor }}>|</span>
                  <span>
                    <span className="text-[10px] mr-1" style={{ color: theme.textMuted }}>WR</span>
                    <span className="font-bold" style={{ color: theme.textPrimary }}>
                      {snapshot.winRate.toFixed(snapshot.winRate % 1 === 0 ? 0 : 1)}%
                    </span>
                  </span>
                  {showStreak ? (
                    <>
                      <span style={{ color: theme.dividerColor }}>|</span>
                      <span
                        className="font-bold"
                        style={{ color: snapshot.streakType === 'win' ? winColor : lossColor }}
                      >
                        {snapshot.streakType === 'win' ? 'W' : 'L'}
                        {snapshot.streakCount}
                      </span>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------
  // LAYOUT 3: Compact Horizontal Bar
  // -----------------------------------------------------------------
  if (overlay.preset === 'compact-bar') {
    return (
      <div className="relative inline-block">
        {renderToast()}
        <div className="relative">
          {renderDeltaBadge()}
          <div
            className={`relative inline-flex items-center rounded-[14px] border overflow-hidden ${flashClass}`}
            style={containerStyle}
          >
            <OverlayThemeBackdrop themeId={theme.id} animate={animate} />
            {scrimLayer}
            <div className="relative z-10 flex items-center">
              <div className="w-1 self-stretch shrink-0" style={{ backgroundColor: accent }} />

              <div className="flex items-center gap-3 px-4 py-2.5">
                <RankEmblem emblemId={emblemId} size={46} animate={animate} impactKey={snapshot.latestMatchId} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold leading-none whitespace-nowrap" style={{ color: accent }}>
                      {displayLabel}
                    </span>
                    {renderShields()}
                  </div>
                  <div className="mt-1">{renderCounterInline('sm')}</div>
                </div>
              </div>

              {showRecord ? (
                <div className="px-4 py-2.5 border-l font-mono tabular text-center" style={{ borderColor: theme.dividerColor }}>
                  <div className="text-[10px] leading-none" style={{ color: theme.textMuted }}>Record</div>
                  <div className="mt-1 text-[14px] font-bold leading-none whitespace-nowrap">
                    <span style={{ color: winColor }}>{snapshot.wins}W</span>
                    <span className="mx-1" style={{ color: theme.textMuted }}>–</span>
                    <span style={{ color: lossColor }}>{snapshot.losses}L</span>
                  </div>
                </div>
              ) : null}

              {showStreak ? (
                <div className="px-4 py-2.5 border-l font-mono tabular text-center" style={{ borderColor: theme.dividerColor }}>
                  <div className="text-[10px] leading-none" style={{ color: theme.textMuted }}>Streak</div>
                  <div
                    className="mt-1 text-[14px] font-bold leading-none"
                    style={{ color: snapshot.streakType === 'win' ? winColor : lossColor }}
                  >
                    {snapshot.streakType === 'win' ? 'W' : 'L'}
                    {snapshot.streakCount}
                  </div>
                </div>
              ) : null}

              {showProfile && snapshot.playerName ? (
                <div className="px-4 py-2.5 border-l font-mono text-left" style={{ borderColor: theme.dividerColor }}>
                  <div className="text-[10px] leading-none" style={{ color: theme.textMuted }}>{snapshot.gameShort}</div>
                  <div className="mt-1 text-[12px] font-medium leading-none whitespace-nowrap" style={{ color: theme.textPrimary }}>
                    {snapshot.playerName}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------
  // LAYOUT 4: Broadcast Lower-Third Strip
  // -----------------------------------------------------------------
  if (overlay.preset === 'broadcast-strip') {
    return (
      <div className="relative inline-block">
        {renderToast()}
        <div className="relative">
          {renderDeltaBadge()}
          <div
            className={`relative w-[620px] max-w-full rounded-[14px] border overflow-hidden flex items-center ${flashClass}`}
            style={containerStyle}
          >
            <OverlayThemeBackdrop themeId={theme.id} animate={animate} />
            {scrimLayer}
            <div className="relative z-10 flex items-center w-full">
              <div className="w-1.5 self-stretch shrink-0" style={{ backgroundColor: accent }} />

              <div className="flex items-center gap-3.5 px-4 py-3 flex-1 min-w-0">
                <RankEmblem emblemId={emblemId} size={58} animate={animate} impactKey={snapshot.latestMatchId} />

                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {overlay.showStatusDot ? (
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: statusMeta.dotColor }} />
                      ) : null}
                      <span className="text-[14px] font-semibold truncate" style={{ color: accent }}>
                        {displayLabel}
                      </span>
                      {showProfile ? (
                        <span className="font-mono text-[11px] truncate" style={{ color: theme.textMuted }}>
                          · {playerLabel}
                        </span>
                      ) : null}
                    </div>
                    {renderCounterInline('sm')}
                  </div>

                  {overlay.showGoalBar ? (
                    <div className="flex flex-col gap-0.5">
                      {renderProgressBar('h-[6px]')}
                      <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: theme.textMuted }}>
                        <span>{radiantBlocked ? `#${val!.leaderboardPosition ?? '?'} ${val!.region}` : `Next: ${nextLabel}`}</span>
                        <span>{radiantBlocked ? 'Radiant: Not eligible' : remainingText}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {showRecord ? (
                <div
                  className="px-4 py-3 border-l flex flex-col items-end justify-center font-mono tabular shrink-0"
                  style={{ borderColor: theme.dividerColor }}
                >
                  <div className="text-[14px] font-bold leading-none whitespace-nowrap">
                    <span style={{ color: winColor }}>{snapshot.wins}W</span>
                    <span className="mx-1" style={{ color: theme.textMuted }}>|</span>
                    <span style={{ color: lossColor }}>{snapshot.losses}L</span>
                  </div>
                  <div className="mt-1.5 text-[11px] leading-none" style={{ color: theme.textMuted }}>
                    {snapshot.winRate.toFixed(0)}% WR{showStreak ? ` · ${snapshot.streakType === 'win' ? 'W' : 'L'}${snapshot.streakCount}` : ''}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------
  // LAYOUT 5 (Default): Rank Card
  // -----------------------------------------------------------------
  return (
    <div className="relative inline-block">
      {renderToast()}
      <div className="relative">
        {renderDeltaBadge()}
        <div
          className={`relative w-[430px] rounded-[18px] border px-4 py-3.5 overflow-hidden transition-colors duration-200 ${flashClass}`}
          style={containerStyle}
        >
          <OverlayThemeBackdrop themeId={theme.id} animate={animate} />
          {scrimLayer}
          <div
            aria-hidden="true"
            className="absolute top-0 left-5 right-5 h-[2px] rounded-b-full opacity-90 z-10"
            style={{ background: `linear-gradient(90deg, ${accent} 0%, rgba(255,255,255,0.22) 100%)` }}
          />

          <div className="relative z-10 flex items-center gap-4">
            <RankEmblem emblemId={emblemId} size={96} animate={animate} impactKey={snapshot.latestMatchId} />

            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {overlay.showStatusDot ? (
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: statusMeta.dotColor }} />
                  ) : null}
                  <span className="text-[14px] font-semibold truncate leading-none" style={{ color: accent }}>
                    {displayLabel}
                  </span>
                </div>
                {renderShields() ?? (showProfile ? (
                  <span className="font-mono text-[11px] truncate max-w-[110px]" style={{ color: theme.textSecondary }}>
                    {playerLabel}
                  </span>
                ) : null)}
              </div>

              {renderCounterInline('lg')}

              {overlay.showGoalBar ? (
                <div className="flex flex-col gap-1">
                  {renderProgressBar('h-[7px]')}
                  <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: theme.textMuted }}>
                    {radiantBlocked ? (
                      <>
                        <span className="text-gold">
                          {val!.leaderboardPosition ? `#${val!.leaderboardPosition} ${val!.region}` : `Need Top ${val!.radiantTopN}`}
                        </span>
                        <span>Radiant: Not eligible</span>
                      </>
                    ) : (
                      <>
                        <span>Next: {nextLabel}</span>
                        <span className="tabular">{remainingText}</span>
                      </>
                    )}
                  </div>
                </div>
              ) : null}

              <div
                className="flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t"
                style={{ borderColor: theme.dividerColor }}
              >
                {showRecord ? (
                  <div className="flex items-center gap-2.5 font-mono tabular leading-none">
                    <span className="inline-flex items-baseline gap-1.5">
                      <span className="text-[11px]" style={{ color: theme.textSecondary }}>WIN</span>
                      <span className="text-[16px] font-bold" style={{ color: theme.textPrimary }}>{snapshot.wins}</span>
                    </span>
                    <span style={{ color: theme.dividerColor }}>|</span>
                    <span className="inline-flex items-baseline gap-1.5">
                      <span className="text-[11px]" style={{ color: theme.textSecondary }}>LOSE</span>
                      <span className="text-[16px] font-bold" style={{ color: theme.textPrimary }}>{snapshot.losses}</span>
                    </span>
                  </div>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2.5 font-mono tabular leading-none">
                  {showRecord ? (
                    <span className="inline-flex items-baseline gap-1.5">
                      <span className="text-[11px]" style={{ color: theme.textSecondary }}>WR</span>
                      <span className="text-[15px] font-bold" style={{ color: theme.textPrimary }}>
                        {snapshot.winRate.toFixed(snapshot.winRate % 1 === 0 ? 0 : 1)}%
                      </span>
                    </span>
                  ) : null}
                  {showStreak ? (
                    <span
                      className="text-[12px] font-bold"
                      style={{ color: snapshot.streakType === 'win' ? winColor : lossColor }}
                    >
                      {snapshot.streakType === 'win' ? 'W' : 'L'}
                      {snapshot.streakCount}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {connectionWarning || overlay.showTimestamp ? (
            <div
              className="relative z-10 mt-2 pt-1.5 border-t flex items-center justify-between text-[11px] font-mono"
              style={{ borderColor: theme.dividerColor, color: theme.textMuted }}
            >
              <span className={connectionWarning ? 'text-gold' : ''}>
                {connectionWarning ?? `${snapshot.gameShort}${snapshot.playerTag ? ` · ${snapshot.playerTag}` : ''}`}
              </span>
              {overlay.showTimestamp ? (
                <span className="tabular">{formatClockTime(snapshot.lastUpdatedAt).slice(0, 5)}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

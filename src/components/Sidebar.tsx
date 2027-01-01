import {
  BookOpen,
  Crosshair,
  Gamepad2,
  Lock,
  UserCheck,
} from 'lucide-react';
import type {
  AppState,
  NavRoute,
} from '../types/hahastream';
import { calculateMlbbProgress } from '../engines/mlbb/progression';
import { calculateValorantProgress } from '../engines/valorant/progression';
import { BrandMark } from './Brand';
import { RankEmblem } from './RankEmblem';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  state: AppState;
  licenseActive: boolean;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  state,
  licenseActive,
}: SidebarProps) {
  const mlbbProgress = calculateMlbbProgress(state.mlbb.rank);
  const valProgress = calculateValorantProgress(state.valorant.rank);
  const mobileItems = [
    { route: 'accounts' as const, label: 'Akun', Icon: UserCheck },
    { route: 'mlbb' as const, label: 'MLBB', Icon: Gamepad2 },
    { route: 'valorant' as const, label: 'Valorant', Icon: Crosshair },
    { route: 'mlbb-setup' as const, label: 'Setup MLBB', Icon: BookOpen },
    { route: 'valorant-setup' as const, label: 'Setup VAL', Icon: BookOpen },
  ];

  return (
    <>
      <aside className="hidden md:flex w-[252px] shrink-0 bg-shell border-r border-hairline flex-col justify-between min-h-screen select-none">
        <div className="p-4 flex flex-col gap-6">
          {/* Brand */}
          <div className="flex items-center gap-3 px-1.5 pt-1">
            <BrandMark size={34} />
            <div className="min-w-0">
              <div className="text-[15px] font-semibold tracking-[-0.01em] text-ink leading-none">
                HAHASTREAM
              </div>
              <div className="mt-1 text-[11px] font-mono text-ink-muted leading-none">
                Overlay deck
              </div>
            </div>
          </div>

          {/* Overview */}
          <div className="flex flex-col gap-1.5">
            <div className="px-3 text-[11px] font-medium text-ink-muted mb-1">Akun</div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className={`w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-[13px] transition-colors duration-150 ${
                activeRoute === 'accounts'
                  ? 'bg-paper text-ink-dark font-semibold shadow-sm'
                  : 'text-ink-secondary font-medium hover:bg-raised/70 hover:text-ink'
              }`}
            >
              <UserCheck
                size={16}
                strokeWidth={activeRoute === 'accounts' ? 2 : 1.6}
                className={activeRoute === 'accounts' ? 'text-ink-dark shrink-0' : 'text-ink-muted shrink-0'}
              />
              <span className="truncate flex-1 text-left">Akun & sync</span>
              {!licenseActive ? (
                <Lock
                  size={13}
                  strokeWidth={2}
                  className={activeRoute === 'accounts' ? 'text-ink-dark/70 shrink-0' : 'text-ink-muted shrink-0'}
                />
              ) : null}
            </button>
          </div>

          {/* Per-Game Workspaces (MLBB Stars vs Valorant RR) */}
          <div className="flex flex-col gap-1.5">
            <div className="px-3 text-[11px] font-medium text-ink-muted mb-1">Workspace game</div>

            <button
              type="button"
              onClick={() => onNavigate('mlbb')}
              className={`w-full p-2.5 rounded-[16px] border flex items-center gap-2.5 text-left transition-colors duration-150 ${
                activeRoute === 'mlbb'
                  ? 'bg-paper text-ink-dark border-transparent shadow-sm'
                  : 'bg-card/60 border-hairline text-ink hover:bg-raised/70'
              }`}
            >
              <RankEmblem emblemId={mlbbProgress.emblemId} size={32} animate={false} />
              <div className="min-w-0 flex-1">
                <div className={`text-[13px] font-semibold leading-tight truncate ${activeRoute === 'mlbb' ? 'text-ink-dark' : 'text-ink'}`}>
                  Mobile Legends
                </div>
                <div className={`text-[11px] font-mono tabular truncate mt-0.5 ${activeRoute === 'mlbb' ? 'text-[#4b5563]' : 'text-ink-muted'}`}>
                  {mlbbProgress.currentStars}★ · {mlbbProgress.tierLabel}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('valorant')}
              className={`w-full p-2.5 rounded-[16px] border flex items-center gap-2.5 text-left transition-colors duration-150 ${
                activeRoute === 'valorant'
                  ? 'bg-paper text-ink-dark border-transparent shadow-sm'
                  : 'bg-card/60 border-hairline text-ink hover:bg-raised/70'
              }`}
            >
              <RankEmblem emblemId={valProgress.emblemId} size={32} animate={false} />
              <div className="min-w-0 flex-1">
                <div className={`text-[13px] font-semibold leading-tight truncate ${activeRoute === 'valorant' ? 'text-ink-dark' : 'text-ink'}`}>
                  Valorant
                </div>
                <div className={`text-[11px] font-mono tabular truncate mt-0.5 ${activeRoute === 'valorant' ? 'text-[#4b5563]' : 'text-ink-muted'}`}>
                  {valProgress.isPlacement
                    ? `Place ${valProgress.placementPlayed}/${valProgress.placementRequired}`
                    : `${valProgress.currentRr} RR · ${valProgress.displayLabel}`}
                </div>
              </div>
            </button>
          </div>

          {/* Setup Guide */}
          <div className="flex flex-col gap-1.5">
            <div className="px-3 text-[11px] font-medium text-ink-muted mb-1">Panduan</div>
            <button
              type="button"
              onClick={() => onNavigate('mlbb-setup')}
              className={`w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-[13px] transition-colors duration-150 ${
                activeRoute === 'mlbb-setup'
                  ? 'bg-paper text-ink-dark font-semibold shadow-sm'
                  : 'text-ink-secondary font-medium hover:bg-raised/70 hover:text-ink'
              }`}
            >
              <BookOpen
                size={16}
                strokeWidth={activeRoute === 'mlbb-setup' ? 2 : 1.6}
                className={activeRoute === 'mlbb-setup' ? 'text-ink-dark shrink-0' : 'text-ink-muted shrink-0'}
              />
              <span className="truncate flex-1 text-left">Setup MLBB</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('valorant-setup')}
              className={`w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-[13px] transition-colors duration-150 ${
                activeRoute === 'valorant-setup'
                  ? 'bg-paper text-ink-dark font-semibold shadow-sm'
                  : 'text-ink-secondary font-medium hover:bg-raised/70 hover:text-ink'
              }`}
            >
              <BookOpen
                size={16}
                strokeWidth={activeRoute === 'valorant-setup' ? 2 : 1.6}
                className={activeRoute === 'valorant-setup' ? 'text-ink-dark shrink-0' : 'text-ink-muted shrink-0'}
              />
              <span className="truncate flex-1 text-left">Setup Valorant</span>
            </button>
          </div>
        </div>
      </aside>

      <header className="mobile-top-bar md:hidden">
        <BrandMark size={30} />
        <div className="min-w-0">
          <div className="text-[14px] font-semibold tracking-[-0.01em] text-ink leading-none">
            HAHASTREAM
          </div>
          <div className="mt-1 text-[10px] font-mono text-ink-muted leading-none">
            Rank tracker
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav md:hidden" aria-label="Navigasi utama">
        {mobileItems.map(({ route, label, Icon }) => {
          const active = activeRoute === route;
          return (
            <button
              key={route}
              type="button"
              onClick={() => onNavigate(route)}
              aria-current={active ? 'page' : undefined}
              className={`min-w-0 flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[9px] font-medium transition-colors ${
                active ? 'bg-raised text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              <span className="w-full truncate text-center">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

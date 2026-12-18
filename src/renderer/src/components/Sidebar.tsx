import type { LucideIcon } from 'lucide-react';
import {
  Clapperboard,
  FolderKanban,
  HardDrive,
  History,
  LayoutDashboard,
  Library,
  Mic2,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';

interface NavigationItem {
  label: string;
  to: string;
  icon: LucideIcon;
  testId: string;
}

const workspaceItems: NavigationItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    testId: 'nav-dashboard',
  },
  {
    label: 'Create Video',
    to: '/create',
    icon: Plus,
    testId: 'nav-create',
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    testId: 'nav-projects',
  },
];

const studioItems: NavigationItem[] = [
  {
    label: 'Voice Studio',
    to: '/voice-studio',
    icon: Mic2,
    testId: 'nav-voice-studio',
  },
  {
    label: 'Media Library',
    to: '/media-library',
    icon: Library,
    testId: 'nav-media-library',
  },
  {
    label: 'Export History',
    to: '/export-history',
    icon: History,
    testId: 'nav-export-history',
  },
];

function NavigationLink({ item }: { item: NavigationItem }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.to}
      data-testid={item.testId}
      className={({ isActive }) =>
        [
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition duration-200',
          isActive
            ? 'bg-white/[0.065] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]'
            : 'text-muted hover:bg-white/[0.035] hover:text-ink',
        ].join(' ')
      }
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={[
              'absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-full transition',
              isActive ? 'bg-ember' : 'bg-transparent',
            ].join(' ')}
          />
          <Icon
            className={isActive ? 'size-[17px] text-ember-soft' : 'size-[17px] text-subtle group-hover:text-muted'}
            strokeWidth={1.9}
          />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export function Sidebar() {
  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-line/70 bg-sidebar/95 xl:w-[272px]">
      <div className="flex h-[82px] items-center gap-3 border-b border-line/60 px-5">
        <Link
          to="/dashboard"
          className="group flex min-w-0 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ember/70"
          aria-label="ReelForge AI dashboard"
        >
          <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ember/30 bg-gradient-to-br from-ember/25 via-ember/10 to-transparent text-ember-soft shadow-[0_8px_24px_-12px_rgba(245,158,11,0.8)]">
            <span className="absolute inset-x-0 top-0 h-px bg-white/30" />
            <Clapperboard className="size-[19px]" strokeWidth={2} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate font-display text-[17px] font-semibold tracking-tight text-ink">
                ReelForge
              </span>
              <span className="rounded border border-ember/35 bg-ember/10 px-1 py-0.5 text-[9px] font-bold tracking-[0.12em] text-ember-soft">
                AI
              </span>
            </span>
            <span className="mt-0.5 block truncate text-[10px] font-medium tracking-[0.16em] text-subtle uppercase">
              Production Studio
            </span>
          </span>
        </Link>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        <p className="eyebrow px-3">Workspace</p>
        <div className="mt-2.5 space-y-1">
          {workspaceItems.map((item) => (
            <NavigationLink key={item.to} item={item} />
          ))}
        </div>

        <p className="eyebrow mt-7 px-3">Studio</p>
        <div className="mt-2.5 space-y-1">
          {studioItems.map((item) => (
            <NavigationLink key={item.to} item={item} />
          ))}
        </div>
      </nav>

      <div className="space-y-3 border-t border-line/60 p-3">
        <Link
          to="/settings"
          className="group flex items-start gap-3 rounded-xl border border-line/70 bg-white/[0.025] p-3 transition hover:border-line-strong hover:bg-white/[0.04]"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet/10 text-violet">
            <Sparkles className="size-4" strokeWidth={1.9} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink">AI providers</span>
              <span className="rounded-full border border-mint/25 bg-mint/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-mint uppercase">
                Active
              </span>
            </span>
            <span className="mt-1 block text-[11px] leading-4 text-subtle">
              Configure providers and test connections.
            </span>
          </span>
        </Link>

        <NavLink
          to="/settings"
          data-testid="nav-settings"
          className={({ isActive }) =>
            [
              'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition',
              isActive
                ? 'bg-white/[0.065] text-ink'
                : 'text-muted hover:bg-white/[0.035] hover:text-ink',
            ].join(' ')
          }
        >
          <Settings className="size-[17px] text-subtle group-hover:text-muted" strokeWidth={1.9} />
          <span>Settings</span>
        </NavLink>

        <div className="flex items-center gap-2 px-2 pt-1 text-[10px] text-subtle">
          <HardDrive className="size-3" />
          <span>Local-first workspace</span>
          <span className="ml-auto tabular-nums">v{__APP_VERSION__}</span>
        </div>
      </div>
    </aside>
  );
}

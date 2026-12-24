import {
  ArrowLeftRight,
  Building2,
  FileSpreadsheet,
  LayoutGrid,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AppProfile, FxRates, NavSection } from '../types';

const AVATAR_URL = '/src/assets/images/avatar_dev_profile_1798146811806.jpg';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'rules', label: 'Payday Rules', icon: SlidersHorizontal },
  { id: 'disbursements', label: 'Disbursements', icon: Send },
  { id: 'tax', label: 'PSEB Tax Vault', icon: FileSpreadsheet },
  { id: 'fx', label: 'FX & Hold Strategy', icon: ArrowLeftRight },
  { id: 'rails', label: 'Rails & Custody', icon: Building2 },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  profile: AppProfile;
  fxRates: FxRates;
  pendingPrcCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelect,
  profile,
  fxRates,
  pendingPrcCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-obsidian text-white border-r border-obsidian-line">
      {/* Brand mark */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-obsidian-line">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-pine text-white shrink-0">
            <svg viewBox="0 0 18 18" className="h-4 w-4" aria-hidden="true">
              <rect x="2" y="3" width="14" height="2.6" rx="1.2" fill="currentColor" opacity="0.55" />
              <rect x="2" y="7.7" width="9.5" height="2.6" rx="1.2" fill="currentColor" />
              <rect x="2" y="12.4" width="6" height="2.6" rx="1.2" fill="#34d399" />
            </svg>
          </span>
          <span className="text-[17px] font-bold tracking-[-0.03em] text-white whitespace-nowrap">
            Tarteeb
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex w-full items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-[13.5px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#132922] text-white border border-[#23453a]'
                  : 'text-[#9bb0a9] border border-transparent hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                    active ? 'text-[#34d399]' : 'text-[#6e857e] group-hover:text-white/85'
                  }`}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'tax' && pendingPrcCount > 0 && (
                <span
                  className="font-mono tabular text-[12px] font-medium text-[#fcd34d] shrink-0"
                  title={`${pendingPrcCount} payouts awaiting e-PRC`}
                  aria-label={`${pendingPrcCount} awaiting e-PRC`}
                >
                  {pendingPrcCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Reference FX strip inside dark rail */}
      <div className="mx-3 mb-3 rounded-lg bg-obsidian-elevated border border-obsidian-line px-3.5 py-3 text-[11.5px]">
        <div className="flex items-center justify-between text-[#88a199]">
          <span>Sample FX rates</span>
          <span className="font-mono tabular text-white/90">PKR</span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2 font-mono tabular">
          <span className="text-white font-medium">USD {fxRates.usdToPkr.toFixed(2)}</span>
          <span className="text-[#88a199]">EUR {fxRates.eurToPkr.toFixed(2)}</span>
        </div>
      </div>

      {/* User profile footer */}
      <div className="border-t border-obsidian-line px-4 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-full overflow-hidden bg-obsidian-elevated shrink-0 ring-1 ring-white/15">
            <img
              src={AVATAR_URL}
              alt={`${profile.fullName} profile portrait`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-white truncate">
              {profile.fullName}
            </div>
            <div className="text-[11.5px] text-[#88a199] truncate">
              {profile.city} · Non-custodial
            </div>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-obsidian-line flex items-center justify-between gap-2 text-[11px] text-[#7c948c]">
          <span className="font-mono tabular truncate">
            {profile.psebRegNumber.replace('PSEB/', '')}
          </span>
          <span className="whitespace-nowrap text-[#9bb0a9]">{profile.monthlyPlan}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-[252px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="absolute inset-0 bg-[#050b09]/65 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[268px] max-w-[82vw]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

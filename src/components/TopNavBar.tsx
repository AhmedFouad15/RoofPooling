import React from 'react';
import {
  BarChart3,
  Building2,
  ChevronDown,
  Columns2,
  Compass,
  Cpu,
  FileText,
  HelpCircle,
  LogIn,
  LogOut,
  Map as MapIcon,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { SolpoolLogo } from './SolpoolLogo';
import { useTheme } from '../lib/themeContext';
import type { UserRole } from '../types/geospatial';

export type WorkspaceSection = 'map' | 'split' | 'hardware' | 'analysis' | 'report';

interface TopNavBarProps {
  activeSection: WorkspaceSection;
  onChangeSection: (section: WorkspaceSection) => void;
  onReturnHome: () => void;
  activeRole: UserRole;
  onOpenRoleModal: () => void;
  onOpenHowItWorks: () => void;
  userName?: string | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

const NAV_ITEMS: { key: WorkspaceSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'map', label: 'Explore Map', icon: MapIcon },
  { key: 'split', label: 'Split View', icon: Columns2 },
  { key: 'hardware', label: 'Hardware', icon: Cpu },
  { key: 'analysis', label: 'Analysis', icon: BarChart3 },
  { key: 'report', label: 'Report', icon: FileText },
];

const ROLE_LABELS: Record<UserRole, { label: string; icon: React.FC<{ className?: string }> }> = {
  solar_company: { label: 'Solar Planner', icon: ShieldCheck },
  compound_rep: { label: 'HOA Manager', icon: Building2 },
  developer: { label: 'Developer', icon: Compass },
};

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeSection,
  onChangeSection,
  onReturnHome,
  activeRole,
  onOpenRoleModal,
  onOpenHowItWorks,
  userName,
  onOpenAuth,
  onSignOut,
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const roleInfo = ROLE_LABELS[activeRole];
  const RoleIcon = roleInfo.icon;

  return (
    <header className="no-print z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#E2E8E5] bg-white px-4 lg:px-6 dark:border-[#1F3029] dark:bg-[#101A16]">
      {/* Zone 1: Brand Wordmark */}
      <button
        type="button"
        onClick={onReturnHome}
        title="Return to Solpool Home"
        className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D] dark:focus-visible:outline-[#4ADE80] cursor-pointer"
      >
        <SolpoolLogo variant={isDark ? 'light' : 'dark'} size="sm" />
      </button>

      {/* Zone 2: Primary Section Navigation */}
      <nav
        aria-label="Workspace sections"
        className="flex items-center gap-1 overflow-x-auto sm:gap-2"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeSection(item.key)}
              className={`relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#ECF3EE] text-[#14532D] font-semibold dark:bg-[#163324] dark:text-[#4ADE80]'
                  : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Workspace Role Access, Theme Toggle & Help */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenRoleModal}
          title="Switch role access (HOA Rep, Developer, Solar EPC)"
          className="flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] px-3 py-1.5 text-xs font-medium text-[#1E2925] hover:border-[#14532D]/40 hover:bg-[#ECF3EE] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#1B2D25]"
        >
          <RoleIcon className="h-3.5 w-3.5 text-[#14532D] dark:text-[#4ADE80]" />
          <span className="hidden sm:inline">{roleInfo.label}</span>
          <ChevronDown className="h-3 w-3 text-[#64746E] dark:text-[#7F968B]" />
        </button>

        <button
          type="button"
          onClick={(e) => toggleTheme(e)}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8E5] bg-white text-[#52645D] hover:border-[#14532D]/40 hover:bg-[#F3F7F5] hover:text-[#14532D] shrink-0 cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#A3B8AE] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#1B2D25] dark:hover:text-[#4ADE80]"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenHowItWorks}
          title="How Solpool works"
          aria-label="How Solpool works"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8E5] text-[#52645D] hover:border-[#14532D]/40 hover:bg-[#F3F7F5] hover:text-[#14532D] shrink-0 cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#A3B8AE] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#1B2D25] dark:hover:text-[#4ADE80]"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        {userName && onSignOut ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`Signed in as ${userName} · Click to sign out`}
            aria-label="Sign out"
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8E5] bg-white px-2.5 text-xs font-medium text-[#52645D] hover:border-red-400/50 hover:text-red-600 shrink-0 whitespace-nowrap cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#A3B8AE] dark:hover:border-red-500/40 dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        ) : onOpenAuth ? (
          <button
            type="button"
            onClick={onOpenAuth}
            title="Sign up or log in"
            className="flex h-8 items-center gap-1.5 rounded-lg bg-[#14532D] px-3 text-xs font-semibold text-white hover:bg-[#166534] shrink-0 whitespace-nowrap cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign In</span>
          </button>
        ) : null}
      </div>
    </header>
  );
};

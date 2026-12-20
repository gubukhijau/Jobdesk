import React, { useState } from 'react';
import {
  CalendarDays,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PlusCircle,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { AppRoute, UserProfile } from '../types';
import { MonthYearSelector } from './MonthYearSelector';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  month: number;
  year: number;
  onPeriodChange: (month: number, year: number) => void;
  profile: UserProfile | null;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'input', label: 'Input Aktivitas', shortLabel: 'Input', icon: PlusCircle },
  { id: 'projects', label: 'Project Saya', shortLabel: 'Project', icon: FolderKanban },
  { id: 'calendar', label: 'Kalender Aktivitas', shortLabel: 'Kalender', icon: CalendarDays },
  { id: 'report', label: 'Laporan Bulanan', shortLabel: 'Laporan', icon: FileText },
  { id: 'income', label: 'Penghasilan Saya', shortLabel: 'Gaji', icon: Wallet },
  { id: 'profile', label: 'Profil', shortLabel: 'Profil', icon: UserCircle2 },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard Produktivitas',
  input: 'Input Aktivitas Harian',
  projects: 'Project Saya',
  calendar: 'Kalender Aktivitas',
  report: 'Laporan Bulanan',
  income: 'Penghasilan & Optional Fee',
  profile: 'Profil & Pengaturan',
};

export const AppShell: React.FC<AppShellProps> = ({
  route,
  onNavigate,
  month,
  year,
  onPeriodChange,
  profile,
  onLogout,
  children,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const mobilePrimary: AppRoute[] = ['dashboard', 'input', 'calendar', 'income'];
  const mobileSecondary: AppRoute[] = ['projects', 'report', 'profile'];
  const isSecondaryActive = mobileSecondary.includes(route);

  const initials = (profile?.fullName || 'BB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#F7F2EC] border-r border-[#E6DDD3] z-30">
        <div className="px-6 pt-7 pb-6 border-b border-[#E6DDD3]">
          <p className="font-display text-xl font-semibold text-[#2C2623] tracking-tight leading-none">
            Belma Beauty
          </p>
          <p className="text-[11px] text-[#8C6D59] mt-1.5 tracking-wide">
            Designer Monthly Report
          </p>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#9B6163] border border-[#EAE2D8] shadow-[0_1px_4px_rgba(44,38,35,0.04)]'
                    : 'text-[#5A4F48] hover:bg-[#EFE7DE] hover:text-[#2C2623] border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#B97D7E]' : 'text-[#8C7E74]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E6DDD3]">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 rounded-full bg-[#E8D9CA] text-[#685041] flex items-center justify-center text-xs font-semibold shrink-0">
              {initials || 'GD'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#2C2623] truncate">
                {profile?.fullName || 'Graphic Designer'}
              </p>
              <p className="text-[11px] text-[#70645D] truncate">
                {profile?.position || 'Graphic Designer'}
              </p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#E6DDD3] bg-white text-xs font-medium text-[#70645D] hover:text-[#992C2C] hover:border-[#EBBFBF] hover:bg-[#FCEAEA]/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (Compact on mobile to keep sticky chrome well under 15%) */}
        <header className="sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E6DDD3] px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-semibold text-[#2C2623] truncate">
              {ROUTE_TITLES[route]}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <MonthYearSelector month={month} year={year} onChange={onPeriodChange} compact />
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact 56px height) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6DDD3] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {mobilePrimary.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = route === id;
            return (
              <button
                key={id}
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate(id);
                }}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#9B6163]' : 'text-[#70645D]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5 leading-none">{item.shortLabel}</span>
              </button>
            );
          })}

          <button
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors cursor-pointer ${
              isSecondaryActive || moreOpen ? 'text-[#9B6163]' : 'text-[#70645D]'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-0.5 leading-none">Menu</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Menu Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex items-end bg-[#2C2623]/40 backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl w-full p-5 pb-8 border-t border-[#EAE2D8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#DED4C8] rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-display text-lg font-semibold text-[#2C2623]">Menu Lainnya</p>
                <p className="text-xs text-[#70645D]">{profile?.fullName || 'Graphic Designer'}</p>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="p-2 rounded-lg text-[#70645D] hover:bg-[#F7F2EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 mb-4">
              {mobileSecondary.map((id) => {
                const item = NAV_ITEMS.find((n) => n.id === id)!;
                const Icon = item.icon;
                const active = route === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setMoreOpen(false);
                      onNavigate(id);
                    }}
                    className={`w-full min-h-[48px] flex items-center gap-3 px-4 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-[#F4E7E7] text-[#9B6163]'
                        : 'bg-[#FAF8F5] text-[#2C2623]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => {
                setMoreOpen(false);
                onLogout();
              }}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-[#EBBFBF] text-[#992C2C] text-sm font-medium bg-[#FCEAEA]/40"
            >
              <LogOut className="w-4 h-4" />
              Keluar Akun
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

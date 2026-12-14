import React, { useState } from 'react';
import {
  AlertCircle,
  Globe,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Map,
  Menu,
  MessageSquareText,
  Mic,
  Search,
  ShieldAlert,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useRelief } from '../context/ReliefContext';
import type { Language, PageId } from '../types';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    t,
    language,
    setLanguage,
    authUser,
    logout,
    currentPage,
    navigate,
    toasts,
    dismissToast,
  } = useRelief();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOperator = authUser?.role === 'operator';

  const handleNavClick = (id: PageId) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  const citizenItems: Array<{
    id: PageId;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: t.nav.home, Icon: Home },
    { id: 'sos', label: t.nav.sos, Icon: AlertCircle },
    { id: 'voice-assistant', label: t.nav.voiceAssistant, Icon: Mic },
    { id: 'track', label: t.nav.track, Icon: Search },
  ];

  const operatorItems: Array<{
    id: PageId;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'command', label: t.nav.command, Icon: LayoutDashboard },
    { id: 'map', label: t.nav.map, Icon: Map },
    { id: 'teams', label: t.nav.teams, Icon: Truck },
    { id: 'voice-notes', label: t.nav.voiceNotes, Icon: MessageSquareText },
  ];

  const pageTitleMap: Record<PageId, string> = {
    home: t.nav.home,
    sos: t.nav.sos,
    'voice-assistant': t.nav.voiceAssistant,
    track: t.nav.track,
    'operator-login': t.nav.operatorLogin,
    command: t.nav.command,
    map: t.nav.map,
    teams: t.nav.teams,
    'voice-notes': t.nav.voiceNotes,
  };

  const activeRoleLabel = authUser ? t.roles[authUser.role] : t.guestRoleLabel;

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-100">
      {/* Brand Lockup */}
      <div className="px-5 py-5 border-b border-white/10">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus:outline-none"
        >
          <div className="w-9 h-9 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-white">
              {t.brandName}
            </span>
            <span className="block text-[11px] text-slate-300 leading-tight">
              {activeRoleLabel}
            </span>
          </div>
        </button>
      </div>

      {/* Authenticated Account Card / Auth Actions */}
      <div className="px-4 py-4 border-b border-white/10 space-y-2.5">
        {authUser ? (
          <div className="rounded-xl bg-white/10 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{authUser.name}</p>
                <p className="text-[11px] text-slate-300 truncate">
                  {t.roles[authUser.role]}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void logout();
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => handleNavClick('sos')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.home.ctaEmergency}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('operator-login')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                currentPage === 'operator-login'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.nav.operatorLogin}</span>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold text-slate-400">
            {t.nav.citizenGroup}
          </p>
          {citizenItems.map(({ id, label, Icon }) => {
            const active = currentPage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-teal-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Rescue Operations links shown ONLY to authenticated Rescue Operators */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold text-slate-400">
            {t.nav.operationsGroup}
          </p>
          {isOperator ? (
            operatorItems.map(({ id, label, Icon }) => {
              const active = currentPage === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavClick(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-teal-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </button>
              );
            })
          ) : (
            <button
              type="button"
              onClick={() => handleNavClick('operator-login')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                currentPage === 'operator-login'
                  ? 'bg-white/15 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0 text-slate-400" />
              <span className="truncate">{t.nav.operatorLogin}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Honest Prototype Footer Notice */}
      <div className="p-4 border-t border-white/10 text-[11px] text-slate-400 leading-relaxed">
        {t.prototypeBadge}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={t.common.close}
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                {t.brandName} / {activeRoleLabel}
              </p>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {pageTitleMap[currentPage]}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Language Selector */}
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
              <Globe className="w-4 h-4 text-teal-700 shrink-0" />
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="bg-transparent text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="kn">ಕನ್ನಡ</option>
              </select>
            </div>

            {/* Primary Action: SOS for Citizens/Guests, Logout/Command for Operators */}
            {isOperator ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.nav.logout}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('sos')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{t.nav.sos}</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-medium ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : toast.type === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-slate-900 border-slate-700 text-white'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import {
  Activity,
  Compass,
  Flame,
  History,
  Home,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppPage } from '../types';

interface LayoutProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'predict', label: 'Risk Prediction', icon: Activity },
  { id: 'map', label: 'Interactive Map', icon: MapIcon },
  { id: 'hotspots', label: 'Hotspot Detection', icon: Flame },
  { id: 'history', label: 'Prediction History', icon: History },
  { id: 'about', label: 'About Project', icon: Info },
];

const PAGE_TITLES: Record<AppPage, string> = {
  home: 'Overview',
  dashboard: 'Analytics Dashboard',
  predict: 'Accident Risk Prediction',
  map: 'Interactive Accident Map',
  hotspots: 'DBSCAN Hotspot Detection',
  result: 'Prediction Results',
  history: 'Prediction History',
  about: 'Methodology & Architecture',
};

export function Layout({ currentPage, onNavigate, children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1528] text-slate-100 border-r border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-800/80">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
          >
            RoadGuard AI
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              currentPage === item.id ||
              (currentPage === 'result' && item.id === 'predict');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <p className="font-medium text-slate-300">Educational Decision Support</p>
          <p className="leading-relaxed">
            Synthetic dataset demonstration. Not a certified real-time warning system.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0B1528] text-slate-100 flex flex-col h-full z-10 shadow-xl">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span className="text-base font-bold text-white whitespace-nowrap">
                  RoadGuard AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap text-left ${
                      active
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header Bar (3-zone contract) */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 lg:gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                Road Safety GIS
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                {PAGE_TITLES[currentPage]}
              </h1>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'dashboard' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => handleNav('map')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'map' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Accident Map
            </button>
            <button
              type="button"
              onClick={() => handleNav('hotspots')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'hotspots' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              Hotspots
            </button>
            <button
              type="button"
              onClick={() => handleNav('history')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'history' ? 'text-slate-900 underline underline-offset-4' : ''
              }`}
            >
              History
            </button>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNav('predict')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1528] text-white text-xs sm:text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Predict Risk</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>

        {/* Clean Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-5 text-xs text-slate-500">
          <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <p>
              RoadGuard AI · Road Accident Risk Prediction &amp; Hotspot Detection System
            </p>
            <p>
              Academic decision-support prototype · Uses synthetic demonstration records
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

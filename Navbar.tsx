import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import type { AppView } from '../types/game';
import { FairyLightsGarland } from './FairyLightsHeader';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

export function Navbar({ currentView, onNavigate }: NavbarProps) {
  const { firebaseUser, profile, isAdmin, gameConfig, logout } = useGame();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ view: AppView; label: string; show: boolean }> = [
    { view: 'home', label: 'Home', show: true },
    { view: 'reveal', label: 'My Mission', show: Boolean(firebaseUser && profile) },
    { view: 'dares', label: 'Dare Board', show: Boolean(firebaseUser && profile) },
    { view: 'admin', label: 'Organizer', show: Boolean(firebaseUser && isAdmin) },
    { view: 'login', label: 'Sign In', show: !firebaseUser },
  ];

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  const handlePrimaryAction = async () => {
    setMobileOpen(false);
    if (firebaseUser) {
      await logout();
      onNavigate('home');
    } else if (gameConfig?.registrationClosed) {
      onNavigate('login');
    } else {
      onNavigate('register');
    }
  };

  const primaryLabel = firebaseUser
    ? 'Sign Out'
    : gameConfig?.registrationClosed
      ? 'Sign In'
      : 'Join Family';

  return (
    <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-emerald-900/10 shadow-sm">
      <FairyLightsGarland />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Title (single text element) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-emerald-900 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Vaangoo Velaadalaam
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-semibold text-emerald-950/75"
        >
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const active = currentView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-red-700 border-red-600'
                      : 'border-transparent hover:text-emerald-900 hover:border-emerald-700/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 rounded-xl shadow-sm hover:shadow transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryLabel}
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-emerald-900/10 px-4 py-4 space-y-2">
          {navItems
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  currentView === item.view
                    ? 'bg-red-50 text-red-700'
                    : 'text-emerald-950 hover:bg-emerald-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="w-full mt-2 px-4 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
          >
            {primaryLabel}
          </button>
        </div>
      )}
    </header>
  );
}

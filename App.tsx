import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { GameProvider, useGame } from './context/GameContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPages } from './pages/AuthPages';
import { DareBoardPage } from './pages/DareBoardPage';
import { HomePage } from './pages/HomePage';
import { RevealPage } from './pages/RevealPage';
import type { AppView } from './types/game';

const BG_VILLAGE_IMG = '/src/assets/images/hero_christmas_village_1796304087292.jpg';

function AppShell() {
  const { firebaseUser, profile, isAdmin } = useGame();
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [inviteToken, setInviteToken] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) {
      setInviteToken(inv);
      setCurrentView('register');
    }
  }, []);

  // Automatically direct newly signed-in users who landed on auth views
  useEffect(() => {
    if (firebaseUser && profile && (currentView === 'login' || currentView === 'register')) {
      setCurrentView('reveal');
    }
  }, [firebaseUser, profile, currentView]);

  const handleNavigate = (view: AppView) => {
    if (view === 'admin' && !isAdmin) {
      setCurrentView('home');
      return;
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-sky-100 text-emerald-950">
      {/* Vibrant Luminous Winter Wonderland Backdrop */}
      <img
        src={BG_VILLAGE_IMG}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover z-0 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-gradient-to-b from-sky-50/75 via-white/55 to-amber-50/70 backdrop-blur-[1px]"
      />

      <SnowfallCanvas />

      <div className="relative z-10 flex-1 flex flex-col">
        <Navbar currentView={currentView} onNavigate={handleNavigate} />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
          {currentView === 'home' && <HomePage onNavigate={handleNavigate} />}
          {currentView === 'register' && (
            <AuthPages
              mode="register"
              initialInviteToken={inviteToken}
              onNavigate={handleNavigate}
            />
          )}
          {currentView === 'login' && (
            <AuthPages
              mode="login"
              initialInviteToken={inviteToken}
              onNavigate={handleNavigate}
            />
          )}
          {currentView === 'reveal' && <RevealPage onNavigate={handleNavigate} />}
          {currentView === 'dares' && <DareBoardPage onNavigate={handleNavigate} />}
          {currentView === 'admin' && <AdminDashboardPage onNavigate={handleNavigate} />}
        </main>

        <footer className="relative z-10 border-t border-emerald-900/10 bg-white/85 backdrop-blur-sm py-6 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <span className="font-display font-bold text-sm text-emerald-900">
              Vaangoo Velaadalaam
            </span>
            <span>6 friends. 6 secret missions. One magical Christmas.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameProvider>
        <AppShell />
      </GameProvider>
    </ErrorBoundary>
  );
}

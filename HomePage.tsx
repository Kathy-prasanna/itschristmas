import React, { useState } from 'react';
import { Gift, Lock, MessageSquareHeart, Sparkles, TreePine, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useGame } from '../context/GameContext';
import type { AppView } from '../types/game';

interface HomePageProps {
  onNavigate: (view: AppView) => void;
}

const VILLAGE_HERO_IMG = '/src/assets/images/hero_christmas_village_1796304087292.jpg';
const WREATH_IMG = '/src/assets/images/festive_wreath_emblem_1796304088559.jpg';

export function HomePage({ onNavigate }: HomePageProps) {
  const { gameConfig, gameConfigLoaded, firebaseUser, profile, isAdmin, roster } = useGame();
  const [heroImgError, setHeroImgError] = useState(false);
  const [wreathImgError, setWreathImgError] = useState(false);

  const count = gameConfig?.participantCount ?? 0;
  const isComplete = Boolean(gameConfig?.registrationClosed || count >= 6);

  return (
    <div className="space-y-12 pb-16">
      {/* Reset Notification Banner */}
      {gameConfig?.resetNotificationMessage && (
        <div
          role="status"
          className="bg-amber-50/95 border border-amber-300 rounded-2xl px-6 py-4 shadow-sm flex items-start gap-4"
        >
          <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-950">
              {gameConfig.resetNotificationMessage}
            </p>
          </div>
          {firebaseUser && profile && (
            <button
              type="button"
              onClick={() => onNavigate('reveal')}
              className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Mission
            </button>
          )}
        </div>
      )}

      {/* Hero Split Section */}
      <section className="grid lg:grid-cols-12 gap-8 items-stretch bg-white/90 backdrop-blur-md rounded-3xl border border-emerald-900/10 shadow-xl overflow-hidden">
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <span>6 friends. 6 secret missions. One magical Christmas.</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-emerald-950 tracking-tight leading-tight">
              Vaangoo Velaadalaam
            </h1>

            <p className="text-xl sm:text-2xl font-display font-semibold text-red-700">
              Let the Christmas mischief begin!
            </p>

            <p className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-2xl">
              Welcome to our little Christmas family! Register yourself, discover your
              secret Chris Child, and get ready to make their Christmas unforgettable.
              Your identity stays a secret, but your Christmas spirit doesn't!
            </p>
          </div>

          <div className="space-y-5 pt-2">
            {/* Auto-updating Registration Counter */}
            <div className="bg-gradient-to-r from-emerald-50 to-amber-50/70 border border-emerald-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-base font-bold text-emerald-950 font-mono tabular-nums">
                  {gameConfigLoaded
                    ? `Participants Registered: ${count} / 6`
                    : 'Loading Christmas family status...'}
                </span>
                <span className="text-xs font-semibold text-emerald-800">
                  {isComplete ? 'Assignments Locked' : `${6 - count} spots remaining`}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2" aria-label="6 participant slots">
                {Array.from({ length: 6 }, (_, idx) => {
                  const filled = idx < count;
                  return (
                    <div
                      key={idx}
                      className={`h-3 rounded-full transition-all duration-300 ${
                        filled
                          ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-sm'
                          : 'bg-emerald-900/10'
                      }`}
                    />
                  );
                })}
              </div>

              {isComplete && (
                <p className="text-sm font-semibold text-red-700 pt-1">
                  Our Christmas family is complete! All 6 members have arrived!
                </p>
              )}
            </div>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4">
              {!isComplete && !profile && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="px-7 py-4 bg-gradient-to-r from-red-600 via-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-bold text-base rounded-2xl shadow-lg shadow-red-600/25 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Join the Christmas Family
                </motion.button>
              )}

              {firebaseUser && profile && (
                <>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onNavigate('reveal')}
                    className="px-7 py-4 bg-gradient-to-r from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-bold text-base rounded-2xl shadow-lg shadow-emerald-700/25 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Go to My Secret Mission
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => onNavigate('dares')}
                    className="px-6 py-4 bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-base rounded-2xl border border-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Dare Board
                  </button>
                </>
              )}

              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="px-6 py-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-base rounded-2xl border border-emerald-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Already Joined? Sign In
                </button>
              )}

              {firebaseUser && isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="px-6 py-4 bg-white hover:bg-slate-50 text-emerald-950 font-bold text-base rounded-2xl border border-emerald-900/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Organizer Dashboard
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hero Visual Backdrop */}
        <div className="lg:col-span-5 relative min-h-[320px] lg:min-h-full bg-gradient-to-br from-sky-600 via-emerald-700 to-red-700">
          {!heroImgError ? (
            <img
              src={VILLAGE_HERO_IMG}
              alt="Snowy Christmas winter wonderland village with glowing cottages, golden fairy lights, and a festive tree"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white text-center">
              <TreePine className="w-16 h-16 text-amber-300 mb-3" />
              <p className="font-display text-2xl font-bold">Winter Wonderland Village</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-emerald-950/85 via-emerald-950/40 to-transparent p-6 text-white">
            <p className="font-display text-lg font-bold text-amber-200">
              Season of Secret Kindness
            </p>
            <p className="text-sm text-white/90 mt-1">
              Six friends, one closed circle, and joyful anonymous dares until the big reveal.
            </p>
          </div>
        </div>
      </section>

      {/* Signed-in Family Roster Strip (No PII, only fullName & username) */}
      {firebaseUser && roster && roster.members.length > 0 && (
        <section className="bg-white/90 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-emerald-950">
                Our Christmas Family Roster
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {roster.members.length} of 6 friends have arrived in the village
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-emerald-800 tabular-nums">
              {roster.members.length} / 6 Ready
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roster.members.map((member, index) => (
              <div
                key={member.uid}
                className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-900/10"
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-600 to-emerald-700 text-white font-bold flex items-center justify-center shrink-0">
                  {member.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-emerald-950 truncate">{member.fullName}</p>
                  <p className="text-xs text-slate-600 truncate">
                    @{member.username} · Member {index + 1}
                    {member.isOrganizer ? ' · Organizer' : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How the Chris Mom - Chris Child Game Works */}
      <section className="grid lg:grid-cols-12 gap-8 items-center bg-white/90 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-8 sm:p-10 shadow-sm">
        <div className="lg:col-span-4 flex justify-center">
          <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl overflow-hidden border border-amber-200 shadow-md bg-amber-50 flex items-center justify-center">
            {!wreathImgError ? (
              <img
                src={WREATH_IMG}
                alt="Traditional Christmas wreath with emerald pine, holly berries, and golden bells"
                referrerPolicy="no-referrer"
                onError={() => setWreathImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Gift className="w-16 h-16 text-red-600" />
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div>
            <h2 className="font-display text-3xl font-bold text-emerald-950">
              How Chris Mom–Chris Child Works
            </h2>
            <p className="text-slate-600 mt-2">
              Everything is fair, private, and automatically sealed once all 6 friends join.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <Users className="w-5 h-5 text-red-600 shrink-0" />
                <h3>01. Invite-Only 6 Friends</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Only friends with the organizer's private invitation link can join. Registration
                closes automatically once the 6th member arrives.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
                <h3>02. One Secret Pairing</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                As soon as all 6 join, every friend becomes a Chris Mom to one unique Chris Child
                and never to themselves.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
                <h3>03. Private Gift Reveal</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Open your enchanted gift box privately to discover your Chris Child. Nobody else
                can ever peek at your mission.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <MessageSquareHeart className="w-5 h-5 text-red-600 shrink-0" />
                <h3>04. Anonymous Public Dares</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Send cheerful dares to your Chris Child on the group board signed strictly as
                "Your Secret Chris Mom".
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

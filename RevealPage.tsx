import React, { useState } from 'react';
import { Clock, Gift, Lock, MessageSquareHeart, Sparkles, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useGame } from '../context/GameContext';
import type { AppView } from '../types/game';

interface RevealPageProps {
  onNavigate: (view: AppView) => void;
}

const GIFT_REVEAL_IMG = '/src/assets/images/christmas_gift_reveal_1796304088006.jpg';

const SPARKLE_POSITIONS = [
  { x: -120, y: -90, delay: 0 },
  { x: 115, y: -85, delay: 0.08 },
  { x: -140, y: 10, delay: 0.14 },
  { x: 135, y: 20, delay: 0.05 },
  { x: -70, y: -130, delay: 0.12 },
  { x: 75, y: -125, delay: 0.18 },
  { x: 0, y: -145, delay: 0.03 },
];

export function RevealPage({ onNavigate }: RevealPageProps) {
  const { gameConfig, profile, assignment, revealMyChrisChild } = useGame();
  const [openingAnimation, setOpeningAnimation] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!profile) {
    return (
      <div className="max-w-lg mx-auto bg-white/95 rounded-3xl border border-emerald-900/10 p-8 text-center shadow-lg space-y-4">
        <Lock className="w-10 h-10 text-emerald-700 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-emerald-950">
          Sign in to see your secret mission
        </h2>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const count = gameConfig?.participantCount ?? 0;

  if (!gameConfig?.assignmentsGenerated || !assignment) {
    return (
      <div className="max-w-2xl mx-auto bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-8 sm:p-12 text-center shadow-xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
          <Clock className="w-8 h-8 text-amber-600" />
        </div>
        <h2 className="font-display text-3xl font-bold text-emerald-950">
          Waiting for the Christmas Family
        </h2>
        <p className="text-slate-600 max-w-md mx-auto leading-relaxed">
          {count < 6
            ? `Once all 6 friends have joined (${count} / 6 registered so far), your secret Chris Child will be assigned automatically!`
            : 'All 6 friends have arrived! Sealing your secret Chris Child envelope now...'}
        </p>
        <div className="font-mono text-lg font-bold text-emerald-800 tabular-nums">
          Participants Registered: {count} / 6
        </div>
      </div>
    );
  }

  const handleReveal = async () => {
    setError(null);
    setOpeningAnimation(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      await revealMyChrisChild();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reveal assignment.');
    } finally {
      setOpeningAnimation(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-16 space-y-6">
      {gameConfig.resetNotificationMessage && !assignment.revealed && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-2xl px-6 py-4 text-sm font-semibold text-amber-950 shadow-sm flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
          <span>{gameConfig.resetNotificationMessage}</span>
        </div>
      )}

      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-amber-200/80 p-8 sm:p-12 shadow-xl text-center relative overflow-hidden">
        <AnimatePresence mode="wait">
          {!assignment.revealed ? (
            <motion.div
              key="unrevealed"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.25 }}
              className="space-y-8 relative"
            >
              <div className="space-y-2">
                <p className="text-sm font-semibold text-emerald-800">
                  Hello, {profile.fullName}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-emerald-950">
                  Your secret Christmas mission is ready!
                </h2>
              </div>

              {/* Enchanted Gift Box Visual */}
              <div className="relative flex items-center justify-center py-2">
                {openingAnimation &&
                  SPARKLE_POSITIONS.map((sp, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                      animate={{
                        opacity: [0, 1, 0],
                        scale: [0.5, 1.4, 0.8],
                        x: sp.x,
                        y: sp.y,
                      }}
                      transition={{ duration: 1.0, delay: sp.delay }}
                      className="absolute text-amber-400 pointer-events-none"
                    >
                      <Star className="w-6 h-6 fill-amber-400" />
                    </motion.div>
                  ))}

                <motion.div
                  animate={
                    openingAnimation
                      ? {
                          scale: [1, 1.08, 0.96, 1.12],
                          rotate: [0, -4, 4, -3, 0],
                        }
                      : { y: [0, -6, 0] }
                  }
                  transition={
                    openingAnimation
                      ? { duration: 0.9 }
                      : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl overflow-hidden border-2 border-amber-300 shadow-lg bg-amber-50 flex items-center justify-center"
                >
                  {!imgError ? (
                    <img
                      src={GIFT_REVEAL_IMG}
                      alt="Wrapped red and emerald Christmas gift box with golden ribbon"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Gift className="w-20 h-20 text-red-600" />
                  )}
                </motion.div>
              </div>

              {error && (
                <p className="text-sm font-semibold text-red-600">{error}</p>
              )}

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                disabled={openingAnimation}
                onClick={handleReveal}
                className="px-8 py-4 bg-gradient-to-r from-red-600 via-amber-500 to-red-600 hover:from-red-700 hover:to-red-700 text-white font-bold text-lg rounded-2xl shadow-lg shadow-amber-500/30 transition-all whitespace-nowrap cursor-pointer"
              >
                {openingAnimation ? 'Unwrapping Your Mission...' : 'Reveal My Chris Child'}
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="revealed"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-8"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-white shadow-md">
                <Sparkles className="w-8 h-8" />
              </div>

              <div className="space-y-3">
                <p className="text-base font-semibold text-emerald-800">
                  Your Chris Child is...
                </p>
                <div className="py-6 px-6 rounded-3xl bg-gradient-to-br from-emerald-50 via-amber-50 to-red-50 border-2 border-amber-300 shadow-inner">
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-red-700">
                    {assignment.chrisChildName}
                  </h2>
                  <p className="text-sm font-mono text-emerald-800 mt-2">
                    @{assignment.chrisChildUsername}
                  </p>
                </div>
              </div>

              <p className="text-lg font-medium text-emerald-950 max-w-md mx-auto leading-relaxed">
                Your mission is to make their Christmas magical. Keep your identity a secret!
              </p>

              <div className="pt-2 flex flex-wrap justify-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('dares')}
                  className="px-7 py-3.5 bg-gradient-to-r from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-bold rounded-xl shadow-md flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer"
                >
                  <MessageSquareHeart className="w-5 h-5" />
                  Send a Secret Dare to {assignment.chrisChildName}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

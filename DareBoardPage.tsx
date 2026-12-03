import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Flag,
  Lock,
  Send,
  Sparkles,
  Trash2,
  TreePine,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useGame } from '../context/GameContext';
import { VALIDATION_LIMITS } from '../lib/validation';
import type { AppView, PublicDare } from '../types/game';

interface DareBoardPageProps {
  onNavigate: (view: AppView) => void;
}

const DARE_BANNER_IMG = '/src/assets/images/dare_board_banner_1796304088265.jpg';

const EXAMPLE_DARES = [
  'Your Chris Mom challenges you to wear something red tomorrow!',
  'Your Chris Mom wants you to sing a Christmas song for the group!',
  'Your Chris Mom challenges you to share your favorite Christmas memory!',
  'Your Chris Mom wants you to make a handmade Christmas card!',
  'Your Chris Mom challenges you to spread Christmas cheer to someone today!',
];

function formatTimestamp(dare: PublicDare): string {
  const date = dare.createdAt?.toDate?.();
  if (!date) return 'Just now';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DareBoardPage({ onNavigate }: DareBoardPageProps) {
  const {
    firebaseUser,
    profile,
    gameConfig,
    assignment,
    dares,
    myDareIds,
    postDare,
    deleteOwnDare,
    reportDare,
  } = useGame();

  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [dareText, setDareText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportedLocal, setReportedLocal] = useState<Set<string>>(new Set());
  const [bannerError, setBannerError] = useState(false);

  const filteredDares = useMemo(() => {
    if (!firebaseUser) return [];
    if (filter === 'mine') {
      return dares.filter((d) => d.chrisChildId === firebaseUser.uid);
    }
    return dares;
  }, [dares, filter, firebaseUser]);

  const activeDares = useMemo(
    () => filteredDares.filter((d) => !d.archived),
    [filteredDares]
  );

  const archivedDares = useMemo(
    () => filteredDares.filter((d) => d.archived),
    [filteredDares]
  );

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-lg mx-auto bg-white/95 rounded-3xl border border-emerald-900/10 p-8 text-center shadow-lg space-y-4">
        <Lock className="w-10 h-10 text-emerald-700 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-emerald-950">
          Sign in to view the Christmas Dare Board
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

  const handleSubmitDare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await postDare(dareText);
      setDareText('');
      setSuccessMsg('Your anonymous Christmas dare has been pinned to the board!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post dare.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (dareId: string) => {
    setError(null);
    try {
      await deleteOwnDare(dareId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete dare.');
    }
  };

  const handleSubmitReport = async (dareId: string) => {
    setError(null);
    try {
      await reportDare(dareId, reportReason || 'Inappropriate content');
      setReportedLocal((prev) => new Set(prev).add(dareId));
      setReportingId(null);
      setReportReason('');
      setSuccessMsg('Thank you — this dare has been flagged for the organizer.');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not report dare.');
    }
  };

  const renderDareCard = (dare: PublicDare, isArchived: boolean) => {
    const isMyAuthoredDare = myDareIds.has(dare.dareId);
    const isForMe = dare.chrisChildId === firebaseUser.uid;
    const isReported = dare.status === 'reported' || reportedLocal.has(dare.dareId);

    return (
      <motion.article
        key={dare.dareId}
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-colors ${
          isArchived
            ? 'bg-slate-50/90 border-slate-200/90'
            : isForMe
              ? 'bg-gradient-to-br from-amber-50/95 via-white to-red-50/70 border-amber-300'
              : 'bg-white/95 border-emerald-900/10'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div className="space-y-0.5">
            <h3 className="font-display text-lg font-bold text-emerald-950">
              For {dare.chrisChildName}
              {isForMe ? ' (You)' : ''}
            </h3>
            <p className="text-xs font-medium text-slate-500 font-mono tabular-nums">
              {dare.senderLabel} · {formatTimestamp(dare)}
              {isArchived ? ' · Archived Round' : ''}
              {isReported ? ' · Flagged for Review' : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isMyAuthoredDare && !isArchived && (
              <button
                type="button"
                onClick={() => handleDelete(dare.dareId)}
                className="px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg border border-red-200 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
            {!isArchived && !isReported && (
              <button
                type="button"
                onClick={() => {
                  setReportingId(reportingId === dare.dareId ? null : dare.dareId);
                  setReportReason('');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            )}
          </div>
        </div>

        <p className="text-slate-800 text-base leading-relaxed">{dare.description}</p>

        {reportingId === dare.dareId && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.REPORT_REASON_MAX}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Briefly explain why this dare should be reviewed..."
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300 focus:border-red-500 focus:outline-none bg-white"
            />
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSubmitReport(dare.dareId)}
                className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
              >
                Submit Report
              </button>
              <button
                type="button"
                onClick={() => setReportingId(null)}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </motion.article>
    );
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Reset notification */}
      {gameConfig?.resetNotificationMessage && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-2xl px-6 py-4 text-sm font-semibold text-amber-950 shadow-sm flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
          <span>{gameConfig.resetNotificationMessage}</span>
        </div>
      )}

      {/* Banner & Composer */}
      <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 shadow-xl overflow-hidden grid lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[220px] bg-gradient-to-br from-emerald-800 to-red-800">
          {!bannerError ? (
            <img
              src={DARE_BANNER_IMG}
              alt="Decorated Christmas tree with golden fairy lights and colorful gift boxes by a snowy window"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 text-center">
              <TreePine className="w-12 h-12 text-amber-300 mb-2" />
              <p className="font-display text-xl font-bold">Christmas Dare Board</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-emerald-950/85 via-emerald-950/40 to-transparent p-6 text-white">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Christmas Dare Board
            </h1>
            <p className="text-sm text-white/90 mt-1">
              Public festive challenges from every secret Chris Mom.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          {!gameConfig?.assignmentsGenerated || !assignment ? (
            <div className="h-full flex flex-col justify-center space-y-3 py-4">
              <h2 className="font-display text-2xl font-bold text-emerald-950">
                Dare Composer Unlocks at 6 / 6
              </h2>
              <p className="text-sm text-slate-600">
                Once all 6 friends have registered and secret assignments are sealed, you can
                post anonymous dares straight to your Chris Child here.
              </p>
            </div>
          ) : !gameConfig.dareBoardOpen ? (
            <div className="h-full flex flex-col justify-center space-y-3 py-4">
              <h2 className="font-display text-2xl font-bold text-red-700">
                Dare Board Temporarily Paused
              </h2>
              <p className="text-sm text-slate-600">
                The organizer has temporarily closed new dare submissions. Existing dares remain
                visible below.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitDare} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-emerald-950">
                    Send an Anonymous Dare
                  </h2>
                  <p className="text-sm font-semibold text-red-700 mt-0.5">
                    Locked Recipient: {assignment.chrisChildName} (as Your Secret Chris Mom)
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  {dareText.length} / {VALIDATION_LIMITS.DARE_MAX}
                </span>
              </div>

              <textarea
                rows={3}
                maxLength={VALIDATION_LIMITS.DARE_MAX}
                required
                value={dareText}
                onChange={(e) => setDareText(e.target.value)}
                placeholder={`Write a cheerful dare for ${assignment.chrisChildName}...`}
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none text-slate-900 bg-white resize-none"
              />

              <p className="text-xs text-slate-600 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Keep it fun, kind, and Christmas-spirited. No embarrassing, dangerous, or
                  uncomfortable challenges.
                </span>
              </p>

              {/* Inspiration Quick-Fill Chips */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-emerald-900">Quick festive ideas:</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_DARES.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setDareText(sample)}
                      className="px-3 py-1.5 text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-lg border border-emerald-200 transition-colors text-left cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="text-sm font-semibold text-red-600">{error}</p>
              )}
              {successMsg && (
                <p className="text-sm font-semibold text-emerald-700">{successMsg}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || !dareText.trim()}
                  className="px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Posting...' : 'Post Secret Dare'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Filter Bar & Active Dares */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950">
            Active Christmas Dares
          </h2>

          <div className="flex items-center gap-1 p-1 bg-white/90 border border-emerald-900/10 rounded-xl shadow-sm">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'all'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-emerald-950 hover:bg-emerald-50'
              }`}
            >
              All Christmas Dares
            </button>
            <button
              type="button"
              onClick={() => setFilter('mine')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filter === 'mine'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-emerald-950 hover:bg-red-50'
              }`}
            >
              My Dares
            </button>
          </div>
        </div>

        {activeDares.length === 0 ? (
          <div className="bg-white/90 rounded-3xl border border-emerald-900/10 p-10 text-center space-y-2 shadow-sm">
            <p className="font-display text-xl font-bold text-emerald-950">
              {filter === 'mine'
                ? 'No dares assigned to you yet!'
                : 'No active dares posted yet!'}
            </p>
            <p className="text-sm text-slate-600">
              {filter === 'mine'
                ? 'Your secret Chris Mom will send your first festive mission soon.'
                : 'Be the first Chris Mom to post a cheerful challenge above.'}
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {activeDares.map((d) => renderDareCard(d, false))}
          </div>
        )}
      </section>

      {/* Archived Dares Section */}
      {archivedDares.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-emerald-900/10">
          <div className="flex items-center gap-2 text-slate-700">
            <Archive className="w-5 h-5 text-slate-500" />
            <h2 className="font-display text-xl font-bold">
              Archived Dares from Previous Rounds
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            These dares were archived during an assignment reset so they are never mixed up with
            your current Chris Mom–Chris Child mission.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            {archivedDares.map((d) => renderDareCard(d, true))}
          </div>
        </section>
      )}
    </div>
  );
}
